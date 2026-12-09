// The page's side of the embedding model. The model itself runs in a
// background worker (modelWorker.js), so the page keeps responding to
// clicks, scrolling and the reload button while the model starts and reads.
// The model is loaded once per visit and reused for the next file, until
// the person chooses the other model.
//
// The page forms the batches (batches.js) and hands the worker one at a
// time, so a newer read can start between two batches. The worker's model
// uses several processor cores where the page allows it (threads.js).
import { MODELS, chosenModel, chooseModel } from './modelChoice.js';
import { modelVersion } from '../core/computerTools.js';
import { batchesOf, batchWork } from './batches.js';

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

// The background worker that holds the model. It does one thing at a
// time: a request waits for the one before it.
class ModelWorker {
  constructor(watch) {
    this.handlers = {};
    this.turn = Promise.resolve();
    this.worker = new Worker(new URL(WORKER_URL, document.baseURI), { type: 'module' });
    this.worker.onmessage = ({ data }) => {
      if (data.type === 'network') watch.addReport(data.counts);
      else this.handlers[data.type]?.(data);
    };
    // The worker itself broke (it could not start, or the runtime crashed).
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.worker.terminate();
      this.handlers.crashed?.(new WorkerCrashed(event.message || 'the embedding model stopped working'));
    };
  }

  // onBytes(received, total) while the files come, onStarting() once they
  // are here. Resolves when the model has started.
  load(base, manifest, onBytes = () => {}, onStarting = () => {}) {
    this.handlers.bytes = ({ received, total }) => onBytes(received, total);
    this.handlers.starting = () => onStarting();
    return this.inTurn({ type: 'load', base, manifest }, 'ready');
  }

  // Reads one batch; resolves with its vectors, in order.
  embed(texts) {
    return this.inTurn({ type: 'embed', texts }, 'vectors').then((data) => data.vectors);
  }

  inTurn(message, until) {
    const run = this.turn.then(() => this.request(message, until));
    this.turn = run.catch(() => {});
    return run;
  }

  // Sends one message and resolves with the reply of type `until`.
  request(message, until) {
    return new Promise((resolve, reject) => {
      this.handlers[until] = resolve;
      this.handlers.failed = ({ message: text }) => reject(new Error(text));
      this.handlers.crashed = reject;
      this.worker.postMessage(message);
    });
  }

  terminate() { this.worker.terminate(); }
}

// The batches holding any text in first go before the others; each group
// keeps its own order.
export function firstBatches(batches, copiesOf, first) {
  const wanted = (batch) => batch.some((u) => copiesOf[u].some((i) => first.has(i)));
  return [...batches.filter(wanted), ...batches.filter((b) => !wanted(b))];
}

export class ModelClient {
  // watch: the page's NetworkWatch; the worker reports its own traffic to it.
  constructor(watch) {
    this.watch = watch;
    this.worker = null; // once its model has started
    this.loading = null;
    this.readId = 0;
    this.stopRead = null;
    this.progress = { bytes: () => {}, starting: () => {} };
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
    this.progress = { bytes: onProgress, starting: onStarting };
    if (!this.loading) {
      const start = () => {
        const worker = new ModelWorker(this.watch);
        return worker.load(document.baseURI, this.choice().manifest, (r, t) => this.progress.bytes(r, t), () => this.progress.starting())
          .then(() => { this.worker = worker; });
      };
      // A worker that fails to start once (seen right after a new version
      // went live) gets one fresh try before the person is told.
      this.loading = start().catch((error) => { if (error instanceof WorkerCrashed) return start(); throw error; });
      this.loading.catch(() => { this.loading = null; });
    }
    return this.loading;
  }

  // Reads texts; onProgress(done, total, indexes, share, vectors) after each batch,
  // where share is the part of the model's work done so far (batchWork:
  // short texts go first, so done/total would run slow, then fast)
  // and vectors are the batch's own, in the order of indexes.
  // Resolves with one vector per text, in the texts' order. A text that
  // appears more than once is read once and shares its vector.
  // Only the newest read runs: starting one stops the one before, whose
  // promise then rejects with ReadStopped.
  // first: indexes of texts to read before the rest (B4, the answers in
  // front of the person). Only the order of the batches changes, never
  // which texts share a batch, so every vector is the same as without it
  // (PR 176: different batches pad differently and moved the neighbours).
  read(texts, onProgress = () => {}, { first = null } = {}) {
    this.stop();
    const id = this.readId;
    const { unique, copiesOf } = groupCopies(texts);
    const queue = first?.size ? firstBatches(batchesOf(unique), copiesOf, first) : batchesOf(unique);
    const vectors = new Array(texts.length);
    const maxPieces = this.choice().maxPieces;
    const work = (batch) => batchWork(batch.map((u) => unique[u]), maxPieces);
    const allWork = queue.reduce((sum, batch) => sum + work(batch), 0) || 1;
    let left = queue.length;
    let done = 0;
    let worked = 0;
    return new Promise((resolve, reject) => {
      if (!left) { resolve(vectors); return; }
      this.stopRead = () => reject(new ReadStopped());
      const keep = (batch, read) => {
        const originals = batch.flatMap((u, k) => copiesOf[u].map((i) => { vectors[i] = read[k]; return i; }));
        done += originals.length;
        worked += work(batch);
        onProgress(done, texts.length, originals, worked / allWork, originals.map((i) => vectors[i]));
      };
      const next = () => {
        const batch = queue.shift();
        if (!batch || id !== this.readId) return;
        this.worker.embed(batch.map((u) => unique[u])).then((read) => {
          if (id !== this.readId) return;
          keep(batch, read);
          if (--left === 0) { this.stopRead = null; resolve(vectors); } else next();
        }, (error) => { if (id === this.readId) reject(error); });
      };
      next();
    });
  }

  // Reads one text, such as a code's definition, once the file has been
  // read (design round 14). Starts the model first if this visit has not
  // (the file's vectors may have come from the browser). Resolves with
  // the text's vector.
  async readOne(text, onStarting = () => {}) {
    await this.load(() => {}, onStarting);
    const [vector] = await this.worker.embed([text]);
    return vector;
  }

  // Stops the running read, if any (the person left this file). The
  // worker finishes the batch it has; nothing more is handed out.
  stop() {
    this.readId++;
    this.stopRead?.();
    this.stopRead = null;
  }
}
