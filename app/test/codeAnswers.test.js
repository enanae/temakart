// Plan 10, cause 1: the answers behind a code stand beside the grouping
// board, and those behind a theme beside its definition.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { codeRead, codesWithWords, codeAnswersHtml } from '../src/ui/coding/codeAnswers.js';

const TEXTS = { a1: 'We met on Mondays. Nobody had time.', a2: 'It took weeks to agree on words.' };

function workspace(method = { id: 'ta', kind: 'reflexive', called: 'themes', help: 'while', label: 'Thematic analysis' }) {
  const project = new Project();
  project.chooseMethod(method);
  project.codeAnswer('a1', 'no time');
  project.codeAnswer('a1', 'met often');
  project.codeAnswer('a2', 'no time');
  const answers = Object.entries(TEXTS).map(([id, text], i) => ({ id, text, personId: String(i + 1) }));
  return {
    project,
    answer: (i) => answers[i],
    indexById: new Map(answers.map((a, i) => [a.id, i])),
    studentName: (i) => `Student ${i + 1}`,
    answerSourceHtml: (i) => `Student ${i + 1}`,
    answersWithCode: (code) => project.codes.answersWith(code),
    memosAbout: () => [],
    pickedCodes: () => [],
    codesCompared: () => null,
  };
}

test('the answers shown are those of the code pressed last, and stay while it exists', () => {
  const ws = workspace();
  const lists = { loose: ['met often'], inThemes: ['no time'] };
  assert.equal(codeRead(ws, lists), 'met often', 'before any press: the first code in no theme');
  assert.equal(codeRead(ws, { loose: [], inThemes: ['no time'] }), 'no time', 'or the first in a theme');
  ws.codeRead = 'no time';
  assert.equal(codeRead(ws, lists), 'no time');
  ws.codeRead = 'a code merged away';
  assert.equal(codeRead(ws, lists), 'met often');
  assert.equal(codeRead(ws, { loose: [], inThemes: [] }), null);
});

test('a code in the open theme shows words from its answers: its example, or the clearest not shown above it', () => {
  const ws = workspace();
  const item = (_, code) => `<b>${code}</b>`;
  assert.match(codesWithWords(ws, ['met often', 'no time'], item), /met often<\/b>.*We met on Mondays.*no time<\/b>.*It took weeks/);
  assert.match(codesWithWords(ws, ['no time'], item), /It took weeks/, 'the answer with no other code');
  ws.project.codeCards.set('no time', 'example', 'a1');
  assert.match(codesWithWords(ws, ['no time'], item), /We met on Mondays/);
  assert.doesNotMatch(codesWithWords(ws, ['not used yet'], item), /codeWords/);
});

test('the pressed code shows all its answers and its themes, and says how to share it where the kind allows', () => {
  const ws = workspace();
  const theme = ws.project.categories.create('Time');
  assert.match(codeAnswersHtml(ws, 'no time'), /In no theme yet/);
  ws.project.categories.move('no time', theme.id);
  ws.project.categories.create('Words');
  ws.chosenCode = 'no time';
  const html = codeAnswersHtml(ws, 'no time');
  assert.match(html, /We met on Mondays[\s\S]*Student 1[\s\S]*It took weeks[\s\S]*Student 2/);
  assert.match(html, /For one more theme, open it and press Also here/);
  assert.doesNotMatch(html, /2 answers/, 'no counts where the kind leaves them off');
});
