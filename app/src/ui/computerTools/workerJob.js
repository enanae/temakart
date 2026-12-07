// Runs one Computer tools job (epics H8, H9) in a fresh background worker,
// the same one the whole map uses, and closes it when the job is done, so
// its memory goes back to the computer at once (weak laptops).
import { WORKER_URL, flat } from '../../map/layoutClient.js';

// job: { task, ... } as map/mapWorker.js reads it; vectors (optional) are
// handed over end to end. watch: the page's NetworkWatch. Returns
// { promise, stop() }. onPartial gets each finished part of a sweep.
export function runJob({ vectors = null, ...job }, { watch = null, onProgress = () => {}, onPartial = () => {} } = {}) {
  const worker = new Worker(new URL(WORKER_URL, document.baseURI), { type: 'module' });
  let stop;
  const promise = new Promise((resolve, reject) => {
    const finish = () => worker.terminate();
    stop = () => { finish(); reject(new Error('stopped')); };
    worker.onmessage = ({ data }) => {
      if (data.type === 'network') watch?.addReport(data.counts);
      else if (data.type === 'progress') onProgress(data.done, data.total);
      else if (data.type === 'partial') onPartial(data);
      else if (data.type === 'done') { finish(); resolve(data.result); }
      else if (data.type === 'failed') { finish(); reject(new Error(data.message)); }
    };
    worker.onerror = (event) => {
      event.preventDefault();
      finish();
      reject(new Error(event.message || 'the computer tool stopped working'));
    };
    if (vectors) {
      const { dim, out } = flat(vectors);
      worker.postMessage({ ...job, dim, vectors: out }, [out.buffer]);
    } else worker.postMessage(job);
  });
  return { promise, stop };
}
