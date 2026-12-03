// The page's side of the language model. The model itself runs in a
// background worker (modelWorker.js), so the page keeps responding to
// clicks, scrolling and the reload button while the model starts and reads.
// The model is loaded once per visit and reused for the next file.

const WORKER_URL = 'model-worker.js';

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
  }

  // onProgress(receivedBytes, totalBytes), then onStarting() once the
  // files are here. Resolves when the model has started.
  load(onProgress = () => {}, onStarting = () => {}) {
    this.handlers.bytes = ({ received, total }) => onProgress(received, total);
    this.handlers.starting = () => onStarting();
    if (!this.loading) {
      this.loading = this.request({ type: 'load', base: document.baseURI }, 'ready');
      this.loading.catch(() => { this.loading = null; });
    }
    return this.loading;
  }

  // Reads texts; onProgress(done, total, indexes) after each batch.
  // Resolves with one vector per text, in the texts' order. A text that
  // appears more than once is read once and shares its vector.
  async read(texts, onProgress = () => {}) {
    const { unique, copiesOf } = groupCopies(texts);
    const vectors = new Array(texts.length);
    let done = 0;
    this.handlers.batch = ({ indexes, vectors: batch }) => {
      const originals = indexes.flatMap((u, k) => copiesOf[u].map((i) => { vectors[i] = batch[k]; return i; }));
      done += originals.length;
      onProgress(done, texts.length, originals);
    };
    await this.request({ type: 'read', texts: unique }, 'finished');
    return vectors;
  }

  // Sends one message and waits for the reply of type `until`.
  request(message, until) {
    const worker = this.ensureWorker();
    return new Promise((resolve, reject) => {
      this.handlers[until] = () => resolve();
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
      else this.handlers[data.type]?.(data);
    };
    // The worker itself broke (it could not start, or the runtime crashed).
    // Start a fresh one next time.
    this.worker.onerror = (event) => {
      event.preventDefault();
      this.worker.terminate();
      this.worker = null;
      this.loading = null;
      this.handlers.crashed?.(new Error(event.message || 'the language model stopped working'));
    };
    return this.worker;
  }
}
