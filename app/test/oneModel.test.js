// Design round 57: one model for every method. Judgements put a unit under
// a label; each kind is a rule set over that model.
import test from 'node:test';
import assert from 'node:assert/strict';
import { JudgementBook, ROLES } from '../src/core/judgements.js';
import { KIND_RULES, rulesOf, JUDGES } from '../src/core/kindRules.js';
import { METHODS } from '../src/core/methods.js';
import { Project } from '../src/core/project.js';

const allKinds = METHODS.flatMap((m) => m.kinds.map((k) => ({ id: m.id, kind: k.id, steps: k.steps })));

test('every kind of every method has a rule set, and no rule set is left over', () => {
  const ids = allKinds.map((k) => `${k.id}/${k.kind}`);
  assert.deepEqual(ids.filter((id) => !KIND_RULES[id]), []);
  assert.deepEqual(Object.keys(KIND_RULES).filter((id) => !ids.includes(id)), []);
  for (const r of Object.values(KIND_RULES)) {
    assert.ok(Object.values(JUDGES).includes(r.judges));
    assert.ok(['one', 'many'].includes(r.parents));
    assert.ok(r.levels >= 1 && r.levels <= 3);
  }
});

test('a kind whose route reviews themes against the answers may judge that an answer fits', () => {
  for (const k of allKinds.filter((k) => k.steps.some(([, tool]) => tool === 'reviewThemes'))) {
    assert.ok(rulesOf(k).roles.includes(ROLES.FITS), `${k.id}/${k.kind}`);
  }
});

test('a judgement is added once, found by its unit, and removed', () => {
  const book = new JudgementBook();
  assert.equal(book.add({ unit: { answer: 'a1' }, label: 'c1', role: ROLES.FITS }), true);
  assert.equal(book.add({ unit: { answer: 'a1' }, label: 'c1', role: ROLES.FITS }), false);
  book.add({ unit: { student: 's4' }, label: 'c1', role: 'primary' });
  assert.deepEqual(book.answersWith('c1', ROLES.FITS), ['a1']);
  assert.equal(book.where({ label: 'c1' }).length, 2);
  assert.equal(book.remove({ answer: 'a1' }, 'c1', ROLES.FITS), true);
  assert.equal(book.size, 1);
});

test('a project saved before the one model keeps its reviewing marks as judgements', () => {
  const old = { categories: {}, review: { t1: ['a1', 'a2'], t2: ['a3'] } };
  const project = new Project(old);
  assert.deepEqual(project.fitsOf('t1'), ['a1', 'a2']);
  assert.deepEqual(project.fitsOf('t2'), ['a3']);
  const saved = JSON.parse(JSON.stringify(project.toJSON()));
  assert.equal(saved.review, undefined);
  assert.deepEqual(new Project(saved).fitsOf('t1'), ['a1', 'a2']);
  assert.equal(new Project(saved).judgements.size, 3);
});
