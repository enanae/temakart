// The page's side of the whole map (epic G1). Layouts are made in a
// background worker (mapWorker.js), one at a time, and kept for the visit;
// for a remembered file they are also kept in this browser, so the next
// visit draws the map at once. The same answers, model and settings always
// give the same layout, so a kept one is found again by a fingerprint of
// those three.
import { LAYOUT } from '../core/wholeLayout.js';
import { recallLayout, rememberLayout } from '../core/keptResults.js';

export const WORKER_URL = 'map-worker.js';

const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

// What the map is of, in one fingerprint: the kind of unit, the model, the
// layout settings and every text, in order.
export async function layoutKey({ kind, modelId, texts }) {
  const parts = [`v${LAYOUT.version}`, kind, modelId, ...texts].join('\u0000');
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts)));
}

// Lays the vectors end to end, for a fast hand-over to the worker.
export function flat(vectors) {
  const dim = vectors[0]?.length ?? 0;
  const out = new Float32Array(vectors.length * dim);
  vectors.forEach((v, i) => out.set(v, i * dim));
  return { dim, out };
}

export class MapLayouts {
  // watch: the page's NetworkWatch; the worker reports its own traffic.
  constructor(watch) {
    this.watch = watch;
    this.made = new Map(); // key -> Promise of { positions, kept, alike }
    this.finished = new Map(); // key -> { positions, kept, alike }, once made
    this.queue = Promise.resolve();
  }

  // request: { kind: 'paragraphs' | 'answers', modelId, texts, vectors,
  // owners, nearest (or null), similar (the similarity from which two answers
  // are called similar), keptBy (the saved work's key, or null) }.
  // onProgress(done, total) while it runs. Resolves with { positions, kept, alike }:
  // positions as wholeLayout's fitSquare, kept the share of close
  // neighbours the map keeps, alike the share of dots side by side that are
  // similar.
  async layoutFor(request, onProgress = () => {}) {
    const key = await layoutKey(request);
    if (!this.made.has(key)) {
      const made = this.recallOrMake(key, request, onProgress);
      this.made.set(key, made);
      made.catch(() => this.made.delete(key)); // a failure can be tried again
    }
    return this.made.get(key);
  }

  // A layout already finished this visit, or null: draws at once.
  async ready(request) {
    const key = await layoutKey(request);
    return this.finished.get(key) ?? null;
  }

  async recallOrMake(key, request, onProgress) {
    const kept = request.keptBy ? await recallLayout(key) : null;
    const layout = kept ?? await this.inTurn(() => this.make(request, onProgress));
    if (request.keptBy && !kept) await rememberLayout(key, layout, request.keptBy);
    this.finished.set(key, layout);
    return layout;
  }

  // One layout at a time: two at once would only share one core.
  inTurn(work) {
    const turn = this.queue.then(work, work);
    this.queue = turn.catch(() => {});
    return turn;
  }

  // Each layout gets a fresh worker, which is closed when it is done, so
  // its memory goes back to the computer at once (weak laptops).
  make({ vectors, owners, nearest, similar }, onProgress) {
    const worker = new Worker(new URL(WORKER_URL, document.baseURI), { type: 'module' });
    const { dim, out } = flat(vectors);
    return new Promise((resolve, reject) => {
      const finish = () => worker.terminate();
      worker.onmessage = ({ data }) => {
        if (data.type === 'network') this.watch?.addReport(data.counts);
        else if (data.type === 'progress') onProgress(data.done, data.total);
        else if (data.type === 'done') { finish(); resolve({ positions: data.positions, kept: data.kept, alike: data.alike }); }
        else if (data.type === 'failed') { finish(); reject(new Error(data.message)); }
      };
      worker.onerror = (event) => {
        event.preventDefault();
        finish();
        reject(new Error(event.message || 'the map stopped working'));
      };
      worker.postMessage({ dim, vectors: out, owners, nearest, similar }, [out.buffer]);
    });
  }
}
