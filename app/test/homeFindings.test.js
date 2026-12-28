// Plan 10, cause 2: the overview shows the themes in the person's words with
// the quote they chose, and no answer before de-identification is finished.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { usedLast } from '../src/core/overview.js';
import { findingsHtml } from '../src/ui/coding/homeFindings.js';

const ANSWERS = [
  { id: 'a1', personId: '1', question: 'How did it go?', text: 'nobody had time to meet' },
  { id: 'a2', personId: '2', question: 'How did it go?', text: 'we argued about words' },
];

function workspace(saved) {
  const project = new Project(saved);
  if (!saved) {
    project.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'while', label: 'Thematic analysis' });
    project.codeAnswer('a1', 'no time', 1000);
    project.codeAnswer('a2', 'Words', 2000);
  }
  return {
    project,
    answers: ANSWERS,
    corpus: { units: ANSWERS.map((a) => ({ ...a, answerId: a.id })) },
    answer: (i) => ANSWERS[i],
    indexById: new Map(ANSWERS.map((a, i) => [a.id, i])),
    studentName: (i) => `Student ${i + 1}`,
    answerSourceHtml: (i) => `Student ${i + 1}`,
    answersWithCode: (code) => project.codes.answersWith(code),
    overviewAnswers: true, // Show answers is pressed
    categoryQuestions: () => '2 of 6 questions: Q1, Q3',
  };
}

test('the codes used last come newest first, each with its last answer, without those taken off', () => {
  const { project } = workspace();
  assert.deepEqual(usedLast(project, 6), [{ code: 'Words', answerId: 'a2' }, { code: 'no time', answerId: 'a1' }]);
  assert.equal(usedLast(project, 1).length, 1);
  project.codes.remove('a2', 'Words');
  assert.deepEqual(usedLast(project, 6), [{ code: 'no time', answerId: 'a1' }]);
});

test('before there are themes, the codes used last show with their answer', () => {
  const html = findingsHtml(workspace());
  assert.match(html, /The codes you used last/);
  assert.match(html, /Words[\s\S]*we argued about words[\s\S]*Student 2[\s\S]*no time/);
});

test('a theme shows its definition and the quote chosen last; no quote is picked for the person', () => {
  const ws = workspace();
  const theme = ws.project.categories.create('Time');
  ws.project.categories.move('no time', theme.id);
  assert.match(findingsHtml(ws), /Your themes[\s\S]*Q1, Q3[\s\S]*no time/);
  assert.doesNotMatch(findingsHtml(ws), /nobody had time/, 'nothing is chosen yet');
  ws.project.quotes.add({ answerId: 'a1', personId: '1', from: 0, to: 15 });
  ws.project.categories.setDifference(theme, 'Meeting is the hard part');
  assert.match(findingsHtml(ws), /Meeting is the hard part[\s\S]*<q>nobody had time<\/q>/);
});

test('answers show only once asked for, and the themes always', () => {
  const ws = workspace();
  ws.overviewAnswers = false;
  assert.match(findingsHtml(ws), /Words[\s\S]*no time/);
  assert.match(findingsHtml(ws), /Show answers/);
  assert.doesNotMatch(findingsHtml(ws), /we argued/);
});

test('no answer shows while a word found in De-identify is not checked', () => {
  const ws = workspace();
  ws.corpus.units[1] = { ...ws.corpus.units[1], text: 'we argued with Kristoffer about words' };
  const html = findingsHtml(ws);
  assert.doesNotMatch(html, /we argued/);
  assert.match(html, /when every word found in <button [^>]*id="homeToDeidentify"[^>]*>De-identify<\/button> is checked/);
});

test('an empty project has nothing to show', () => {
  assert.equal(findingsHtml(workspace({})), '');
});
