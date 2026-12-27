// How an answer is cut into sentences, and which of its words count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sentenceRanges, contentWords } from '../src/core/closestSentence.js';

test('stop words and short words do not count', () => {
  assert.deepEqual([...contentWords('Og jeg vet at vi fikk tid, ja.')], ['vet', 'fikk', 'tid']);
});

test('sentences split at end marks and line breaks', () => {
  const text = 'Første setning. Andre? Tredje!\n\nFjerde uten punktum';
  assert.deepEqual(sentenceRanges(text).map((r) => text.slice(r.start, r.end)), ['Første setning.', 'Andre?', 'Tredje!', 'Fjerde uten punktum']);
});

test('a decimal point is not a sentence end', () => {
  assert.deepEqual(sentenceRanges('Vi fikk 4.5 poeng. Bra.').length, 2);
});
