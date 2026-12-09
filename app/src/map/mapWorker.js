// The background worker for the whole map (epic G1) and the Computer tools
// (epics H8, H9), so the page never freezes while UMAP, t-SNE, clustering
// or a topic model runs. It needs no files and sends nothing out. Each job
// gets a fresh worker, closed when it is done.
//
// Message in, the whole map:
//               { dim, vectors: Float32Array (one row of dim numbers
//                 per answer), owners: [student], nearest: [[index]] the
//                 model's closest answers from other students, or null to
//                 find them here }
// Message in, a Computer tools job:
//               { task: 'layout', method: 'classical' | 'tsne', dim, vectors }
//               { task: 'cluster', settings: { method, k, seed }, dim, vectors }
//               { task: 'topics', settings: { method, k, seed }, texts, stopWords }
//               { task: 'machineCheck', labelled, left, classes, codable } (backlog 2.6)
//               { task: 'sweep', kind: 'cluster' | 'topic', ks, settings, dim, vectors | texts, stopWords }
//                 (design round 32: one run per number, each posted as it finishes)
// Messages out: { type: 'progress', done, total }
//               { type: 'done', positions: Float32Array, kept } (whole map)
//               { type: 'done', result } (Computer tools)
//               { type: 'failed', message }
//               { type: 'network', counts } what this worker sent out
import { layOut, keptShare, trueNearest } from '../core/wholeLayout.js';
import { classicalScaling, tsne } from '../core/otherLayouts.js';
import { clusterWithCheck } from '../core/clustering.js';
import { topicsWithCheck } from '../core/topicModels.js';
import { wordRule } from '../core/wordList.js';
import { watchScope } from '../privacy/networkWatch.js';
import { machineCheck } from '../core/machineCoding.js';

watchScope(self, (counts) => self.postMessage({ type: 'network', counts }));

const rowsOf = (dim, vectors) => {
  const rows = [];
  for (let i = 0; i < vectors.length / dim; i++) rows.push(vectors.subarray(i * dim, (i + 1) * dim));
  return rows;
};
const progress = (done, total) => self.postMessage({ type: 'progress', done, total });

function computerTool({ task, dim, vectors, method, settings, texts, stopWords, words, lexicon, kind, ks, labelled, left, classes, codable }) {
  if (task === 'machineCheck') return machineCheck({ labelled, left, classes, codable });
  const head = words ? wordRule(words, lexicon ?? null) : null; // design round 63: the project's word rule
  if (task === 'topics') return topicsWithCheck(texts, settings, new Set(stopWords), head);
  if (task === 'sweep') {
    const rows = kind === 'topic' ? null : rowsOf(dim, vectors);
    const words = new Set(stopWords ?? []);
    return ks.map((k, n) => {
      let result;
      try {
        result = kind === 'topic' ? topicsWithCheck(texts, { ...settings, k }, words, head) : clusterWithCheck(rows, { ...settings, k });
      } catch (error) {
        result = { error: error?.message ?? String(error) };
      }
      self.postMessage({ type: 'partial', k, result, done: n + 1, total: ks.length });
      return { k, result };
    });
  }
  const rows = rowsOf(dim, vectors);
  if (task === 'layout') return method === 'tsne' ? tsne(rows, { onProgress: progress }) : classicalScaling(rows);
  if (task === 'cluster') return clusterWithCheck(rows, settings);
  throw new Error(`No job “${task}”.`);
}

self.onmessage = ({ data }) => {
  try {
    if (data.task) {
      self.postMessage({ type: 'done', result: computerTool(data) });
      return;
    }
    const { dim, vectors, owners, nearest } = data;
    const rows = rowsOf(dim, vectors);
    const positions = layOut(rows, { onProgress: progress });
    const kept = keptShare(positions, nearest ?? trueNearest(rows, owners), owners);
    self.postMessage({ type: 'done', positions, kept }, [positions.buffer]);
  } catch (error) {
    self.postMessage({ type: 'failed', message: error?.message ?? String(error) });
  }
};
