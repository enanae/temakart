// Epic G1: the whole map's layout is the same every time for the same
// answers, fits the unit square, and says how well it keeps neighbours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { alikeShare, layOut, fitSquare, EDGE, mapNearest, keptShare, trueNearest, settingsLine } from '../src/core/wholeLayout.js';
import { spreadDots } from '../src/core/spreadDots.js';
import { seeded } from '../src/core/seeded.js';
import { mapTrailLine, recordMap } from '../src/map/wholeMap.js';
import { ProjectHistory } from '../src/core/history.js';

// Made-up embeddings: 6 topics, 20 answers each, normalised.
function madeUpVectors(n = 120, dim = 24, topics = 6) {
  const random = seeded(7);
  const centres = Array.from({ length: topics }, () => Array.from({ length: dim }, () => random() - 0.5));
  return Array.from({ length: n }, (_, i) => {
    const v = centres[i % topics].map((x) => x + (random() - 0.5) * 0.3);
    const length = Math.hypot(...v);
    return Float32Array.from(v, (x) => x / length);
  });
}

test('the same vectors give the same map, number for number', () => {
  const vectors = madeUpVectors();
  assert.deepEqual([...layOut(vectors)], [...layOut(vectors)]);
});

test('every position lies inside the unit square', () => {
  const positions = layOut(madeUpVectors());
  assert.equal(positions.length, 240);
  for (const x of positions) assert.ok(x >= 0 && x <= 1, `${x} is outside 0..1`);
});

const near = (a, b) => Math.abs(a - b) < 1e-6;

test('fitSquare keeps the shape and centres the short side', () => {
  const [x0, y0, x1, y1] = fitSquare([[0, 0], [2, 1]]);
  assert.ok(near(x0, EDGE) && near(x1, 1 - EDGE), `${x0} ${x1}`);
  assert.ok(near(y0, EDGE + 0.25 * (1 - 2 * EDGE)) && near(y1, EDGE + 0.75 * (1 - 2 * EDGE)), `${y0} ${y1}`);
});

test('very small files still get a map', () => {
  assert.equal(layOut([]).length, 0);
  assert.equal(layOut(madeUpVectors(3)).length, 6);
  assert.equal(layOut(madeUpVectors(6)).length, 12);
});

test('answers on the same topic mostly land close together', () => {
  const vectors = madeUpVectors();
  const owners = vectors.map((_, i) => `student ${i}`);
  const kept = keptShare(layOut(vectors), trueNearest(vectors, owners), owners);
  assert.ok(kept > 0.4, `keeps only ${kept}`);
});

test('the closest dots follow distances on the map', () => {
  const positions = Float32Array.from([0, 0, 0.1, 0, 0.5, 0, 1, 0]);
  assert.deepEqual(mapNearest(positions, 0, 2), [1, 2]);
  assert.deepEqual(mapNearest(positions, 0, 2, (j) => j === 1), [2, 3]);
});

test('the true closest answers skip the same student', () => {
  const vectors = [[1, 0], [1, 0], [0.9, 0.1], [0, 1]].map((v) => Float32Array.from(v));
  const nearest = trueNearest(vectors, ['a', 'a', 'b', 'c'], 1);
  assert.deepEqual(nearest[0], [2]);
});

test('kept share counts true neighbours that are also close on the map', () => {
  const positions = Float32Array.from([0, 0, 0.1, 0, 1, 0]);
  assert.equal(keptShare(positions, [[1], [0], []], ['a', 'b', 'c'], 1), 1);
  assert.equal(keptShare(positions, [[2], [], []], ['a', 'b', 'c'], 1), 0);
});

test('dots on top of each other are moved apart, the others stay', () => {
  const positions = spreadDots(Float32Array.from([0.5, 0.5, 0.5, 0.5, 0.501, 0.5, 0.9, 0.9]), 0.02);
  const between = (i, j) => Math.hypot(positions[2 * i] - positions[2 * j], positions[2 * i + 1] - positions[2 * j + 1]);
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) assert.ok(between(i, j) > 0.0199, `${i} and ${j}: ${between(i, j)}`);
  assert.ok(near(positions[6], 0.9) && near(positions[7], 0.9));
});

test('answers with the same words get a dot each', () => {
  const vectors = madeUpVectors();
  const positions = layOut([...vectors, vectors[0], vectors[0]]);
  const places = new Set([0, 120, 121].map((i) => `${positions[2 * i].toFixed(3)} ${positions[2 * i + 1].toFixed(3)}`));
  assert.equal(places.size, 3);
});

test('dots side by side: the share that are similar, without the same student', () => {
  const positions = Float32Array.from([0, 0, 0.1, 0, 0.2, 0, 1, 0]);
  const vectors = [[1, 0], [1, 0], [0, 1], [0, 1]];
  assert.equal(alikeShare(positions, vectors, ['a', 'b', 'c', 'd'], 0.7, 1), 0.75); // 2 sits beside 1
  assert.equal(alikeShare(positions, vectors, ['a', 'a', 'a', 'a'], 0.7, 1), null);
});

test('big files get fewer steps', () => {
  assert.match(settingsLine(1400), /^t-SNE, perplexity 30, 500 steps, started from the first two principal components, cosine distance/);
  assert.match(settingsLine(5000), /350 steps/);
});

test('the audit trail gets the map settings once', () => {
  const history = new ProjectHistory();
  const request = { kind: 'answers', modelId: 'paraphrase-multilingual-MiniLM-L12-v2', texts: ['a', 'b'] };
  assert.equal(recordMap(history, request, 0.55), true);
  assert.equal(recordMap(history, request, 0.55), false);
  assert.equal(history.size, 1);
  assert.match(mapTrailLine(request, 0.55), /^Map of all 2 answers laid out with t-SNE.* keeps 55% of each answer’s 5 closest answers/);
});
