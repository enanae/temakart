// 28 Dec 2026 (backlog 18.1): after a large code is split, its answers are
// gone through once with all the new codes, and how far that is, is shown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, press } from './lib/screen.js';
import { Project } from '../src/core/project.js';
import { splitLines } from '../src/core/draftWords.js';

const CODEBOOK = { id: 'ta', kind: 'codebook' };
const LARGE = 24; // more than the list under a code shows at once

async function splitCode({ size = LARGE, split = 3, method = CODEBOOK } = {}) {
  const answers = Array.from({ length: size + 2 }, (_, i) => ({ text: `Svar nummer ${i} om eksamen.` }));
  const screen = await codingScreen({ method, answers, step: 'preliminaryCoding' });
  const { ws } = screen;
  ws.answers.forEach(({ id }) => ws.project.readAnswers.add(id));
  const under = ws.answers.slice(0, size).map(({ id }) => id);
  for (const id of under) ws.project.codeAnswer(id, 'assessment');
  ws.project.splitCode('assessment', under.slice(0, split), 'exam nerves', { keep: true });
  ws.openCard('assessment');
  return { ...screen, under };
}

const stateWords = ({ $ }) => $('#splitState')?.textContent.replace(/\s+/g, ' ') ?? '';
const barWords = ({ $ }) => $('#changeAsk')?.textContent ?? '';
const hereId = (ws) => ws.answers[ws.current].id;
const newCode = ({ $$ }, name) => $$('[data-split-code]').find((b) => b.dataset.splitCode === name);
const lastEntry = (ws) => ws.project.history.entries.at(-1).text;

function goThrough(screen, count) {
  for (let k = 0; k < count; k += 1) press(screen.$('#nextInOrder'));
}

test('a large code that is split says how many answers have a new code', async () => {
  const screen = await splitCode();
  assert.match(screen.$('.underName').textContent, /24 answers.*, 3 with a new code/);
  assert.match(screen.$('#goThroughSplit').textContent, /Go through the 24 answers/);
  screen.ws.openCard('exam nerves');
  assert.match(stateWords(screen), /Split from “assessment”\. 24 of its 24 answers are not gone through yet/);
});

test('a code whose answers are all in the list is not offered it', async () => {
  const screen = await splitCode({ size: 6 });
  assert.equal(stateWords(screen), '');
});

test('answers without a new code come first, in the random order', async () => {
  const screen = await splitCode();
  const { ws, $, under } = screen;
  press($('#goThroughSplit'));
  const { ids } = ws.project.openChanges()[0];
  assert.deepEqual(new Set(ids.slice(-3)), new Set(under.slice(0, 3)));
  const random = ws.order.map((i) => ws.answers[i].id).filter((id) => under.slice(3).includes(id));
  assert.deepEqual(ids.slice(0, -3), random);
  assert.equal(hereId(ws), ids[0]);
});

test('applying a new code does not move on; Next answer counts the answer', async () => {
  const screen = await splitCode();
  const { ws, $ } = screen;
  press($('#goThroughSplit'));
  const first = hereId(ws);
  press(newCode(screen, 'exam nerves'));
  assert.equal(hereId(ws), first);
  assert.deepEqual(ws.project.codes.codesOf(first), ['assessment', 'exam nerves']);
  assert.match(barWords(screen), /0 of 24 answers gone through/);
  press(newCode(screen, 'exam nerves'));
  assert.deepEqual(ws.project.codes.codesOf(first), ['assessment']);
  goThrough(screen, 1);
  assert.notEqual(hereId(ws), first);
  assert.match(barWords(screen), /1 of 24 answers gone through/);
  press($('#back'));
  assert.equal(hereId(ws), first);
  assert.ok(newCode(screen, 'exam nerves'), 'an answer gone back to can still be changed');
});

test('a code made on the way joins the others, and the answers before it are listed', async () => {
  const screen = await splitCode();
  const { ws, $, $$ } = screen;
  press($('#goThroughSplit'));
  goThrough(screen, 2);
  ws.addCode('fair marks');
  assert.deepEqual($$('[data-split-code]').map((b) => b.dataset.splitCode), ['exam nerves', 'fair marks']);
  const made = ws.project.openChanges().find(({ label }) => label === 'fair marks');
  assert.equal(made.ids.length, 2);
  goThrough(screen, LARGE - 2);
  assert.match(stateWords(screen), /2 answers were gone through before “fair marks” was made/);
  press($('[data-made-late]'));
  assert.match(barWords(screen), /Since “fair marks” was made/);
});

