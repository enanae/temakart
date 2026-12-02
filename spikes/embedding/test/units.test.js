import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildUnits, splitParagraphs, splitSentences } from '../src/units.js';

test('splits sentences at full stops, question marks and exclamation marks', () => {
  assert.deepEqual(splitSentences('Det var bra. Var det? Ja!'), ['Det var bra.', 'Var det?', 'Ja!']);
});

test('keeps a transcription mark at the end of a paragraph with the last sentence', () => {
  assert.deepEqual(
    splitSentences('Det gikk ikkje. Vi prøvde å gjøre begge fornøyde. (ler)'),
    ['Det gikk ikkje.', 'Vi prøvde å gjøre begge fornøyde. (ler)'],
  );
});

test('keeps a transcription mark at the start of a sentence in that sentence', () => {
  assert.deepEqual(splitSentences('[uhørbart] Store problemer kan ikke løses av ett fag.'),
    ['[uhørbart] Store problemer kan ikke løses av ett fag.']);
});

test('splits paragraphs on blank lines', () => {
  assert.deepEqual(splitParagraphs('Første.\n\nAndre.\n \nTredje.'), ['Første.', 'Andre.', 'Tredje.']);
});

test('builds every unit kind with ids that point back to the answer', () => {
  const answers = [
    { answerId: 'INT-001-S1', interviewId: 'INT-001', text: 'En. To.\n\nTre.' },
    { answerId: 'INT-001-S2', interviewId: 'INT-001', text: 'Fire.' },
  ];
  assert.deepEqual(buildUnits(answers, 'interview').map((u) => u.id), ['INT-001']);
  assert.deepEqual(buildUnits(answers, 'answer').map((u) => u.id), ['INT-001-S1', 'INT-001-S2']);
  assert.deepEqual(buildUnits(answers, 'paragraph').map((u) => u.id), ['INT-001-S1-P1', 'INT-001-S1-P2', 'INT-001-S2-P1']);
  assert.deepEqual(buildUnits(answers, 'sentence').map((u) => u.text), ['En.', 'To.', 'Tre.', 'Fire.']);
});
