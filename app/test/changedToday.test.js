// 29 Dec 2026: going back to coded answers moved no number in the app, so the
// work looked like nothing. These are the places that say it now.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, press } from './lib/screen.js';
import { Project } from '../src/core/project.js';
import { lastSession } from '../src/core/overview.js';
import { codedCounts, sessionCounts } from '../src/ui/lastSessionWords.js';
import { changedToday, CHANGED_TODAY } from '../src/core/changedToday.js';
import { codesChangedHtml } from '../src/ui/codesChangedToday.js';
import { factsBesideHeader } from '../src/ui/frameRail.js';
import { heldWords } from '../src/ui/heldOnStep.js';
import { recodeSample, setSample, undoRecode } from '../src/core/codingSample.js';
import { whatIsLeft } from '../src/ui/whatIsLeft.js';
import { stepStatus } from '../src/ui/stepStatus.js';

const DAY = 24 * 60 * 60 * 1000;
const yesterday = Date.now() - DAY;
const REFLEXIVE = { id: 'ta', kind: 'reflexive' };
const GROUNDED = { id: 'gt', kind: 'charmaz' };

// Every answer coded yesterday with "time", and moved on from.
async function codedYesterday({ method = REFLEXIVE, step = 'Coding', uncoded = [] } = {}) {
  const screen = await codingScreen({ method, answers: madeUp(), step });
  const { ws } = screen;
  ws.answers.forEach(({ id }, k) => {
    ws.project.openForCoding(id);
    ws.project.judgedAnswers.add(id);
    if (!uncoded.includes(k)) ws.project.codeAnswer(id, 'time', yesterday);
  });
  ws.go(1);
  return screen;
}
const idOf = ({ ws }, k) => ws.answers[k].id;
const line = ({ $ }) => $('#stepRule').textContent;
const said = (ws) => codesChangedHtml(ws).replace(/<[^>]+>/g, '');
const newCodes = (ws) => changedToday(ws.project).newCodes;

test('a second code on a coded answer shows at once under the step title, beside the count it does not move', async () => {
  const screen = await codedYesterday();
  assert.doesNotMatch(line(screen), /today/);
  screen.ws.addCode('work');
  assert.match(line(screen), /8 coded 1 code added to 1 coded answer today$/);
  assert.match(factsBesideHeader(screen.ws, screen.ws.routeNav.steps[screen.ws.routeNav.current]), /^2 codes · 1 new$/);
});

test('coding an answer for the first time is progress, not going back', async () => {
  const screen = await codedYesterday({ uncoded: [1] });
  screen.ws.addCode('time');
  screen.ws.addCode('work');
  assert.equal(said(screen.ws), '');
});

test('within one day, going back starts once the last answer is left', async () => {
  const { ws } = await codingScreen({ method: REFLEXIVE, answers: madeUp(), step: 'Coding' });
  ws.answers.forEach((_, i) => { ws.go(i); ws.addCode('time'); });
  ws.addCode('work');
  assert.equal(said(ws), '', 'the second code of the last answer');
  ws.go(0);
  ws.addCode('work');
  assert.equal(said(ws), '1 code added to 1 coded answer today');
});

test('a replaced code counts as work, and so does a removed one', async () => {
  const screen = await codedYesterday();
  const { project } = screen.ws;
  project.uncodeAnswer(idOf(screen, 2), 'time');
  project.codeAnswer(idOf(screen, 2), 'work');
  assert.equal(said(screen.ws), 'Codes changed on 1 coded answer today');
  assert.deepEqual(newCodes(screen.ws), ['work']);
  project.uncodeAnswer(idOf(screen, 2), 'work');
  assert.equal(said(screen.ws), 'Codes removed from 1 coded answer today');
  assert.deepEqual(newCodes(screen.ws), []);
});

