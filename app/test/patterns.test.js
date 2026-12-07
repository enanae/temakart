// Design round 31: clusters named in Pattern detection carry into Pattern
// refinement as reading lists, and into categories through the codes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { UNNAMED, carryPatterns, categoryForPattern, namePattern, patternOf, patternsOf, patternsOfRun, scopeAnswerIds } from '../src/core/patterns.js';
import { computerHelpLines } from '../src/core/methodDraft.js';

const run = { at: 1000, kind: 'cluster' };
const make = () => {
  const project = new Project();
  const book = { patterns: project.computerTools.patterns, categories: project.categories, history: project.history };
  return { project, book };
};

test('naming a cluster makes a pattern with its answers in reading order, and says so in the audit trail', () => {
  const { project, book } = make();
  const p = namePattern(book, { run, k: 2, name: ' misunderstood terms ', answerIds: ['a3', 'a1', 'a2'], shownNumber: 3 });
  assert.equal(p.name, 'misunderstood terms');
  assert.deepEqual(p.answerIds, ['a3', 'a1', 'a2']);
  assert.equal(patternOf(project.computerTools.patterns, run, 2), p);
  assert.equal(project.categories.categories.length, 0, 'no category until a code is added');
  assert.match(project.history.entries.at(-1).text, /^Named cluster 3 “misunderstood terms” \(3 answers\)/);
});

test('a pattern can be renamed (its category with it) and unnamed (the category and codes stay)', () => {
  const { project, book } = make();
  const p = namePattern(book, { run, k: 0, name: 'terms', answerIds: ['a1'] });
  const { category, made } = categoryForPattern(project, p);
  assert.equal(made, true);
  project.categories.move('shared vocabulary', category.id);
  namePattern(book, { run, k: 0, name: 'language between fields', answerIds: ['a1'] });
  assert.equal(category.name, 'language between fields');
  namePattern(book, { run, k: 0, name: '', answerIds: ['a1'] });
  assert.equal(project.computerTools.patterns.length, 0);
  assert.deepEqual(project.categories.byId(category.id).codes, ['shared vocabulary']);
});

test('two patterns cannot share a name', () => {
  const { book } = make();
  namePattern(book, { run, k: 0, name: 'time', answerIds: ['a1'] });
  assert.throws(() => namePattern(book, { run, k: 1, name: 'Time', answerIds: ['a2'] }), /already a pattern/);
});

test('the first code read in a pattern makes its category once; a category of that name is reused', () => {
  const { project, book } = make();
  const p = namePattern(book, { run, k: 0, name: 'time', answerIds: ['a1'] });
  const first = categoryForPattern(project, p);
  const again = categoryForPattern(project, p);
  assert.equal(first.category, again.category);
  assert.equal(again.made, false);
  const q = namePattern(book, { run, k: 1, name: 'roles', answerIds: ['a2'] });
  const roles = project.categories.create('Roles');
  assert.equal(categoryForPattern(project, q).category, roles);
});

test('the unnamed clusters are the run’s answers outside every named pattern', () => {
  const { project, book } = make();
  const p = namePattern(book, { run, k: 0, name: 'time', answerIds: ['a2', 'a1'] });
  const patterns = patternsOfRun(project.computerTools.patterns, run);
  assert.deepEqual(scopeAnswerIds(patterns, UNNAMED, ['a1', 'a2', 'a3', 'a4']), ['a3', 'a4']);
  assert.deepEqual(scopeAnswerIds(patterns, p.id), ['a2', 'a1']);
  assert.equal(scopeAnswerIds(patterns, 'p99'), null);
});

test('patterns and the pattern being read survive saving and opening again; nonsense is dropped', () => {
  const { project, book } = make();
  const p = namePattern(book, { run, k: 0, name: 'time', answerIds: ['a1'] });
  project.readPattern(p.id, 'the pattern “time”');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(again.computerTools.patterns, project.computerTools.patterns);
  assert.equal(again.codingPattern, p.id);
  assert.equal(again.codingQuestion, null);
  assert.deepEqual(patternsOf([{ id: 'x' }, null, { id: 'p1', name: ' ', k: 0, answerIds: [] }]), []);
});

test('choosing a question stops reading a pattern', () => {
  const { project, book } = make();
  const p = namePattern(book, { run, k: 0, name: 'time', answerIds: ['a1'] });
  project.readPattern(p.id, 'the pattern “time”');
  project.codeOneQuestion(2, 'Question 2');
  assert.equal(project.codingPattern, null);
  assert.equal(project.codingQuestion, 2);
});

test('the methods draft says the clusters chose what was read and the categories come from the codes', () => {
  const { project, book } = make();
  namePattern(book, { run, k: 0, name: 'time', answerIds: ['a1', 'a2'] });
  // Round 12: nothing read yet, so the draft claims no reading.
  let lines = computerHelpLines(project, {});
  assert.ok(lines.some((l) => /named one cluster or topic as a pattern: “time” \(0 of 2 answers read\)\.$/.test(l)), lines.join('\n'));
  project.readAnswers.add('a1');
  lines = computerHelpLines(project, {});
  assert.ok(lines.some((l) => /“time” \(1 of 2 answers read\)\. Each was read most typical answer first.*categories come from the codes I applied/.test(l)), lines.join('\n'));
});

test('a rerun carries each name to the new cluster that shares most of its answers; others stay, listed, with their answers', () => {
  const { project, book } = make();
  const a = namePattern(book, { run, k: 0, name: 'terms', answerIds: ['a1', 'a2', 'a3', 'a4'] });
  const b = namePattern(book, { run, k: 1, name: 'effort', answerIds: ['b1', 'b2'] });
  const c = namePattern(book, { run, k: 2, name: 'rare', answerIds: ['c1', 'c2', 'c3'] });
  const rerun = { at: 2000 };
  const clusters = [
    { k: 5, shownNumber: 1, answerIds: ['a1', 'a2', 'a3', 'x1'] }, // 3 of 5 shared with "terms"
    { k: 6, shownNumber: 2, answerIds: ['b1', 'b2', 'c1'] }, // "effort" 2 of 3; "rare" 1 of 5
    { k: 7, shownNumber: 3, answerIds: ['c2', 'x2', 'x3', 'x4'] }, // "rare" 1 of 6
  ];
  const { carried, left } = carryPatterns(book, rerun, clusters);
  assert.deepEqual(carried.map((x) => [x.pattern.name, x.k]), [['effort', 6], ['terms', 5]]);
  assert.deepEqual(left, [c]);
  assert.equal(patternOf(project.computerTools.patterns, rerun, 5), a);
  assert.equal(patternOf(project.computerTools.patterns, rerun, 6), b);
  assert.deepEqual(a.answerIds, ['a1', 'a2', 'a3', 'a4'], 'a pattern keeps the answers it was named with');
  assert.equal(project.computerTools.patterns.length, 3, 'no name is lost');
  assert.match(project.history.entries.at(-1).text, /^Carried the name “terms” to cluster 1 of the new run \(60 % of the answers shared\)/);
  assert.deepEqual(carryPatterns(book, rerun, clusters).carried, [], 'carrying again changes nothing');
});
