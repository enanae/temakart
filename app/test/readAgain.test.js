// 30 Dec 2026 (plan 10, session 2A): coded answers read again, picked at
// random, with a mark for each.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, press } from './lib/screen.js';
import { randomPlace } from '../src/core/answers.js';
import { Project } from '../src/core/project.js';
import { UNCODED } from '../src/core/uncoded.js';
import { CODED, FIRST_PLACES, READ_AGAIN, WITHOUT_CODE, fastestReading, nextAgain, readAgainSoFar, startedReadingAgain, suitsReadingAgain } from '../src/core/readAgain.js';
import { methodDraft } from '../src/core/methodDraft.js';

const REFLEXIVE = { id: 'ta', kind: 'reflexive' };
const MANY = 60;
const FACTS = { answers: MANY, students: MANY, groupNames: [], toolOn: () => false, version: 'test' };

// Every answer opened and coded "time" on an earlier day.
async function allCoded({ method = REFLEXIVE, answers = MANY, uncoded = 0 } = {}) {
  const screen = await codingScreen({ method, answers: madeUp(answers), step: 'Coding' });
  const { ws } = screen;
  ws.answers.forEach(({ id }, k) => {
    ws.project.openForCoding(id);
    ws.project.judgedAnswers.add(id);
    if (k >= uncoded) ws.project.codeAnswer(id, 'time', Date.now() - 864e5);
  });
  ws.go(1);
  return screen;
}
const start = async (options) => { const screen = await allCoded(options); press(screen.$('#readAgain')); return screen; };
const soFar = ({ ws }, which) => readAgainSoFar(ws.project, which);
const readOn = ({ ws }, { changing = false, skipping = false } = {}) => {
  if (changing) ws.addCode('work');
  if (!skipping) ws.readToTheEnd(ws.answers[ws.current].id);
  ws.goNextInMixedOrder();
};
const readMany = (screen, n, options) => { for (let k = 0; k < n; k += 1) readOn(screen, options); };
const lineOf = ({ $ }) => $('#stepRule').textContent;
const trailOf = ({ ws }) => ws.project.history.entries.map(({ text }) => text).filter((text) => /coded answers again, picked at random: /.test(text));

test('the button stands beside the count once every answer is opened, and enough are coded', async () => {
  assert.match(lineOf(await allCoded()), /Read coded answers again/);
  assert.doesNotMatch(lineOf(await allCoded({ uncoded: MANY - FIRST_PLACES + 1 })), /Read coded answers again/);
  const { ws, $ } = await allCoded();
  for (const kept of [ws.project.readAnswers, ws.project.judgedAnswers]) kept.delete(ws.answers[5].id);
  ws.project.uncodeAnswer(ws.answers[5].id, 'time');
  ws.render();
  assert.equal(Boolean($('#readAgain')), false, 'an answer is not opened yet');
});

test('methods that check their coding in another way do not get it', () => {
  for (const id of ['quant', 'gt', 'phen', 'sum']) assert.equal(suitsReadingAgain({ id, kind: '' }), false);
  assert.equal(suitsReadingAgain({ id: 'ta', kind: 'reliability' }), false);
  assert.equal(suitsReadingAgain(REFLEXIVE), true);
});

test('an answer read and left as it was, and one that was changed, each get their mark', async () => {
  const screen = await start();
  readOn(screen);
  readOn(screen, { changing: true });
  assert.deepEqual([soFar(screen).done, soFar(screen).changed], [2, 1]);
  assert.match(lineOf(screen), /1 of 2 changed$/);
});

test('an answer passed before there was time to read it is not counted, and comes back at the end', async () => {
  const screen = await start();
  const passed = screen.ws.answers[screen.ws.current].id;
  readOn(screen, { skipping: true });
  readMany(screen, FIRST_PLACES - 1);
  assert.equal(soFar(screen).done, FIRST_PLACES - 1);
  assert.equal(screen.ws.answers[screen.ws.current].id, passed);
});

test('a change among the last ten asks for ten more, and a full row without one does not', async () => {
  const screen = await start();
  readMany(screen, FIRST_PLACES - 1);
  readOn(screen, { changing: true });
  assert.equal(soFar(screen).places, FIRST_PLACES + 10);
  readMany(screen, 9);
  screen.ws.readToTheEnd(screen.ws.answers[screen.ws.current].id);
  assert.equal(soFar(screen).isFull, true);
  readOn(screen);
  assert.equal(soFar(screen).places, FIRST_PLACES + 20, 'the person reads on');
});

