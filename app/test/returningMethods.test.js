// Plan 8, part 1: the 15 kinds no teacher had judged since version 1.0 are
// worked to their own result (scripts/lib/methodWork.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { buildReturning, textsOf, studentsOf, questionsOf, RETURNING } from '../scripts/lib/returning.mjs';

const FILE = new URL('../../test-data/studentintervjuer_tverrfaglighet.xlsx', import.meta.url).pathname;
const ids = Array.from({ length: 1195 }, (_, i) => `R${i + 2}`);
const texts = textsOf(FILE, ids);
const NOW = Date.UTC(2026, 11, 15);
const students = studentsOf(FILE, ids);
const questions = questionsOf(FILE, ids);
const worked = (id, kind) => {
  const make = () => buildReturning({ ids, texts, students, questions, saved: { method: { id, kind }, history: [] }, kind: RETURNING.PLAUSIBLE, now: NOW });
  const state = make();
  return { state, again: make, project: Project.fromJSON(state) };
};
const written = (c) => Boolean(c.condensate?.trim());
// What each kind ends with, and that the test project holds it. The
// computational kind needs a clustering run in the page, so it is not here.
const OWN_RESULT = {
  'ta/reliability': (p) => p.coders.partner && p.codeNames().length > 10,
  'ta/codebook': (p) => p.categories.top.some((c) => p.categories.childrenOf(c).length),
  'dca/mayringDeductive': (p) => p.coders.partner && p.categories.top.length > 1,
  'dca/hsiehShannon': (p) => p.history.entries.some((e) => /^Negative case for/.test(e.text)),
  'phen/marton': (p) => p.categories.levels().length >= 3 && p.categories.dimensions.length > 0,
  'phen/akerlind': (p) => p.placedStudents().size > 0 && p.codes.byAnswer.size === 0,
  'sum/hsiehShannon': (p) => p.studiedWords.length > 1,
  'qca/malterud': (p) => p.categories.categories.filter((c) => !p.categories.childrenOf(c).length).every(written),
  'qca/eloKyngas': (p) => p.categories.top.some((c) => p.categories.childrenOf(c).length),
  'abd/timmermans': (p) => p.history.entries.some((e) => /surpris|theor/i.test(e.text)),
  'hyb/fereday': (p) => p.coders.partner && p.categories.categories.length > 1,
  'gt/classic': (p) => p.relations.core && Object.keys(p.saturated).length > 1,
  'gt/straussian': (p) => p.relations.core && p.relations.relations.length > 0,
  'gt/tjora': (p) => p.categories.categories.length > 2,
};
// Codes on parts of answers take three seconds to place: one of these kinds is
// built twice, for all five.
const BUILT_ONCE = ['qca/malterud', 'qca/eloKyngas', 'gt/straussian', 'gt/tjora'];
for (const [name, holds] of Object.entries(OWN_RESULT)) {
  test(`${name}: the test project reaches the method’s own result`, () => {
    const { state, again, project } = worked(...name.split('/'));
    assert.ok(holds(project), 'the method’s own result is there');
    assert.ok(project.memos.size > 0, 'memos');
    if (!BUILT_ONCE.includes(name)) assert.ok(JSON.stringify(again()) === JSON.stringify(state), 'the same on every run');
  });
}

test('filled on top of the project that skips steps, a method’s project holds only its own categories and codes', () => {
  const method = { id: 'ta', kind: 'reliability' };
  const fill = (saved, kind) => buildReturning({ ids, texts, students, questions, saved, kind, now: NOW });
  const clean = fill({ method, history: [] }, RETURNING.PLAUSIBLE);
  const onTop = fill(fill({ method, history: [] }, RETURNING.SKIPS), RETURNING.PLAUSIBLE);
  assert.deepEqual(onTop.categories, clean.categories);
  assert.deepEqual(onTop.codes, clean.codes);
});
