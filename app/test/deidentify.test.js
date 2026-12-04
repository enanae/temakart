import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordsIn, findWords, reasonsFor, kindFor, phraseIn } from '../src/core/deidentify.js';

test('a first name is found with a capital letter, not as an ordinary word', () => {
  assert.deepEqual(reasonsFor('Per', false), ['name']);
  assert.deepEqual(reasonsFor('per', false), []);
});

test('a capital letter counts in the middle of a sentence, not at its start', () => {
  assert.deepEqual(wordsIn('Faget var nyttig. Jeg likte Tverrfag-seminaret').map((w) => w.word), ['Tverrfag-seminaret']);
});

test('places, universities and course codes say why they were found', () => {
  assert.deepEqual(reasonsFor('Tromsø', false), ['place']);
  assert.deepEqual(reasonsFor('NTNU', true), ['institution']);
  assert.deepEqual(reasonsFor('EXPHIL1000', true), ['course']);
  assert.equal(kindFor(['name']), 'person');
  assert.equal(kindFor(['institution']), 'place');
  assert.equal(kindFor(['course']), 'course');
  assert.equal(kindFor(['capital']), 'detail');
});

test('each word shows its uses and how many students used it; own text counts no student', () => {
  const rows = findWords([
    { text: 'Jeg snakket med Kari om faget.', personId: 's1' },
    { text: 'Kari og jeg tok SOS1001 i Bergen.', personId: 's2' },
    { text: 'Memo: Kari sier mye.', personId: null },
  ]);
  const kari = rows.find((r) => r.key === 'kari');
  assert.equal(kari.uses, 3);
  assert.equal(kari.students, 2);
  assert.equal(rows[0].key, 'kari');
  assert.ok(rows.some((r) => r.key === 'sos1001' && r.kind === 'course'));
  assert.ok(rows.some((r) => r.key === 'bergen' && r.kind === 'place'));
});

test('words and phrases the person adds are found as whole words, in any case', () => {
  assert.equal(phraseIn('Den eneste samiske studenten. Samiske studenter', 'samiske').length, 2);
  assert.equal(phraseIn('samiskeste', 'samiske').length, 0);
  const rows = findWords([{ text: 'Den eneste samiske studenten i klassen.', personId: 's1' }], ['eneste samiske']);
  assert.deepEqual(rows.map((r) => [r.key, r.reasons]), [['eneste samiske', ['own']]]);
});

test('a word that also appears in small letters is not flagged for its capital alone', () => {
  const rows = findWords([
    { text: 'Det var fint, sa hun. Men Jeg tror at Canvas-siden hjalp.', personId: 's1' },
    { text: 'Jeg vet ikke, men det hjalp.', personId: 's2' },
    { text: 'Og jeg likte det.', personId: 's3' },
  ]);
  assert.deepEqual(rows.map((r) => r.key), ['canvas-siden']);
});

test('a word of your own shows on the list even before it is found', () => {
  const rows = findWords([{ text: 'Ingenting her.', personId: 's1' }], ['eneste samiske']);
  assert.deepEqual(rows.map((r) => [r.key, r.uses]), [['eneste samiske', 0]]);
});
