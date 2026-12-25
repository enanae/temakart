// Design round 54, "Each step does its kind's job" (method review, 8 Dec
// 2026). Eleven of twelve method reviewers found a kind that talks and
// behaves like its family (cause 1), or a step that opens a tool doing a
// different job (cause 2). These pin the decided fixes: each kind says
// where its codes start, a step opens its own kind's tool, and a project
// saved on the old route keeps its step (routes version 14).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project, ROUTES_VERSION } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { startOf, startsFromCodebook, codingWords } from '../src/core/methods.js';
import { moveSavedStep } from '../src/core/stepMigration.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { codebookSheets } from '../src/core/reportTables.js';

const method = (id, kind) => ({ id, kind, called: 'themes', tools: {}, added: [] });
const projectWith = (id, kind, step = null) => {
  const project = new Project();
  project.method = method(id, kind);
  project.help = 'after';
  project.step = step;
  return project;
};
const stepOf = (project, label) => routeOf(project).find((s) => s.label === label);

test('a kind says where its codes start, not its family', () => {
  assert.equal(startOf(method('ta', 'reflexive')), 'inductive');
  assert.equal(startOf(method('ta', 'reliability')), 'deductive', 'coding reliability works from a codebook');
  assert.equal(startOf(method('ta', 'codebook')), 'combined', 'template analysis');
  assert.equal(startOf(method('abd', 'timmermans')), 'inductive', 'abduction codes openly, theories beside it');
  assert.ok(startsFromCodebook(method('ta', 'reliability')));
  assert.ok(!startsFromCodebook(method('gt', 'constructivist')));
  assert.notDeepEqual(codingWords(method('ta', 'reliability')), codingWords(method('ta', 'reflexive')));
});

test('each step opens its own kind’s tool', () => {
  const fw = projectWith('fw', 'gale');
  assert.equal(stepOf(fw, 'Working analytical framework').tool, 'categories');
  assert.deepEqual(stepOf(fw, 'Interpreting').home, { screen: 'coding', tab: 'matrix', view: 'whole' });
  assert.equal(stepOf(fw, 'Charting into the matrix').home.view, 'chart');
  assert.equal(stepOf(projectWith('phen', 'marton'), 'Test categories against the answers').tool, 'reviewThemes');
  assert.equal(stepOf(projectWith('phen', 'akerlind'), 'Categories of description').tool, 'reviewThemes', 'Åkerlind sorts whole accounts (routes version 18)');
  const hyb = projectWith('hyb', 'fereday');
  assert.equal(stepOf(hyb, 'Connect codes and identify themes').tool, 'categories');
  assert.equal(stepOf(hyb, 'Check against the data').tool, 'reviewThemes');
  assert.ok(!routeOf(hyb).some((s) => s.tool === 'relate'), 'connecting codes and identifying themes is one step');
  const template = projectWith('ta', 'codebook');
  assert.equal(stepOf(template, 'First template of codes').tool, 'categories');
  assert.ok(!routeOf(template).some((s) => s.label === 'Themes'), 'the template’s themes are made in the first template');
  assert.ok(stepOf(projectWith('sum', 'hsiehShannon'), 'Choose search terms'));
  assert.ok(stepOf(projectWith('abd', 'timmermans'), 'Possible explanations'));
});

test('every changed step says its own job', () => {
  const purpose = (id, kind, label) => stepOf(projectWith(id, kind), label).purpose;
  assert.match(purpose('fw', 'gale', 'Working analytical framework'), /Gale/);
  assert.match(purpose('ta', 'codebook', 'First template of codes'), /King/);
  assert.match(purpose('phen', 'marton', 'Test categories against the answers'), /Marton/);
  assert.match(purpose('hyb', 'fereday', 'Check against the data'), /Fereday/);
  assert.match(purpose('gt', 'straussian', 'Selective coding'), /storyline/);
  assert.match(purpose('sum', 'hsiehShannon', 'Choose search terms'), /Hsieh/);
});

test('a project saved on the old route keeps its step (routes version 14)', () => {
  assert.ok(ROUTES_VERSION >= 14);
  // [method, kind, step label saved on, the step it opens now]
  const cases = [
    ['fw', 'gale', 'Interpreting', 'Interpreting'],
    ['fw', 'gale', 'Working analytical framework', 'Working analytical framework'],
    ['phen', 'marton', 'Negative cases', 'Test categories against the answers'],
    ['phen', 'akerlind', 'Test categories against the answers', 'Categories of description'],
    ['ta', 'codebook', 'Themes', 'First template of codes'],
    ['ta', 'codebook', 'Coding and revising the template', 'Coding and revising the template'],
    ['hyb', 'fereday', 'Connect codes', 'Connect codes and identify themes'],
    ['hyb', 'fereday', 'Check against the data', 'Check against the data'],
    ['hyb', 'fereday', 'Report', 'Report'],
  ];
  for (const [id, kind, saved, now] of cases) {
    const project = projectWith(id, kind);
    // Version 15 added steps to template analysis; work saved on 13 was without them.
    // Version 16 switched Relate on in template analysis and Answers no
    // code fits in Fereday's hybrid; they were off then.
    const later = { ta: ['noCodeFits', 'relate'], hyb: ['noCodeFits'] }[id] ?? [];
    project.step = routeOf(project, { before14: true }).filter((s) => !later.includes(s.tool)).findIndex((s) => s.label === saved);
    assert.ok(project.step >= 0, `${saved} was a step`);
    moveSavedStep(project, Date.now(), 13);
    assert.equal(routeOf(project)[project.step].label, now, `${id}/${kind} ${saved}`);
  }
  const kept = projectWith('fw', 'gale', 6);
  moveSavedStep(kept, Date.now(), 14);
  assert.equal(kept.step, 6, 'work saved with version 14 is not moved');
});

test('Mayring: the selection criterion and level of abstraction are kept, logged and drafted', () => {
  const project = projectWith('qca', 'mayringInductive');
  assert.ok(project.setSelection('criterion', ' Statements about learning across disciplines '));
  assert.ok(!project.setSelection('criterion', 'Statements about learning across disciplines'), 'no change, no entry');
  project.setSelection('abstraction', 'Concrete benefits');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(again.selection, { criterion: 'Statements about learning across disciplines', abstraction: 'Concrete benefits', question: '' });
  assert.ok(project.history.entries.some((e) => e.text === 'Wrote the selection criterion: Statements about learning across disciplines'));
  const text = methodDraft(project, { answers: 10, students: 5, groupNames: [], toolOn: () => false, version: 'test' }).map((s) => s.text).join(' ');
  assert.match(text, /selection criterion \(Statements about learning across disciplines\) and the level of abstraction \(Concrete benefits\)/);
});

test('a codebook export says where each code came from, in kinds that start from a codebook', () => {
  const context = { answersById: new Map(), shownAnswer: (a) => a.text };
  const directed = projectWith('dca', 'hsiehShannon');
  directed.defineCode('Peer learning');
  directed.codes.add('a1', 'Workload');
  const [book] = codebookSheets(directed, context).sheets;
  const at = book.rows[0].indexOf('Came from');
  assert.ok(at > 0);
  const row = (code) => book.rows.find((r) => r.includes(code));
  assert.equal(row('Peer learning')[at], 'Codebook');
  assert.equal(row('Workload')[at], 'Answers');
  const reflexive = projectWith('ta', 'reflexive');
  reflexive.codes.add('a1', 'Workload');
  assert.ok(!codebookSheets(reflexive, context).sheets[0].rows[0].includes('Came from'));
});