test('answers split to another code count, and a renamed code is not a removed one', async () => {
  const { ws } = await codedYesterday();
  const ids = [2, 3].map((k) => ws.answers[k].id);
  ws.project.splitCode('time', ids, 'waiting', { keep: true });
  assert.equal(said(ws), 'Codes added to 2 coded answers today');
  ws.project.renameCode('waiting', 'long waits');
  assert.deepEqual(newCodes(ws), ['long waits']);
  ws.project.splitCode('time', [ws.answers[4].id], 'travel');
  assert.equal(said(ws), 'Codes changed on 3 coded answers today');
  assert.deepEqual(newCodes(ws), ['long waits', 'travel']);
});

test('it is kept with the project, and gone the next day', async () => {
  const screen = await codedYesterday();
  screen.ws.project.codeAnswer(idOf(screen, 2), 'work');
  const kept = new Project(JSON.parse(JSON.stringify(screen.ws.project)));
  assert.equal(changedToday(kept).ids.length, 1);
  assert.equal(changedToday(kept, Date.now() + DAY), null);
});

test('nothing is said of earlier work while the reliability sample is coded blind', async () => {
  const screen = await codedYesterday();
  screen.ws.project.codeAnswer(idOf(screen, 2), 'work');
  Object.defineProperty(screen.ws, 'sampleBlind', { value: true });
  assert.equal(said(screen.ws), '');
});

test('the answers changed today can be read again, in the order of the file', async () => {
  const screen = await codedYesterday();
  const { ws, $, $$ } = screen;
  for (const k of [5, 2]) ws.project.codeAnswer(idOf(screen, k), 'work');
  ws.render();
  assert.ok($$('#questionScope option').some(({ textContent }) => textContent === 'codes changed today · 2'));
  press($('#codesChanged'));
  assert.equal(ws.project.codingPattern, CHANGED_TODAY);
  assert.deepEqual(ws.patternScope().ids, [idOf(screen, 2), idOf(screen, 5)]);
  assert.ok(ws.inScope(ws.current), 'one of them is open');
  assert.match(line(screen), /^8 of 8 answers opened.*Codes added to 2 coded answers today$/, 'the count stays');
  assert.equal($('#codesChanged').getAttribute('aria-pressed'), 'true');
  press($('#codesChanged'));
  assert.equal(ws.project.codingPattern, null);
  assert.equal($('#codesChanged').getAttribute('aria-pressed'), 'false');
});

test('while coding, a grouping step says why its tick went', async () => {
  for (const method of [REFLEXIVE, GROUNDED]) {
    const screen = await codedYesterday({ method, step: method === GROUNDED ? 'Initial coding' : 'Coding' });
    const { ws, $$ } = screen;
    ws.project.categories.putIn(ws.project.categories.create('Everyday'), 'time');
    const coding = ws.routeNav.current; // the list of steps is worked out on arrival
    ws.routeNav.open(coding + 1, ws);
    ws.routeNav.open(coding, ws);
    ws.go(1);
    ws.addCode('work');
    assert.ok($$('.leftWords').some(({ textContent }) => textContent.includes('1 code in no category')), method.id);
  }
});

test('comparing stays the main move until every code is opened, and says how many are not', async () => {
  const screen = await codedYesterday();
  const { ws, $ } = screen;
  for (const k of [0, 1]) ws.project.codeAnswer(idOf(screen, k), 'work');
  ws.project.codeAnswer(idOf(screen, 2), 'family');
  ws.render();
  const seen = () => 'seen' in $('#compareCodes').dataset;
  assert.equal($('#comparedSoFar'), null);
  press($('#compareCodes'));
  assert.equal($('#underTitle').textContent, 'time');
  ws.showTab('code');
  assert.equal($('#comparedSoFar').textContent, '3 codes, 2 not opened');
  assert.ok(!seen());
  press($('#compareCodes'));
  assert.equal($('#underTitle').textContent, 'work');
  press($('#nextCode'));
  assert.ok('seen' in $('#nextCode').dataset, 'every code is opened');
  ws.showTab('code');
  assert.equal($('#comparedSoFar'), null);
  assert.ok(seen());
});

