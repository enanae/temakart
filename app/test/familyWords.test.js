// Plan 8, part 1: a sentence shared by a family of methods is said only where
// it is true of the kind (five simulated teachers, 15 kinds, Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { bookOf, bookChangesSinceTest } from '../src/core/coders.js';
import { heldBelow, condensable } from '../src/core/categoryHolds.js';
import { quotesByCategory } from '../src/core/report.js';

const project = (id, kind) => {
  const p = new Project();
  p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id });
  return p;
};
const draft = (p, facts = {}) => methodDraft(p, { answers: 100, students: 20, groupNames: [], toolOn: () => false, version: 'test', ...facts }).map((s) => s.text).join(' ');

test('a method with a name of its own is not called a variant of its family', () => {
  assert.match(draft(project('qca', 'malterud')), /follows systematic text condensation \(Malterud 2012\)/);
  assert.match(draft(project('gt', 'tjora')), /follows stepwise-deductive induction \(Tjora 2021\)/);
  const mayring = draft(project('dca', 'mayringDeductive'));
  assert.match(mayring, /deductive category assignment \(Mayring 2014\)/);
  assert.doesNotMatch(mayring, /directed/i);
});

test('groups shown when comparing groups: said only where the method has that step', () => {
  const hidden = { groupNames: ['Study programme'] };
  const p = project('phen', 'akerlind');
  assert.doesNotMatch(draft(p, hidden), /while coding/);
});

test('Elo and Kyngäs: the draft asks for the unit of analysis, which the app never does', () => {
  assert.match(draft(project('qca', 'eloKyngas')), /\[Say what your unit of analysis was/);
  assert.doesNotMatch(draft(project('qca', 'graneheim')), /\[Say what your unit of analysis was/);
});

const nested = (id, kind) => {
  const p = project(id, kind);
  for (const [answer, code] of [['a1', 'lack of time'], ['a2', 'help from others']]) p.codes.add(answer, code);
  const top = p.categories.create('Working together');
  const sub = p.categories.create('Conditions');
  p.categories.move('lack of time', sub.id);
  p.categories.move('help from others', sub.id);
  p.categories.setParent(sub, top.id);
  return { p, top, sub };
};

test('a category that only holds subcategories says what they hold, not that it has no codes', () => {
  const { p, top, sub } = nested('qca', 'eloKyngas');
  assert.match(heldBelow(p, top), /^1 \D+, 2 codes$/);
  assert.equal(heldBelow(p, sub), '');
});

test('Malterud: a condensate is written for each subgroup, not for the group above', () => {
  const { p, sub } = nested('qca', 'malterud');
  assert.deepEqual(condensable(p), [sub]);
});

test('Åkerlind: a quote stands under the category its student’s account is placed in', () => {
  const p = project('phen', 'akerlind');
  const category = p.categories.create('Cooperation as sharing out');
  p.placeAccount(7, category, 'Student 7');
  assert.equal(heldBelow(p, category), '1 account placed');
  p.quotes.add({ answerId: 'a1', personId: 7, from: 0, to: 4 });
  const { groups, loose } = quotesByCategory(p);
  assert.equal(groups[0].quotes.length + loose.length, 1);
  assert.equal(loose.length, 0);
});

test('grouping codes after the test of the codebook is not a change of the codebook', () => {
  const p = project('hyb', 'fereday');
  p.codes.add('a1', 'lack of time');
  p.coders.tested = { at: 1, book: bookOf(p) };
  p.categories.move('lack of time', p.categories.create('Conditions').id);
  assert.equal(bookChangesSinceTest(p).total, 0);
});
