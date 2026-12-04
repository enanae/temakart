import { test } from 'node:test';
import assert from 'node:assert/strict';
import { typicalWords, wordsOf } from '../src/core/keyness.js';

const hf = (id, text) => ({ text, personId: id, group: 'HF' });
const sv = (id, text) => ({ text, personId: id, group: 'SV' });
const texts = [
  ...['h1', 'h2', 'h3', 'h4'].map((id) => hf(id, 'Jeg vokste som menneske, og refleksjon ga mening. Det var fint.')),
  hf('h5', 'Refleksjon refleksjon refleksjon.'),
  ...['s1', 's2', 's3', 's4', 's5'].map((id) => sv(id, 'Vi samarbeidet i gruppa, og samarbeid ga resultater. Det var fint.')),
];
const groupOf = (id) => texts.find((t) => t.personId === id).group;

test('typical words are more common in the group and not likely by chance', () => {
  const { words } = typicalWords(texts, groupOf, 'HF');
  const names = words.map((w) => w.word);
  assert.ok(names.includes('refleksjon'));
  assert.ok(!names.includes('fint'), 'as common in both groups');
  assert.ok(!names.includes('samarbeidet'), 'more common in the other group');
  const refleksjon = words.find((w) => w.word === 'refleksjon');
  assert.equal(refleksjon.uses, 7);
  assert.equal(refleksjon.students, 5);
  assert.ok(refleksjon.logLikelihood >= 3.84);
  assert.ok(refleksjon.timesMore > 10);
});

test('a word used by fewer students than the minimum is left out', () => {
  const only = [hf('h1', 'Unikt unikt unikt unikt unikt.'), hf('h2', 'Noe annet.'), sv('s1', 'Noe annet her.'), sv('s2', 'Helt annet.')];
  const of = (id) => only.find((t) => t.personId === id).group;
  assert.equal(typicalWords(only, of, 'HF').words.some((w) => w.word === 'unikt'), false);
  assert.equal(typicalWords(only, of, 'HF', { minStudents: 1 }).words.some((w) => w.word === 'unikt'), true);
});

test('placeholders are never counted', () => {
  assert.deepEqual(wordsOf('Jeg og [person 1] dro til [place 2].'), ['jeg', 'og', 'dro', 'til']);
});
