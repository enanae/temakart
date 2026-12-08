// Design round 56 (method review, cause 4): checks protected from what they
// check. A check is only evidence if what it checks could have failed it:
// its bar is set before its result, its sample is drawn from answers it was
// not shaped by, and the computer does not do the work being checked. The
// methods draft says which of these held.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project, ROUTES_VERSION } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { readsBeforeCoding } from '../src/core/methods.js';
import { moveSavedStep } from '../src/core/stepMigration.js';
import { methodDraft } from '../src/core/methodDraft.js';
import * as patterns from '../src/core/patterns.js';
import { setSample, bringInPartner, setBar, barFirst, usedInEarlierRounds, suggestedAfterTest } from '../src/core/coders.js';
import { readCodebook, codebookFileSheets } from '../src/core/codebookFile.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const { heldOutPool, placedRight } = patterns;
const project = (id, kind, called = 'themes') => {
  const p = new Project();
  p.chooseMethod({ id, kind, called, help: 'after', label: id });
  return p;
};
const tools = (p) => routeOf(p).map((s) => s.tool);
const facts = (on = []) => ({ answers: 100, students: 20, groupNames: [], toolOn: (id) => on.includes(id), version: 'test' });
const draft = (p, on) => methodDraft(p, facts(on)).map((s) => s.text).join(' ');
const ids = Array.from({ length: 200 }, (_, i) => `a${i}`);
const partnerFile = (coding) => ({ coder: 'Kari', coding, fingerprint: '', book: null });

test('fit is shown by what does not fit: answers no code fits in template TA and both directed kinds, least typical in directed', () => {
  assert.ok(tools(project('ta', 'codebook')).includes('noCodeFits'));
  for (const kind of ['hsiehShannon', 'mayringDeductive']) {
    const route = tools(project('dca', kind, 'categories'));
    assert.ok(route.includes('noCodeFits'), kind);
    assert.ok(route.includes('negativeCases'), kind);
  }
});

test('read before you code: no Apply code on a similar answer where reading is the method', () => {
  for (const [id, kind] of [['ta', 'reflexive'], ['phen', 'marton'], ['phen', 'akerlind'], ['qca', 'eloKyngas'], ['qca', 'graneheim'], ['qca', 'mayringInductive']]) {
    assert.ok(readsBeforeCoding({ id, kind }), `${id}/${kind}`);
  }
  for (const [id, kind] of [['ta', 'reliability'], ['dca', 'hsiehShannon'], ['gt', 'computational']]) {
    assert.ok(!readsBeforeCoding({ id, kind }), `${id}/${kind}`);
  }
});

test('routes version 15: a project saved before keeps the step it was on', () => {
  assert.ok(ROUTES_VERSION >= 15);
  // Version 14 Mayring deductive: deidentify codeCards readCode intercoder categories compare report
  for (const [step, tool] of [[2, 'readCode'], [3, 'intercoder'], [4, 'categories'], [6, 'report']]) {
    const p = project('dca', 'mayringDeductive', 'categories');
    p.step = step;
    moveSavedStep(p, Date.now(), 14);
    assert.equal(routeOf(p)[p.step].tool, tool, `step ${step}`);
  }
  const now = project('dca', 'mayringDeductive', 'categories');
  now.step = 4;
  moveSavedStep(now, Date.now(), ROUTES_VERSION);
  assert.equal(now.step, 4, 'work saved with today’s version is not moved');
});

test('bar first: the smallest acceptable alpha is logged with whether the scores had been seen, and drafted', () => {
  const p = project('ta', 'reliability');
  setSample(p, ids, 20);
  assert.ok(setBar(p, '0.8', 1000));
  assert.ok(!setBar(p, 0.8, 1001), 'no change, no entry');
  assert.match(p.history.entries.at(-1).text, /at 0\.80, before the agreement scores were seen/);
  assert.throws(() => setBar(p, 2), /between 0 and 1/);
  const coding = Object.fromEntries(p.coders.sample.ids.map((id) => [id, ['Peer learning']]));
  for (const id of p.coders.sample.ids) p.codeAnswer(id, 'Peer learning');
  bringInPartner(p, partnerFile(coding), 'kari.xlsx', 2000);
  assert.ok(barFirst(p));
  assert.match(draft(p), /smallest acceptable Krippendorff’s alpha at 0\.80 before the scores were seen \(Krippendorff 2019\)/);
  setBar(p, 0.7, 3000);
  assert.ok(!barFirst(p), 'a bar changed after the scores is said to be after');
  assert.match(draft(p), /at 0\.70 after the scores were seen/);
});

