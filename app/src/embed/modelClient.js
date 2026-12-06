// The page's side of the embedding model. The model itself runs in a
// background worker (modelWorker.js), so the page keeps responding to
// clicks, scrolling and the reload button while the model starts and reads.
// The model is loaded once per visit and reused for the next file, until
// the person chooses the other model.
import { MODELS, chosenModel, chooseModel } from './modelChoice.js';
import { modelVersion } from '../core/computerTools.js';

const WORKER_URL = 'model-worker.js';

// A read that was stopped because a newer one started (another file).
export class ReadStopped extends Error {
  constructor() { super('stopped for a newer file'); }
}

// The worker itself broke: it could not start, or the runtime crashed.
class WorkerCrashed extends Error {}

// unique: each distinct text once; copiesOf[u]: the indexes in texts where
// unique[u] appears.
export function groupCopies(texts) {
  const at = new Map();
  const unique = [];
  const copiesOf = [];
  texts.forEach((text, i) => {
    if (!at.has(text)) { at.set(text, unique.length); unique.push(text); copiesOf.push([]); }
    copiesOf[at.get(text)].push(i);
  });
  return { unique, copiesOf };
}

export class ModelClient {
  // watch: the page's NetworkWatch; the worker reports its own traffic to it.
  constructor(watch) {
    this.watch = watch;
    this.worker = null;
    this.loading = null;
    this.handlers = {};
    this.readId = 0;
  }

  // The chosen model's list of files (a small file), fetched once.
  modelFiles() {
    this.manifest ??= fetch(new URL(this.choice().manifest, document.baseURI)).then((r) => r.json());
    return this.manifest;
  }

  // Every model people can choose, each with its list of files:
  // [{ model, manifest }]. A model this build does not ship (no manifest)
  // is left out.
  allModelFiles() {
    this.allManifests ??= Promise.all(MODELS.map(async (m) => {
      const response = await fetch(new URL(m.manifest, document.baseURI));
      return response.ok ? { model: m, manifest: await response.json() } : null;
    })).then((list) => list.filter(Boolean));
    return this.allManifests;
  }

  // The model in use: the chosen one, fixed once it starts loading.
  choice() {
    this.using ??= chosenModel();
    return this.using;
  }

  // Switches to another model: the running one is stopped and let go, and
  // the new one is loaded the next time something is read.
  switchTo(id) {
    chooseModel(id);
    if (chosenModel().id === this.using?.id) return;
    this.stop();
    this.worker?.terminate();
    this.worker = null;
    this.loading = null;
    this.manifest = null;
    this.using = null;
  }

  // The model's name, from that list.
  modelId() {
    return this.modelFiles().then((m) => m.modelId);
  }

  // The model's name and version (the start of its file's fingerprint), for
  // the audit trail (epic H7).
  async modelInfo() {
    const manifest = await this.modelFiles();
    return { id: manifest.modelId, version: modelVersion(manifest.files['onnx/model_quantized.onnx']?.sha256) };
  }

  // onProgress(receivedBytes, totalBytes), then onStarting() once the
  // files are here. Resolves when the model has started.
  load(onProgress = () => {}, onStarting = () => {}) {
    this.handlers.bytes = ({ received, total }) => onProgress(received, total);
    this.handlers.starting = () => onStarting();
    if (!this.loading) {
      const start = () => this.request({ type: 'load', base: document.baseURI, manifest: this.choice().manifest }, 'ready');
      // A worker that fails to start once (seen right after a new version
      // went live) gets one fresh try before the person is told.
      this.loading = start().catch((error) => { if (error instanceof WorkerCrashed) return start(); throw error; });
      this.loading.catch(() => { this.loading = null; });
    }
    return this.loading;
  }

  // Reads texts; onProgress(done, total, indexes, share) after each batch,
  // where share is the part of all characters read so far (short texts go
  // first, so share is a fairer measure of the time left than done/total).
  // Resolves with one vector per text, in the texts' order. A text that
  // appears more than once is read once and shares its vector.
  // Only the newest read runs: starting one stops the one before, whose
  // promise then rejects with ReadStopped.
  async read(texts, onProgress = () => {}) {
    this.handlers.stopped?.();
    const id = ++this.readId;
    const { unique, copiesOf } = groupCopies(texts);
    const vectors = new Array(texts.length);
    const allCharacters = unique.reduce((sum, t) => sum + t.length, 0) || 1;
    let done = 0;
    let characters = 0;
    this.handlers.batch = ({ indexes, vectors: batch }) => {
      const originals = indexes.flatMap((u, k) => copiesOf[u].map((i) => { vectors[i] = batch[k]; return i; }));
      done += originals.length;
      characters += indexes.reduce((sum, u) => sum + unique[u].length, 0);
      onProgress(done, texts.length, originals, characters / allCharacters);
    };
    const finished = this.request({ type: 'read', id, texts: unique }, 'finished');
    const stopped = new Promise((_, reject) => { this.handlers.stopped = () => reject(new ReadStopped()); });
    await Promise.race([finished, stopped]);
    return vectors;
  }

  // Reads one text, such as a code's definition, once the file has been
  // read (design round 14). Starts the model first if this visit has not
  // (the file's vectors may have come from the browser). Resolves with
  // the text's vector.
  async readOne(text, onStarting = () => {}) {
    await this.load(() => {}, onStarting);
    const { vector } = await this.request({ type: 'one', text }, 'one');
    return vector;
  }

  // Stops the running read, if any (the person left this file).
  stop() {
    this.handlers.stopped?.();
    this.readId++;
    this.worker?.postMessage({ type: 'stop' });
  }

  // Sends one message and waits for the reply of type `until`, and
  // resolves with that reply.
  request(message, until) {
    const worker = this.ensureWorker();
    return new Promise((resolve, reject) => {
      this.handlers[until] = (data) => resolve(data);
      this.handlers.failed = ({ message: text }) => reject(new Error(text));
      this.handlers.crashed = (error) => reject(error);
      worker.postMessage(message);
    });
  }

  ensureWorker() {
    if (this.worker) return this.worker;
    this.worker = new Worker(new URL(WORKER_URL, document.baseURI), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'network') this.watch.addReport(data.counts);
      else if (data.id === undefined || data.id === this.readId) this.handlers[data.type]?.(data);
    };
    // The worker itself broke (it could not start, or the runtime crashed).
    // Start a fresh one next time.
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.worker.terminate();
      this.worker = null;
      this.loading = null;
      this.handlers.crashed?.(new WorkerCrashed(event.message || 'the embedding model stopped working'));
    };
    return this.worker;
  }
}
