// Epic G1: the whole map's layout is the same every time for the same
// answers, fits the unit square, and says how well it keeps neighbours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layOut, fitSquare, pullInStragglers, EDGE, seeded, mapNearest, farOnMap, keptShare, trueNearest, epochsFor, settingsLine } from '../src/core/wholeLayout.js';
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

test('a few far-out dots are pulled in to a band instead of squeezing the rest', () => {
  const points = Array.from({ length: 200 }, (_, i) => [i % 20, Math.floor(i / 20)]);
  points.push([1000, 1000]);
  const fitted = fitSquare(pullInStragglers(points));
  const xs = [...fitted].filter((_, k) => k % 2 === 0);
  const rest = xs.slice(0, 200);
  assert.ok(Math.max(...rest) - Math.min(...rest) > 0.5, `the rest still fills much of the square (${Math.max(...rest) - Math.min(...rest)})`);
  const fromMiddle = pullInStragglers(points).map(([x, y]) => Math.hypot(x - 10, y - 5)); // the median
  assert.equal(fromMiddle.indexOf(Math.max(...fromMiddle)), 200, 'the far dot stays the furthest out');
});

test('islands that hold more than a tenth of the answers are pulled in too (backlog 7.4)', () => {
  const random = seeded(3);
  const cloud = Array.from({ length: 170 }, () => [random(), random()]);
  const islands = Array.from({ length: 30 }, (_, i) => (i % 2 ? [6 + random() * 0.05, 0.5] : [-5, 0.5 + random() * 0.05]));
  const fitted = fitSquare(pullInStragglers([...cloud, ...islands]));
  const xs = [...fitted].filter((_, k) => k % 2 === 0).slice(0, 170);
  assert.ok(Math.max(...xs) - Math.min(...xs) > 0.45, `the main cloud fills much of the map (${Math.max(...xs) - Math.min(...xs)})`);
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

test('the closest dots and far-on-the-map follow distances on the map', () => {
  const positions = Float32Array.from([0, 0, 0.1, 0, 0.5, 0, 1, 0]);
  assert.deepEqual(mapNearest(positions, 0, 2), [1, 2]);
  assert.deepEqual(mapNearest(positions, 0, 2, (j) => j === 1), [2, 3]);
  assert.equal(farOnMap(positions, 0, 1), false);
  assert.equal(farOnMap(positions, 0, 3), true);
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

test('big files get fewer passes', () => {
  assert.equal(epochsFor(1400), 500);
  assert.equal(epochsFor(5000), 200);
  assert.match(settingsLine(5000), /UMAP \(umap-js 1\.4\.0\), 15 neighbours, minimum distance 0\.1, 200 epochs, seed 42/);
});

test('the audit trail gets the map settings once', () => {
  const history = new ProjectHistory();
  const request = { kind: 'answers', modelId: 'paraphrase-multilingual-MiniLM-L12-v2', texts: ['a', 'b'] };
  assert.equal(recordMap(history, request, 0.55), true);
  assert.equal(recordMap(history, request, 0.55), false);
  assert.equal(history.size, 1);
  assert.match(mapTrailLine(request, 0.55), /^Map of all 2 answers laid out with UMAP .* keeps 55% of each answer’s 5 closest answers/);
});
