// Design round 30: Suggestions from a definition search; design round 42: a pattern's blind sample.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestCoded, fromSearch, seedFor } from '../src/core/suggestionSources.js';

const v = [[1, 0], [0.8, 0.6], [0, 1], [0.6, 0.8]];

test('the nearest coded answer, or none', () => {
  assert.deepEqual(nearestCoded(v, 1, [0, 2]).nearest, 0);
  assert.deepEqual(nearestCoded(v, 1, []), { nearest: null, similarity: null });
});

test('search hits skip decided answers and keep their order', () => {
  const hits = [{ index: 3, closeness: 0.9 }, { index: 1, closeness: 0.8 }, { index: 2, closeness: 0.1 }];
  const items = fromSearch(v, hits, [0], new Set([1]), 2);
  assert.deepEqual(items.map((x) => x.index), [3, 2]);
  assert.equal(items[0].nearest, 0);
});

test('a seed differs by name', () => {
  assert.notEqual(seedFor(42, 'group work'), seedFor(42, 'deadline'));
});
