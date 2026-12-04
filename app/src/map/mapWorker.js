// The background worker that lays out the whole map (epic G1), so the page
// never freezes while UMAP runs. It needs no files and sends nothing out.
//
// Message in:   { dim, vectors: Float32Array (one row of dim numbers
//                 per answer), owners: [student], nearest: [[index]] the
//                 model's closest answers from other students, or null to
//                 find them here }
// Messages out: { type: 'progress', done, total }
//               { type: 'done', positions: Float32Array, kept }
//               { type: 'failed', message }
//               { type: 'network', counts } what this worker sent out
import { layOut, keptShare, trueNearest } from '../core/wholeLayout.js';
import { watchScope } from '../privacy/networkWatch.js';

watchScope(self, (counts) => self.postMessage({ type: 'network', counts }));

self.onmessage = ({ data: { dim, vectors, owners, nearest } }) => {
  try {
    const rows = [];
    for (let i = 0; i < vectors.length / dim; i++) rows.push(vectors.subarray(i * dim, (i + 1) * dim));
    const positions = layOut(rows, { onProgress: (done, total) => self.postMessage({ type: 'progress', done, total }) });
    const kept = keptShare(positions, nearest ?? trueNearest(rows, owners), owners);
    self.postMessage({ type: 'done', positions, kept }, [positions.buffer]);
  } catch (error) {
    self.postMessage({ type: 'failed', message: error?.message ?? String(error) });
  }
};
