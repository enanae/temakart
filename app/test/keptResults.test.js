import test from 'node:test';
import assert from 'node:assert/strict';
import { packNeighbours, unpackNeighbours } from '../src/core/keptResults.js';
import { neighboursKey } from '../src/core/readFile.js';
import { findAllNeighbours } from '../src/core/neighbours.js';

test('closest paragraphs come back from their packed form exactly', async () => {
  const vectors = Array.from({ length: 40 }, (_, i) => { const v = new Float32Array(8).map((_, d) => Math.sin(i * 7 + d * 3)); const n = Math.hypot(...v); return v.map((x) => x / n); });
  const owners = vectors.map((_, i) => `p${i % 9}`);
  const neighbours = await findAllNeighbours(vectors, owners, 12);
  assert.deepEqual(unpackNeighbours(packNeighbours(neighbours)), neighbours.map((list) => list.map(([j, s]) => [j, Math.fround(s)])));
  assert.deepEqual(unpackNeighbours(packNeighbours([[], [[0, 0.5]]])), [[], [[0, 0.5]]]);
});

test('the kept closest paragraphs are found again only for the same paragraphs and people', async () => {
  const a = await neighboursKey(['k1', 'k2'], ['A', 'B']);
  assert.equal(a, await neighboursKey(['k1', 'k2'], ['A', 'B']));
  assert.notEqual(a, await neighboursKey(['k1', 'k2'], ['A', 'A']));
  assert.notEqual(a, await neighboursKey(['k2', 'k1'], ['A', 'B']));
});