test('after the last answer the page of the code says what came of it', async () => {
  const screen = await splitCode();
  const { ws, $, under } = screen;
  press($('#goThroughSplit'));
  press(newCode(screen, 'exam nerves'));
  goThrough(screen, LARGE);
  assert.equal(ws.tab, 'codebook');
  assert.match(stateWords(screen), /All 24 answers gone through: 4 have a new code, 20 have none/);
  assert.match(lastEntry(ws), /^Went through all 24 answers coded “assessment” after splitting it: 4 have a new code, 20 have none/);
  press($('#removeSplitSource'));
  assert.equal(ws.project.codes.answersWith('assessment').length, 20);
  assert.ok(under.slice(0, 3).every((id) => ws.project.codes.codesOf(id).join() === 'exam nerves'));
  assert.match(stateWords(screen), /4 have a new code, 20 have none/);
  assert.ok(!$('#removeSplitSource'));
});

test('the rest can be left, and gone on with later', async () => {
  const screen = await splitCode();
  const { ws, $ } = screen;
  press($('#goThroughSplit'));
  goThrough(screen, 5);
  press($('[data-change-leave]'));
  $('#changeReason').value = 'examples are enough';
  $('#changeLeave').onsubmit({ preventDefault() {} });
  assert.match(stateWords(screen), /5 of 24 answers gone through/);
  assert.equal(ws.project.openChanges().length, 0);
  assert.match(splitLines(ws.project)[0], /split into 1 code, and 5 of the 24 answers coded with it were gone through again/);
  press($('#goThroughSplit'));
  assert.match(barWords(screen), /5 of 24/);
});

test('how far it is, is kept with the project and is no step for Undo', async () => {
  const screen = await splitCode();
  const { ws, $ } = screen;
  press($('#goThroughSplit'));
  const steps = ws.undoStack.length;
  goThrough(screen, 4);
  assert.equal(ws.undoStack.length, steps);
  const saved = new Project(JSON.parse(JSON.stringify(ws.project)));
  assert.equal(saved.splitState('assessment').gone.length, 4);
});

test('renaming and merging keep the codes of a split together', () => {
  const project = new Project({ method: CODEBOOK });
  for (const id of ['a', 'b', 'c']) project.codeAnswer(id, 'assessment');
  project.splitCode('assessment', ['a'], 'nerves', { keep: true });
  project.splitCode('assessment', ['b'], 'grades', { keep: true });
  project.goThroughSplit('assessment', ['c', 'b', 'a']);
  project.renameCode('assessment', 'exams');
  project.mergeCodes('nerves', 'grades');
  assert.deepEqual(project.splitState('exams').into, ['grades']);
  assert.equal(project.splitState('exams').withNew.length, 2);
  assert.ok(project.splitPass('exams'));
  project.mergeCodes('grades', 'exams');
  assert.equal(project.splitState('exams'), null);
});

test('moving an answer to a code from elsewhere is not a split', () => {
  const project = new Project({ method: CODEBOOK });
  for (const id of ['a', 'b']) project.codeAnswer(id, 'assessment');
  project.codeAnswer('c', 'time');
  project.splitCode('assessment', ['a'], 'time');
  assert.equal(project.splitState('assessment'), null);
});

test('where an answer has one code, a new one stands in its place', () => {
  const project = new Project({ method: { id: 'quant', kind: 'krippendorff' } });
  for (const id of ['a', 'b', 'c']) project.codeAnswer(id, 'assessment');
  project.splitCode('assessment', ['a'], 'nerves');
  project.pressSplitCode('assessment', 'b', 'nerves');
  assert.deepEqual(project.codes.codesOf('b'), ['nerves']);
  project.pressSplitCode('assessment', 'b', 'nerves');
  assert.deepEqual(project.codes.codesOf('b'), ['assessment']);
});

test('a number key presses a new code, and Next answer leaves the cursor on them', async () => {
  const screen = await splitCode();
  const { ws, $ } = screen;
  press($('#goThroughSplit'));
  document.onkeydown({ key: '1', target: document.body, preventDefault() {} });
  assert.ok(ws.project.codes.hasCode(hereId(ws), 'exam nerves'));
  press($('#nextInOrder'));
  assert.equal(document.activeElement.dataset.focus, 'splitCode-0');
});

test('Shift ticks the pressed answer only, and says so', async () => {
  const { $, $$ } = await splitCode();
  const row = $$('.underAnswers .pickAnswer')[4];
  row.onclick({ shiftKey: true, target: row, preventDefault() {} });
  assert.equal($('#tickedCount').textContent, '1 ticked, one press for each');
});
