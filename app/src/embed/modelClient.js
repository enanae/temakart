// The page's side of the embedding model. The model itself runs in a
// background worker (modelWorker.js), so the page keeps responding to
// clicks, scrolling and the reload button while the model starts and reads.
// The model is loaded once per visit and reused for the next file, until
// the person chooses the other model.
//
// Reading is the slow part, and one worker uses one processor core. A
// computer with cores and memory to spare gets a second worker, started
// once the first is ready, and each worker takes the next batch when it
// finishes one: reading takes about half the time. The batches are the
// same as with one worker, so the vectors are too.
import { MODELS, chosenModel, chooseModel } from './modelChoice.js';
import { modelVersion } from '../core/computerTools.js';
import { batchesOf } from './batches.js';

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

// One worker, or two on a computer with memory to spare. Each worker holds
// its own copy of the model: the second one adds 0.35 to 0.6 GB, so it
// only starts with 8 GB of memory or more (measured 6 Dec 2026: the 200
// made-up interviews read in 29 s instead of 53 s). Safari and Firefox do
// not tell their memory; 8 processor cores or more stand in for it there,
// which leaves phones (6 cores or fewer on iPhones) with one.
export const ENOUGH_GB = 8;

export function workerCount({ hardwareConcurrency = 1, deviceMemory } = globalThis.navigator ?? {}) {
  const roomy = deviceMemory === undefined ? hardwareConcurrency >= 8 : deviceMemory >= ENOUGH_GB;
  return roomy && hardwareConcurrency >= 4 ? 2 : 1;
}

// One background worker with its own copy of the model. It does one thing
// at a time: a request waits for the one before it.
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

export class ModelClient {
  // watch: the page's NetworkWatch; the workers report their own traffic to it.
  constructor(watch) {
    this.watch = watch;
    this.workers = []; // the started ones, the first one first
    this.loading = null;
    this.readId = 0;
    this.feed = null; // hands the running read's next batch to a worker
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
    for (const worker of this.workers) worker.terminate();
    this.workers = [];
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
  // files are here. Resolves when the first worker's model has started;
  // a second worker, if any, starts after it (one start at a time keeps
  // the memory peak of one) and joins the reading when it is ready.
  load(onProgress = () => {}, onStarting = () => {}) {
    this.progress = { bytes: onProgress, starting: onStarting };
    if (!this.loading) {
      const start = () => {
        const worker = new ModelWorker(this.watch);
        return worker.load(document.baseURI, this.choice().manifest, (r, t) => this.progress.bytes(r, t), () => this.progress.starting())
          .then(() => { this.workers = [worker]; });
      };
      // A worker that fails to start once (seen right after a new version
      // went live) gets one fresh try before the person is told.
      this.loading = start().catch((error) => { if (error instanceof WorkerCrashed) return start(); throw error; });
      this.loading.then(() => this.addHelpers(), () => { this.loading = null; });
    }
    return this.loading;
  }

  addHelpers() {
    for (let k = 1; k < workerCount(); k++) {
      const helper = new ModelWorker(this.watch);
      helper.load(document.baseURI, this.choice().manifest).then(() => {
        if (!this.workers.length) { helper.terminate(); return; } // switched model meanwhile
        this.workers.push(helper);
        this.feed?.(helper);
      }, () => helper.terminate()); // without it, reading takes longer; nothing else changes
    }
  }

  // Reads texts; onProgress(done, total, indexes, share) after each batch,
  // where share is the part of all characters read so far (short texts go
  // first, so share is a fairer measure of the time left than done/total).
  // Resolves with one vector per text, in the texts' order. A text that
  // appears more than once is read once and shares its vector.
  // Only the newest read runs: starting one stops the one before, whose
  // promise then rejects with ReadStopped.
  read(texts, onProgress = () => {}) {
    this.stop();
    const id = this.readId;
    const { unique, copiesOf } = groupCopies(texts);
    const queue = batchesOf(unique);
    const vectors = new Array(texts.length);
    const allCharacters = unique.reduce((sum, t) => sum + t.length, 0) || 1;
    let left = queue.length;
    let done = 0;
    let characters = 0;
    return new Promise((resolve, reject) => {
      if (!left) { resolve(vectors); return; }
      this.stopRead = () => reject(new ReadStopped());
      const keep = (batch, read) => {
        const originals = batch.flatMap((u, k) => copiesOf[u].map((i) => { vectors[i] = read[k]; return i; }));
        done += originals.length;
        characters += batch.reduce((sum, u) => sum + unique[u].length, 0);
        onProgress(done, texts.length, originals, characters / allCharacters);
      };
      const feed = (worker) => {
        const batch = queue.shift();
        if (!batch || id !== this.readId) return;
        worker.embed(batch.map((u) => unique[u])).then((read) => {
          if (id !== this.readId) return;
          keep(batch, read);
          if (--left === 0) { this.feed = null; this.stopRead = null; resolve(vectors); } else feed(worker);
        }, (error) => {
          if (id !== this.readId) return;
          if (worker === this.workers[0]) { reject(error); return; }
          // A helper that breaks is let go; its batch goes to the first worker.
          this.workers = this.workers.filter((w) => w !== worker);
          worker.terminate();
          queue.unshift(batch);
          feed(this.workers[0]);
        });
      };
      this.feed = feed;
      for (const worker of this.workers) feed(worker);
    });
  }

  // Reads one text, such as a code's definition, once the file has been
  // read (design round 14). Starts the model first if this visit has not
  // (the file's vectors may have come from the browser). Resolves with
  // the text's vector.
  async readOne(text, onStarting = () => {}) {
    await this.load(() => {}, onStarting);
    const [vector] = await this.workers[0].embed([text]);
    return vector;
  }

  // Stops the running read, if any (the person left this file). Each
  // worker finishes the batch it has; nothing more is handed out.
  stop() {
    this.readId++;
    this.stopRead?.();
    this.stopRead = null;
    this.feed = null;
  }
}
