// Method expert review, second pass (8 Dec 2026): small fixes, each
// guarded here by its finding's id.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCodebook } from '../src/core/codebookFile.js';
import { Project } from '../src/core/project.js';

test('D9: a Category column in an imported codebook groups the codes', () => {
  const sheets = [{ name: 'Codebook', columns: ['Category', 'Code', 'Definition'], rows: [
    { Category: 'Motivation', Code: 'curiosity', Definition: 'wants to know' },
    { Category: 'Motivation', Code: 'career', Definition: '' },
    { Category: '', Code: 'loose', Definition: '' },
  ] }];
  const book = readCodebook(sheets);
  assert.equal(book.rows[0].category, 'Motivation');
  assert.equal(book.rows[2].category, undefined);
  const p = new Project();
  const report = p.bringInCodebook({ ...book, fileName: 'book.xlsx' }, () => null);
  assert.equal(report.categories, 1);
  assert.equal(report.grouped, 2);
  const motivation = p.categories.categories.find((c) => c.name === 'Motivation');
  assert.deepEqual([...motivation.codes].sort(), ['career', 'curiosity']);
  assert.match(p.history.entries.at(-1).text, /grouped 2 codes into 1 category from its Category column/);
});

import { ROUTES_VERSION } from '../src/core/project.js';
import { routeOf, toolOn } from '../src/core/route.js';
import { moveSavedStep } from '../src/core/stepMigration.js';

const project = (id, kind, called = 'themes') => {
  const p = new Project();
  p.chooseMethod({ id, kind, called, help: 'after', label: id });
  return p;
};
const tools = (p) => routeOf(p).map((s) => s.tool);

test('routes version 16: new defaults from the method review', () => {
  assert.ok(ROUTES_VERSION >= 16);
  for (const kind of ['eloKyngas', 'graneheim']) assert.ok(!tools(project('qca', kind, 'categories')).includes('codeCards'), `Q5 ${kind}`);
  assert.ok(toolOn(project('qca', 'mayringInductive', 'categories'), 'intercoder'), 'Q11');
  assert.ok(tools(project('hyb', 'fereday')).includes('noCodeFits'), 'H6');
  for (const kind of ['marton', 'akerlind']) assert.ok(!tools(project('phen', kind, 'categories of description')).includes('compare'), `P14 ${kind}`);
  assert.ok(tools(project('ta', 'reflexive')).includes('relate'), 'RTA-07');
  const template = routeOf(project('ta', 'codebook'));
  assert.equal(template.find((s) => s.tool === 'relate')?.label, 'Integrative themes and links', 'F11');
  const abd = tools(project('abd', 'timmermans', 'categories'));
  assert.ok(abd.indexOf('categories') > abd.indexOf('negativeCases') && abd.indexOf('relate') > abd.indexOf('categories'), 'A4, A11');
  const cr = tools(project('ta', 'reliability'));
  assert.ok(cr.indexOf('familiarisation') < cr.indexOf('codeCards') && cr.indexOf('preliminaryCoding') < cr.indexOf('codeCards'), 'CR F3');
  const deductive = tools(project('dca', 'mayringDeductive', 'categories'));
  assert.equal(deductive.indexOf('noCodeFits'), deductive.indexOf('readCode') + 1, 'answers no code fits straight after the coding');
  assert.equal(deductive.indexOf('negativeCases'), deductive.indexOf('noCodeFits') + 1, 'then negative cases');
});

test('routes version 16: a project saved before keeps the step it was on', () => {
  // Version 15 routes, tools in order, and steps to check by tool.
  const cases = [
    ['dca', 'mayringDeductive', 'categories', ['deidentify', 'codeCards', 'readCode', 'negativeCases', 'noCodeFits', 'intercoder', 'categories', 'compare', 'report'], ['negativeCases', 'noCodeFits', 'categories', 'report']],
    ['qca', 'eloKyngas', 'categories', null, ['readCode', 'categories', 'compare', 'report']],
    ['phen', 'marton', 'categories of description', null, ['outcomeSpace', 'reviewThemes', 'report']],
    ['ta', 'reliability', 'themes', null, ['codeCards', 'intercoder', 'readCode', 'categories', 'report']],
    ['abd', 'timmermans', 'categories', null, [['outliers', 'explanations'], ['negativeCases', 'explanations'], 'report']],
    ['ta', 'reflexive', 'themes', null, ['reviewThemes', 'defineCategories', 'report']],
  ];
  for (const [id, kind, called, given, checks] of cases) {
    const fresh = project(id, kind, called);
    const old = given ?? routeOf(Object.assign(Object.create(fresh), { method: { ...fresh.method, tools: OLD[`${id}/${kind}`] ?? {} } }), { before16: true }).map((s) => s.tool);
    // Plan 8: the work of Outliers and Negative cases is in Possible explanations.
    for (const [tool, now = tool] of checks.map((check) => [check].flat())) {
      const p = project(id, kind, called);
      p.step = old.indexOf(tool);
      assert.ok(p.step >= 0, `${id}/${kind} had ${tool}`);
      moveSavedStep(p, Date.now(), 15);
      assert.equal(routeOf(p)[p.step].tool, now, `${id}/${kind} ${tool}`);
    }
  }
  const now = project('dca', 'mayringDeductive', 'categories');
  now.step = 4;
  moveSavedStep(now, Date.now(), 23);
  assert.equal(now.step, 4, 'work saved with the latest version is not moved');
});

const OLD = { 'qca/eloKyngas': { codeCards: true }, 'phen/marton': { compare: true }, 'abd/timmermans': { relate: false, explanations: false }, 'ta/reflexive': { relate: false }, 'ta/reliability': { growTheme: true } };
