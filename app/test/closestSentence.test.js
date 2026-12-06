// Coding screen walk 2026-12-06: a similar answer shows the sentence that
// shares the most words with the answer being coded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { closestSentence, sentenceRanges, contentWords } from '../src/core/closestSentence.js';

const pick = (text, other) => { const r = closestSentence(text, other); return text.slice(r.start, r.end); };

test('stop words and short words do not count', () => {
  assert.deepEqual([...contentWords('Og jeg vet at vi fikk tid, ja.')], ['vet', 'fikk', 'tid']);
});

test('sentences split at end marks and line breaks', () => {
  const text = 'Første setning. Andre? Tredje!\n\nFjerde uten punktum';
  assert.deepEqual(sentenceRanges(text).map((r) => text.slice(r.start, r.end)), ['Første setning.', 'Andre?', 'Tredje!', 'Fjerde uten punktum']);
});

test('the sentence with most shared words wins', () => {
  const text = 'Vi hadde møter på Teams. Fagene har ulike tradisjoner for rapporter. Det gikk fint.';
  assert.equal(pick(text, 'Rapporten ble et lappeteppe fordi fagene har så ulike tradisjoner.'), 'Fagene har ulike tradisjoner for rapporter.');
});

test('no shared word gives the first sentence', () => {
  assert.equal(pick('Alfa beta. Gamma delta.', 'Ingenting felles her'), 'Alfa beta.');
});

test('a decimal point is not a sentence end', () => {
  assert.deepEqual(sentenceRanges('Vi fikk 4.5 poeng. Bra.').length, 2);
});
