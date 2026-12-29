// Plan 5, week 2: a long list in boxes of ten, one box open. The boxes
// never claim more than the person decided, and the total is always said.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ITEM, partsOf, partWith, firstPartLeft, partProgress } from '../src/core/parts.js';
import { codingProgress } from '../src/core/readForCoding.js';
import { Project } from '../src/core/project.js';
import { partStripHtml, partFootHtml, openPartOf, setOpenPart } from '../src/ui/partStrip.js';
import { codingScreen, press, settle } from './lib/screen.js';

const states = (done, total) => Array.from({ length: total }, (_, i) => (i < done ? ITEM.DONE : ITEM.LEFT));
const words = (html) => html.replace(/<[^>]+>/g, '').trim();

test('a list is split in tens, with what is over in the last box', () => {
  assert.deepEqual(partsOf(23), [{ from: 0, to: 10 }, { from: 10, to: 20 }, { from: 20, to: 23 }]);
  assert.deepEqual(partsOf(0), []);
  assert.equal(partWith(19), 1);
  assert.equal(partWith(-1), 0);
});

test('coming back opens the first box with anything left', () => {
  assert.equal(firstPartLeft(states(12, 23)), 1);
  assert.equal(firstPartLeft(states(23, 23)), 0);
});

test('a finished box says what is left in the others', () => {
  assert.deepEqual(partProgress(states(10, 23), 0), { from: 0, to: 10, done: 10, left: 0, elsewhere: 13 });
  const foot = partFootHtml({ unit: 'student', verb: 'charted', states: states(10, 23), at: 0 });
  assert.match(foot, /0 left here, 13 in the other boxes/);
  assert.match(foot, /data-part-done>Next 10 students</, 'then the next box is the main move');
  assert.match(partFootHtml({ unit: 'student', verb: 'charted', states: states(9, 23), at: 1 }), />Next 3 students</);
});

test('the line gives the range, the total and what is done; each box has a spoken name', () => {
  const html = partStripHtml({ unit: 'answer', verb: 'checked', states: states(12, 142), at: 1 });
  assert.match(words(html), /^Answers 11 to 20 of 142 · 2 of 10 checked/);
  assert.match(html, /aria-current="true" aria-label="Answers 11 to 20, 2 of 10 checked"/);
  assert.match(html, /aria-label="Answers 141 to 142, 0 of 2 checked"/);
});

test('where nothing is counted, the boxes only say which items they hold', () => {
  const view = { unit: 'answer', verb: '', states: states(12, 23), at: 0 };
  const html = partStripHtml(view) + partFootHtml(view);
  assert.doesNotMatch(html, /class="done"|checked|left here|data-part-done/);
  assert.match(html, />1–10</);
});

test('many boxes that would only say a range are one menu, with every ten still a choice', () => {
  const html = partStripHtml({ unit: 'answer', verb: '', states: states(0, 142), at: 2 });
  assert.equal((html.match(/<option/g) ?? []).length, 15);
  assert.match(html, /<option value="2" selected>21 to 30</);
  assert.doesNotMatch(html, /partBox"/);
});

test('a short list has no boxes and no Next', () => {
  const view = { unit: 'answer', verb: 'checked', states: states(1, 4), at: 0 };
  assert.equal(words(partStripHtml(view)), '4 answers · 1 of 4 checked');
  assert.equal(partFootHtml(view), '');
});

test('each list keeps the box it has open, also when the list has become shorter', () => {
  const ws = {};
  assert.equal(openPartOf(ws, 'a', states(12, 40)), 1);
  setOpenPart(ws, 'a', 3);
  assert.equal(openPartOf(ws, 'a', states(12, 40)), 3);
  assert.equal(openPartOf(ws, 'a', states(12, 25)), 2);
  assert.equal(openPartOf(ws, 'b', states(0, 40)), 0);
});

test('coding counts answers gone through; every answer needs a code only in quantitative content analysis', () => {
  const answers = ['a1', 'a2', 'a3', 'a4'].map((id) => ({ id }));
  const project = new Project({ method: { id: 'ta', kind: 'reflexive' }, readAnswers: ['a1', 'a2', 'a3'], judgedAnswers: ['a1', 'a2'] });
  project.codes.add('a1', 'tid');
  assert.deepEqual(codingProgress(project, answers), { done: 3, coded: 1, notRelevant: 0, uncoded: 2, decided: 2, of: 4 }, 'the open answer is not decided yet');
  project.method = { id: 'quant', kind: 'krippendorff' };
  assert.deepEqual(codingProgress(project, answers), { done: 1, coded: 1, notRelevant: 0, uncoded: 0, decided: 1, of: 4 });
});

const students = (n) => Array.from({ length: n }, (_, i) => ({ id: `a${i}`, personId: `p${i}`, question: 'q', text: `Svar nummer ${i} om samarbeid mellom fag og hvordan gruppen delte arbeidet mellom seg gjennom semesteret.` }));
const codeAll = (p) => { for (let i = 0; i < 23; i += 1) p.codeAnswer(`a${i}`, 'samarbeid'); };

test('charting: ten students at a time; a summary fills the dot in place; any box can be opened', async () => {
  const { $, $$ } = await codingScreen({ method: { id: 'fw', kind: 'gale' }, answers: students(23), step: 'Charting into the matrix', setUp: codeAll });
  assert.equal($$('.chartRow').length, 10);
  assert.match($('.partWhere').textContent, /^Students 1 to 10 of 23 · 0 of 10 charted$/);
  const field = $('.chartField');
  field.value = 'Delte arbeidet';
  field.onchange();
  assert.match($('.partWhere').textContent, /1 of 10 charted$/);
  assert.equal($$('.partBox i.done').length, 1);
  assert.match($('.partLeft').textContent, /^9 left here, 13 in the other boxes$/);
  press($$('.partBox')[2]);
  await settle();
  assert.equal($$('.chartRow').length, 3);
  assert.equal($('#partNext'), null, 'the last box');
});
