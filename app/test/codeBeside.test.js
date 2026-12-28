// A code pressed in the side panel opens beside the answer being coded, and
// the list under the code field says what each code means (25 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { besideCode, codeBesideHtml, codeMeaning } from '../src/ui/coding/readCode/codeBeside.js';

const TEXTS = { a1: 'We met on Mondays. Nobody had time.', a2: 'It took weeks to agree on words.', a3: 'Fine.' };
const REFLEXIVE = { id: 'ta', kind: 'reflexive', called: 'themes', help: 'while', label: 'Thematic analysis' };
const RELIABILITY = { ...REFLEXIVE, kind: 'reliability' };

function workspace(method, { keepsCodebook = false } = {}) {
  const project = new Project();
  project.chooseMethod(method);
  project.codeSegment('a1', 19, 35, 'no time');
  project.codeAnswer('a2', 'no time');
  const answers = Object.entries(TEXTS).map(([id, text], i) => ({ id, text, personId: String(i + 1) }));
  return {
    project,
    current: 2,
    besideCode: 'No time',
    answers,
    answer: (i) => answers[i],
    indexById: new Map(answers.map((a, i) => [a.id, i])),
    studentName: (i) => `Student ${i + 1}`,
    answerSourceHtml: (i) => `Student ${i + 1}`,
    answersWithCode: (code) => project.codes.answersWith(code),
    studentOf: (id) => answers.find((a) => a.id === id).personId,
    keepsCodebook: () => keepsCodebook,
  };
}
const beside = (ws) => codeBesideHtml(ws, besideCode(ws), 'Your codes');

test('the code shows its answers, only the coded words of one coded in part', () => {
  const html = beside(workspace(REFLEXIVE));
  assert.match(html, /It took weeks[\s\S]*Student 2[\s\S]*Nobody had time[\s\S]*Student 1/);
  assert.doesNotMatch(html, /We met on Mondays/);
  assert.doesNotMatch(html, /No definition yet/, 'the method keeps no codebook');
});

test('where coding is held to agreement, the codebook shows and earlier answers do not', () => {
  const ws = workspace(RELIABILITY, { keepsCodebook: true });
  assert.match(beside(ws), /No definition yet/);
  assert.doesNotMatch(beside(ws), /It took weeks/);
  assert.equal(codeMeaning(ws, 'no time'), 'No definition yet');
  ws.project.codeCards.set('no time', 'definition', 'Too little time');
  ws.project.codeCards.set('no time', 'example', 'a2');
  assert.match(beside(ws), /Too little time[\s\S]*<q data-own>It took weeks/);
});

test('the reliability sample hides earlier answers in every method', () => {
  const ws = { ...workspace(REFLEXIVE), sampleBlind: true };
  assert.doesNotMatch(beside(ws), /It took weeks/);
  assert.equal(codeMeaning(ws, 'no time'), '');
});

test('the button says what it codes, and is off when there is nothing to apply', () => {
  const ws = workspace(REFLEXIVE);
  assert.match(beside(ws), />Apply to this answer</);
  assert.match(beside({ ...ws, chosen: { answerId: 'a3', from: 0, to: 4 } }), />Apply to the chosen part</);
  assert.match(beside({ ...ws, current: 1 }), /disabled>Coded “no time”</);
});

test('the list under the code field gives the definition, otherwise words in quotation marks', () => {
  const ws = workspace(REFLEXIVE);
  assert.equal(codeMeaning(ws, 'no time'), '“Nobody had time.”');
  ws.project.codeCards.set('no time', 'definition', 'Too little time');
  assert.equal(codeMeaning(ws, 'no time'), 'Too little time');
});

test('long words are cut after a whole word', () => {
  const ws = workspace(REFLEXIVE);
  ws.answers[1].text = 'word '.repeat(40);
  ws.project.uncodeSegment(ws.project.codes.segmentsOf('a1')[0].id, 'no time');
  assert.match(codeMeaning(ws, 'no time'), /^“(word )+word…”$/);
});

test('a code merged away or removed leaves the list of codes', () => {
  const ws = workspace(REFLEXIVE);
  ws.besideCode = 'gone';
  assert.equal(besideCode(ws), null);
});