test('Next code goes to the codes not opened, also those higher up in the list', async () => {
  const screen = await codedYesterday();
  const { ws, $ } = screen;
  for (const k of [0, 1]) ws.project.codeAnswer(idOf(screen, k), 'work');
  ws.project.codeAnswer(idOf(screen, 2), 'family');
  press($('#compareCodes'));
  ws.project.openedCodes = new Set(['family']);
  ws.chooseBookCode('family');
  press($('#nextCode'));
  assert.equal($('#underTitle').textContent, 'time');
  press($('#nextCode'));
  assert.equal($('#underTitle').textContent, 'work');
});

test('a category sample opened again counts the answers opened again', async () => {
  const screen = await codedYesterday({ method: GROUNDED, step: 'Initial coding' });
  const { ws } = screen;
  const group = ws.project.categories.create('Everyday');
  const ids = [3, 4, 5].map((k) => idOf(screen, k));
  ws.project.codingSample = { categoryId: group.id, name: 'Everyday', group: null, toward: 'close', again: true, ids, reopened: [], at: Date.now() };
  ws.project.codingPattern = 'sample';
  ws.go(3);
  ws.go(3);
  ws.go(4);
  assert.match(stepStatus(ws, ws.routeNav.step), /^2 of 3 opened again in theoretical sampling for “Everyday”/);
});

test('the last session tells answers coded before from answers coded first', () => {
  const now = Date.now();
  const session = lastSession([{ text: 'Made the code “work”', at: now }], { a: { time: yesterday, work: now }, b: { time: now }, c: { time: yesterday } });
  assert.deepEqual([session.answersCoded, session.answersAgain], [2, 1]);
  assert.equal(codedCounts(session), 'coded 1 answer and added codes to 1 answer coded before');
  assert.equal(sessionCounts({ answersCoded: 28, answersAgain: 28, codesMade: ['a', 'b'] }), 'added codes to 28 answers coded before and made 2 new codes');
  assert.equal(sessionCounts({ answersCoded: 3, codesMade: [] }), 'coded 3 answers');
});

test('whatIsLeft still says nothing of loose codes in grounded theory elsewhere', async () => {
  const { ws } = await codedYesterday({ method: GROUNDED, step: 'Initial coding' });
  ws.project.categories.create('Everyday');
  assert.equal(whatIsLeft(ws, { tool: 'categories' }), '');
});

test('codes set aside to recode the reliability sample, and put back, are no change', () => {
  const project = new Project({ allOpenedAt: yesterday });
  const ids = ['a', 'b'];
  for (const id of ids) for (const code of ['time', 'rooms']) project.codeAnswer(id, code, yesterday);
  setSample(project, ids, 2);
  recodeSample(project);
  assert.equal(changedToday(project), null, 'codes set aside');
  project.codeAnswer('a', 'time');
  undoRecode(project);
  assert.equal(changedToday(project), null, 'codes put back');
  assert.deepEqual(project.codes.codesOf('a'), ['time', 'rooms']);
});

test('a step nobody can count says what it holds, or the day it was worked on', () => {
  const project = new Project({ method: GROUNDED });
  const axial = { tool: 'relate', label: 'Axial coding' };
  assert.equal(heldWords(project, axial), 'Started', 'saved before the day was kept');
  project.noteWorkOn('Axial coding');
  const [day] = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).split(' ');
  assert.match(heldWords(new Project(JSON.parse(JSON.stringify(project))), axial), new RegExp(`^Worked on ${day} `));
  project.relations.add({ kind: 'code', ref: 'time' }, 'relates to', { kind: 'code', ref: 'work' });
  assert.equal(heldWords(project, axial), '1 relation');
  const group = project.categories.create('Everyday');
  project.relations.core = { kind: 'category', ref: group.id };
  assert.equal(heldWords(project, { tool: 'selectiveCoding', label: 'Selective coding' }), 'core category: Everyday');
});
