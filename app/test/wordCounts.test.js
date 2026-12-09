import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordFrequencies, wordsOfStudent, stopWordsOf } from '../src/core/wordCounts.js';

const texts = [
  { text: 'Samarbeid og samarbeid igjen.', personId: 's1' },
  { text: 'Samarbeid med [person 1] var bra.', personId: 's2' },
  { text: 'Refleksjon var bra.', personId: 's3' },
];
const groupOf = (id) => (id === 's3' ? 'HF' : 'SV');

test('each word shows its uses and students, per group too', () => {
  const { words } = wordFrequencies(texts, { stopWords: stopWordsOf(), groupOf });
  const samarbeid = words[0];
  assert.deepEqual([samarbeid.word, samarbeid.uses, samarbeid.students], ['samarbeid', 3, 2]);
  assert.deepEqual(samarbeid.byGroup, { SV: { uses: 3, students: 2 } });
  assert.deepEqual(words.find((w) => w.word === 'bra').byGroup, { SV: { uses: 1, students: 1 }, HF: { uses: 1, students: 1 } });
});

test('stop words and placeholders are not counted', () => {
  const names = wordFrequencies(texts, { stopWords: stopWordsOf() }).words.map((w) => w.word);
  assert.ok(!names.includes('og') && !names.includes('var') && !names.includes('med'));
  assert.ok(!names.includes('person'));
});

test('the person can add and take out stop words', () => {
  const stop = stopWordsOf({ added: ['bra'], removed: ['og'] });
  const names = wordFrequencies(texts, { stopWords: stop }).words.map((w) => w.word);
  assert.ok(names.includes('og'));
  assert.ok(!names.includes('bra'));
});

test("one student's words", () => {
  assert.deepEqual(wordsOfStudent(texts, 's1', stopWordsOf()), [{ word: 'samarbeid', uses: 2 }, { word: 'igjen', uses: 1 }]);
});

test('the dialect pronoun "a" (she) is a stop word (list of 2026-12-06)', async () => {
  const { STOP_WORDS, STOP_WORDS_VERSION } = await import('../src/core/stopWords.js');
  assert.ok(STOP_WORDS.includes('a'));
  assert.equal(STOP_WORDS_VERSION, '2026-12-09');
});
