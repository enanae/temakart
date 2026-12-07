// Design round 30: Suggestions from a definition search or a random sample.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearestCoded, fromSearch, sampleOf, wouldSuggest, agreement, seedFor } from '../src/core/suggestionSources.js';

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

test('a sample is fixed by the seed and differs by code', () => {
  const pool = Array.from({ length: 100 }, (_, i) => i);
  assert.deepEqual(sampleOf(pool, 5), sampleOf(pool, 5));
  assert.equal(sampleOf(pool, 5).length, 20);
  assert.notEqual(seedFor(42, 'group work'), seedFor(42, 'deadline'));
});

test('agreement counts where the person and the computer said the same', () => {
  assert.equal(wouldSuggest({ similarity: 0.9 }), true);
  assert.equal(wouldSuggest({ similarity: null }), false);
  assert.deepEqual(agreement([{ added: true, suggested: true }, { added: false, suggested: true }, { added: false, suggested: false }]),
    { decided: 3, added: 1, suggested: 2, agreed: 2 });
});
