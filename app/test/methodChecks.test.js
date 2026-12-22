// Plan 5, week 4: what a method's source asks for and a project lacks is
// said when the step is left and again in the report.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { unmetOnLeaving, unmetInReport, categoriesWithoutMemo, smallSample } from '../src/core/methodChecks.js';

const project = (id, kind) => { const p = new Project(); p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id }); return p; };

test('Mayring: a first sample coded and not revised is said, and not while it is still coded', () => {
  const p = project('qca', 'mayringInductive');
  p.ensureFirstSample(Array.from({ length: 60 }, (_, k) => `p${k}`), 7);
  p.codeAnswer('a1', 'time');
  assert.equal(unmetOnLeaving(p, 'readCode'), null);
  p.codeRemainingAnswers();
  assert.match(unmetOnLeaving(p, 'readCode').says, /^Mayring 2014/);
  assert.match(unmetInReport(p, 200).join(), /not revised after a first part/);
  p.firstSample.doneAt -= 1000;
  p.setSelection('criterion', 'every statement about time');
  assert.equal(unmetOnLeaving(p, 'readCode'), null);
  assert.deepEqual(unmetInReport(p, 200), []);
});

test('quantitative: leaving the reliability step untested says what that costs; thematic analysis is not asked', () => {
  const p = project('quant', 'krippendorff');
  assert.match(unmetOnLeaving(p, 'intercoder').says, /^Krippendorff 2019/);
  p.coders.partner = { name: 'B', coding: {}, mine: {} };
  assert.equal(unmetOnLeaving(p, 'intercoder'), null);
  assert.equal(unmetOnLeaving(project('ta', 'codebook'), 'intercoder'), null);
});

test('a reliability sample under the least size for the file is named with both numbers', () => {
  const p = project('quant', 'krippendorff');
  p.coders.sample = { ids: Array.from({ length: 20 }, (_, k) => `a${k}`) };
  const small = smallSample(p, 1195);
  assert.equal(small.size, 20);
  assert.ok(small.least > 20);
  assert.match(unmetInReport(p, 1195).join(), /reliability sample of 20 answers, under the least of \d+/);
});

test('Graneheim and Lundman: categories with no theme are said until a theme is named', () => {
  const p = project('qca', 'graneheim');
  p.codeAnswer('a1', 'time');
  p.categories.create('Pressure');
  assert.ok(unmetOnLeaving(p, 'categories'));
  p.addLatentTheme('Being between');
  assert.equal(unmetOnLeaving(p, 'categories'), null);
  assert.deepEqual(unmetInReport(p, 200), []);
});

test('grounded theory: the report names the categories no memo is about', () => {
  const p = project('gt', 'constructivist');
  const [a, b] = ['Finding a place', 'Asking for help'].map((name) => p.categories.create(name));
  p.memos.add({ kind: 'category', ref: a.id }, 'Students wait to be asked.');
  assert.deepEqual(categoriesWithoutMemo(p), [b.name]);
  assert.match(unmetInReport(p, 200).join(), /without a memo: “Asking for help”/);
  for (let k = 0; k < 5; k += 1) p.categories.create(`Category ${k}`);
  assert.match(unmetInReport(p, 200).join(), /6 categories without a memo/);
});