test('only coded answers are picked, and none of them twice', async () => {
  const screen = await start({ uncoded: 20 });
  readMany(screen, 35);
  const ids = soFar(screen).drawn.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.every((id) => screen.ws.project.codes.codesOf(id).length));
});

test('answers opened without a code are picked at random too, and counted on their own', async () => {
  const screen = await allCoded({ uncoded: 28 });
  const { ws } = screen;
  ws.readPattern(UNCODED, 'the answers opened without a code');
  readOn(screen, { changing: true });
  readMany(screen, 3);
  assert.match(lineOf(screen), /^Without a code1 of 4 coded Read coded answers again$/);
  assert.equal(soFar(screen, WITHOUT_CODE).of, 28, 'the one that got a code is still among them');
  assert.equal(soFar(screen, CODED), null);
  assert.ok(ws.project.history.entries.some(({ text }) => text === 'Read 4 answers without a code again, picked at random: coded 1 of them'));
  assert.match(JSON.stringify(methodDraft(ws.project, FACTS)), /I read 4 of the 28 answers without a code again, picked at random, and coded 1 of them\./);
});

test('the first answer picked is never the one that is open, which would get no mark', async () => {
  const { ws } = await allCoded();
  const ids = ws.answers.map(({ id }) => id);
  ws.project.readAgain.coded = startedReadingAgain(1);
  const first = nextAgain(ws.project, ids, null);
  assert.notEqual(nextAgain(ws.project, ids, first), first);
});

test('a code taken back with Undo leaves the answer as it was', async () => {
  const screen = await start();
  const { ws } = screen;
  ws.addCode('work');
  assert.equal(soFar(screen).changed, 1);
  ws.undo();
  assert.equal(soFar(screen).changed, 0, 'while it is open');
  ws.addCode('work');
  ws.goNextInMixedOrder();
  ws.undo();
  assert.deepEqual([soFar(screen).done, soFar(screen).changed], [1, 0], 'after going on');
});

test('codes renamed or merged while an answer is open do not change it, and neither does work done after other answers were chosen', async () => {
  const screen = await start();
  const { ws } = screen;
  ws.project.renameCode('time', 'hours');
  assert.equal(soFar(screen).changed, 0);
  const { id } = ws.answers[ws.current];
  ws.codeQuestion(null);
  ws.go(ws.answers.findIndex((answer) => answer.id !== id));
  ws.project.codeAnswer(id, 'work');
  assert.equal(soFar(screen).changed, 0);
});

test('the audit trail keeps one line, and the methods section says what was done and no more', async () => {
  const screen = await start();
  readMany(screen, 3, { changing: true });
  readMany(screen, 9);
  assert.deepEqual(trailOf(screen), ['Read 12 coded answers again, picked at random: changed the codes of 3']);
  const { codes } = screen.ws.project;
  const draft = JSON.stringify(methodDraft(screen.ws.project, FACTS));
  assert.match(draft, new RegExp(`I read 12 of the ${codes.byAnswer.size} coded answers again, picked at random, with their codes in view, and changed the codes of 3\\.`));
});

test('one answer read again is said in the singular, and the same line goes on with the next', async () => {
  const screen = await start();
  const lines = () => screen.ws.project.history.entries.map(({ text }) => text).filter((text) => text.includes('again, picked at random: '));
  readMany(screen, 1);
  assert.deepEqual(lines(), ['Read 1 coded answer again, picked at random: changed no codes']);
  readMany(screen, 1);
  assert.deepEqual(lines(), ['Read 2 coded answers again, picked at random: changed no codes']);
});

test('what was read again is kept with the project', async () => {
  const screen = await start();
  readMany(screen, 4);
  const again = new Project(JSON.parse(JSON.stringify(screen.ws.project)));
  assert.equal(again.codingPattern, READ_AGAIN);
  assert.equal(readAgainSoFar(again).done, 4);
});

test('neighbours in the file are not drawn after each other', () => {
  const order = Array.from({ length: 1000 }, (_, i) => [randomPlace(`1 R${i}`), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const near = order.filter((row, k) => k && Math.abs(row - order[k - 1]) < 10).length;
  assert.ok(near < 40, `${near} of 999; about 18 by chance`);
});

test('no reader is told off: time to read is far shorter than most people need', () => {
  assert.equal(fastestReading(45), 6000);
  assert.equal(fastestReading(2), 1500);
  assert.equal(fastestReading(900), 20_000);
});