test('held out: a new round of the loop keeps the compared sample aside, here and in the partner’s file', () => {
  const p = project('ta', 'reliability');
  const first = setSample(p, ids, 20).ids;
  bringInPartner(p, partnerFile(Object.fromEntries(first.map((id) => [id, []]))), 'kari.xlsx', 2000);
  p.startRound('Revised definitions');
  assert.equal(p.coders.sample, null);
  assert.equal(p.coders.partner, null);
  assert.deepEqual([...usedInEarlierRounds(p)].sort(), [...first].sort());
  const pool = ids.filter((id) => !usedInEarlierRounds(p).has(id));
  const second = setSample(p, pool, 20).ids;
  assert.ok(second.every((id) => !first.includes(id)), 'round 2 draws other answers');
  p.defineCode('Peer learning');
  const book = readCodebook(readSheets(writeSheets(codebookFileSheets(p, { fingerprint: 'abc', answers: [], at: 0 }))));
  assert.deepEqual([...book.about.sampleEarlier].sort(), [...first].sort(), 'the partner leaves out the same answers');
  const back = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.equal(back.coders.earlier.length, 1);
  bringInPartner(p, partnerFile(Object.fromEntries(second.map((id) => [id, []]))), 'kari2.xlsx', 3000);
  assert.match(draft(p), /The sample held none of the answers in the earlier round’s sample/);
});

test('a round started before any comparison keeps its sample (nothing was tested on it yet)', () => {
  const p = project('ta', 'reliability');
  setSample(p, ids, 20);
  p.startRound();
  assert.ok(p.coders.sample);
  assert.equal(p.coders.earlier.length, 0);
});

test('same conditions: codings applied from suggestions after the test are counted in the draft', () => {
  const p = project('ta', 'reliability');
  const sample = setSample(p, ids, 10).ids;
  bringInPartner(p, partnerFile(Object.fromEntries(sample.map((id) => [id, []]))), 'kari.xlsx', 2000);
  p.codeAnswer('x1', 'Peer learning', 1500, { suggested: true });
  p.codeAnswer('x2', 'Peer learning', 2500, { suggested: true });
  p.codeAnswer('x3', 'Peer learning', 2600, { suggested: true });
  assert.equal(suggestedAfterTest(p), 2);
  assert.match(draft(p), /After the test, 2 codings were applied from the computer’s suggestions or similar answers; the test did not include coding with them/);
});

test('answers no code fits: the draft says how many were coded afterwards and how many stay without a code', () => {
  const p = project('dca', 'hsiehShannon', 'categories');
  for (const id of ['a1', 'a2', 'a3', 'a4']) p.readAnswers.add(id);
  p.codeAnswer('a1', 'Peer learning');
  p.codeAnswer('a2', 'New idea');
  p.history.add('Applied “New idea” to an answer no code fit (student 2)');
  const text = draft(p, ['noCodeFits']);
  assert.match(text, /listed apart \(Answers no code fits; Hsieh and Shannon 2005\): I coded 1 of them afterwards, and 2 answers are still without a code\./);
  assert.doesNotMatch(draft(p, []), /Answers no code fits/);
});

test('Nelson’s blind check draws the cluster’s half from answers not read in refinement, and says when it cannot', () => {
  const inside = Array.from({ length: 30 }, (_, i) => `p${i}`);
  const read = new Set(inside.slice(0, 15));
  const held = heldOutPool({ checked: {} }, inside, (id) => read.has(id), 10);
  assert.equal(held.heldOut, true);
  assert.ok(held.pool.every((id) => !read.has(id)));
  const decided = heldOutPool({ checked: { p0: true } }, inside, (id) => read.has(id), 10);
  assert.ok(decided.pool.includes('p0'), 'an answer already decided in the check stays in it');
  const few = heldOutPool({ checked: {} }, inside, (id) => id !== 'p29', 10);
  assert.deepEqual(few, { pool: inside, heldOut: false });
  assert.equal(placedRight({ inside: { fits: 8, of: 10 }, outside: { fits: 3, of: 10 } }), 15);
});

test('Nelson F4: no category is made from a pattern; the bar and held-out flag are kept and drafted', () => {
  assert.equal(patterns.categoryForPattern, undefined);
  const p = project('gt', 'computational', 'categories');
  const pattern = { id: 'p1', name: 'time', k: 0, runAt: 1, answerIds: ['a1', 'a2'], categoryId: null, checked: { a1: true, a2: true, b1: false, b2: true }, heldOut: true, bar: { placed: 3, of: 4, at: 5 } };
  p.computerTools.patterns.push(pattern);
  const back = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(back.computerTools.patterns[0].bar, { placed: 3, of: 4, at: 5 });
  assert.equal(back.computerTools.patterns[0].heldOut, true);
  assert.match(draft(p), /“time” fit 2 of 2 answers in the cluster and 1 of 2 outside, 3 of 4 placed right against a bar of 3 set before the first answer, the cluster’s half drawn from answers not read in refinement/);
});
