// Saved work must survive app updates (Ane, 2026-12-03). Round 5 merged
// route steps, so a step number saved before then pointed one step too
// far on. Routes version 2 moved Read and code in Åkerlind's route. These
// pin that such a project opens on the step it was on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { saveSession, loadSession } from '../src/core/session.js';
import { ThemeBook } from '../src/core/themes.js';
import { Project, ROUTES_VERSION } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { moveSavedStep, matchingStep, ROUND_5_ROUTES_LIVE } from '../src/core/stepMigration.js';

const BEFORE = ROUND_5_ROUTES_LIVE - 60_000;
const AFTER = ROUND_5_ROUTES_LIVE + 60_000;

function projectWith(id, kind, step) {
  const project = new Project();
  project.method = { id, kind, called: 'categories', tools: {}, added: [] };
  project.help = 'after';
  project.step = step;
  return project;
}
const toolAt = (project) => routeOf(project)[project.step].tool;

test('a project saved before round 5 opens on the step it was on', () => {
  // [method, kind, saved step, tool that step opened before round 5]
  const cases = [
    // The Codebook step left this route in version 16: the next step.
    ['qca', 'eloKyngas', 4, 'categories'],
    ['qca', 'eloKyngas', 7, 'compare'],
    ['qca', 'mayringInductive', 5, 'codeCards'],
    // Memos left the route in version 8: back to the step before it.
    ['gt', 'constructivist', 5, 'categories'],
    ['gt', 'classic', 7, 'newCodesCurve'],
    ['phen', 'marton', 5, 'outcomeSpace'],
    // Version 18: reading and coding left Åkerlind's route: the next step.
    ['phen', 'akerlind', 7, 'reviewThemes'],
  ];
  for (const [id, kind, step, tool] of cases) {
    const project = projectWith(id, kind, step);
    moveSavedStep(project, BEFORE);
    assert.equal(toolAt(project), tool, `${id}/${kind} step ${step}`);
  }
});

test('Mayring’s revise step, now the loop back, opens the category definition it revised (routes version 11)', () => {
  const project = projectWith('qca', 'mayringInductive', 5);
  moveSavedStep(project, BEFORE);
  const route = routeOf(project).map((s) => s.tool);
  assert.equal(project.step, route.indexOf('codeCards'));
});

test('routes version 11: a project on a step that is gone opens the step with the same screen; later steps keep their place', () => {
  const at = (project, opts) => routeOf(project, opts).map((s) => s.tool);
  // Charmaz's Constant comparison (similar answers, shown while reading)
  const gt = projectWith('gt', 'constructivist', 0);
  gt.help = 'while';
  const old = at(gt, { before11: true });
  gt.step = old.indexOf('similar');
  moveSavedStep(gt, AFTER, 10);
  assert.equal(routeOf(gt)[gt.step].label, 'Initial coding');
  const onRelate = { ...gt, step: old.indexOf('relate') };
  moveSavedStep(onRelate, AFTER, 10);
  assert.equal(routeOf(onRelate)[onRelate.step].tool, 'relate');
  // Graneheim and Lundman's Themes (latent)
  const gl = projectWith('qca', 'graneheim', 0);
  const glOld = routeOf(gl, { before11: true });
  gl.step = glOld.findIndex((s) => s.label === 'Themes (latent)');
  moveSavedStep(gl, AFTER, 10);
  assert.equal(routeOf(gl)[gl.step].label, 'Categories (manifest) and themes (latent)');
  const saved11 = projectWith('qca', 'graneheim', 3);
  moveSavedStep(saved11, AFTER, 11);
  assert.equal(saved11.step, 3, 'work saved with routes version 11 is not moved');
});

test('a step whose tool left the route opens the next step that is still there', () => {
  const project = projectWith('qca', 'eloKyngas', 3); // Grow a theme
  moveSavedStep(project, BEFORE);
  assert.equal(toolAt(project), 'categories', 'Codebook left too, in version 16');
  const marton = projectWith('phen', 'marton', 4); // what separates them
  moveSavedStep(marton, BEFORE);
  assert.equal(toolAt(marton), 'outcomeSpace');
});

test('a project saved after round 5, or with its route changed by the person, is left as it is', () => {
  const later = projectWith('qca', 'eloKyngas', 4);
  moveSavedStep(later, AFTER, ROUTES_VERSION);
  assert.equal(later.step, 4);
  const own = projectWith('qca', 'eloKyngas', 4);
  own.method.tools = { growTheme: true };
  moveSavedStep(own, BEFORE);
  assert.equal(own.step, 4);
  const untouched = projectWith('ta', 'reflexive', 4);
  moveSavedStep(untouched, BEFORE, ROUTES_VERSION);
  assert.equal(untouched.step, 4);
});

test('loading saved work applies the move, and saving it again keeps the new step', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const project = projectWith('gt', 'constructivist', 5);
    saveSession('k', { themes: new ThemeBook(), read: new Set(), current: null, project, about: { fileName: 'f', savedAt: BEFORE } });
    const loaded = loadSession('k');
    // Memos left the route (version 8): an earlier step that is still there.
    const moved = toolAt(loaded.project);
    assert.ok(['focusedCoding', 'categories'].includes(moved), moved);
    saveSession('k', { ...loaded, about: { fileName: 'f', savedAt: AFTER } });
    assert.equal(toolAt(loadSession('k').project), moved);
  } finally {
    delete globalThis.localStorage;
  }
});

test('matchingStep falls back to the last step when nothing after is left', () => {
  assert.equal(matchingStep(['a', 'gone'], ['a', 'report'], 1), 1);
});

test('an Åkerlind project saved with routes version 1 opens on the step it was on', () => {
  // [saved step, tool that step opened in version 1]
  // Routes version 14: the Test step opens the Reviewing columns.
  // Routes version 16: Compare groups left the route, so its step opens the next.
  // Routes version 18: Draft categories and coding left it: Categories of description.
  const cases = [[2, 'familiarisation'], [3, 'reviewThemes'], [4, 'reviewThemes'], [5, 'outcomeSpace'], [6, 'report'], [7, 'reviewThemes'], [8, 'report']];
  for (const [step, tool] of cases) {
    const project = projectWith('phen', 'akerlind', step);
    moveSavedStep(project, AFTER, undefined);
    assert.equal(toolAt(project), tool, `step ${step}`);
  }
});

test('work saved with routes version 2, or in another method, keeps its step', () => {
  const now = projectWith('phen', 'akerlind', 3);
  moveSavedStep(now, AFTER, 2);
  assert.equal(now.step, 3);
  const marton = projectWith('phen', 'marton', 3);
  moveSavedStep(marton, AFTER, 8);
  assert.equal(marton.step, 3, 'work saved with today’s routes keeps its step');
  const older = projectWith('phen', 'marton', 3);
  moveSavedStep(older, AFTER, undefined);
  assert.equal(routeOf(older)[older.step].tool, 'categories', 'Familiarisation came in before it (version 8)');
});

test('saved work records the routes version, so it is moved only once', () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  try {
    const project = projectWith('phen', 'akerlind', 3);
    const json = project.toJSON();
    delete json.routes; // as saved by routes version 1
    store.set('temakart:k', JSON.stringify({ themes: [], read: [], current: null, project: json, about: { fileName: 'f', savedAt: AFTER } }));
    const loaded = loadSession('k');
    assert.equal(toolAt(loaded.project), 'reviewThemes');
    saveSession('k', { ...loaded, about: { fileName: 'f', savedAt: AFTER } });
    assert.equal(JSON.parse(store.get('temakart:k')).project.routes, ROUTES_VERSION);
    assert.equal(toolAt(loadSession('k').project), 'reviewThemes');
  } finally {
    delete globalThis.localStorage;
  }
});

test('routes version 3: grounded theory without a Codebook step opens on the same step', () => {
  // [kind, saved step, tool now] for work saved with routes version 2
  const cases = [
    ['straussian', 3, 'relate'], // was: deidentify readCode codeCards relate
    ['straussian', 2, 'relate'], // the Codebook step itself moves on to the next step
    ['classic', 4, 'relate'], // was: deidentify readCode codeCards categories relate
    ['constructivist', 3, 'focusedCoding'], // Focused coding opened the Codebook, after Codes to categories
    ['constructivist', 2, 'categories'],
  ];
  for (const [kind, step, tool] of cases) {
    const project = projectWith('gt', kind, step);
    moveSavedStep(project, AFTER, 2);
    assert.equal(toolAt(project), tool, `gt/${kind} step ${step}`);
  }
  const before5 = projectWith('gt', 'constructivist', 3); // codeCards before round 5
  moveSavedStep(before5, BEFORE);
  assert.equal(toolAt(before5), 'focusedCoding');
});

test('routes version 4: directed and quantitative content analysis without Word frequencies open on the same step', () => {
  // [method, kind, saved step, tool now] for work saved with routes version 3 (help: after)
  const cases = [
    ['dca', 'hsiehShannon', 6, 'compare'], // was: ... noCodeFits wordCounts compare report
    ['dca', 'hsiehShannon', 7, 'compare'],
    ['dca', 'hsiehShannon', 8, 'report'],
    ['dca', 'mayringDeductive', 6, 'report'], // the Word frequencies step itself moves on
    ['quant', 'krippendorff', 4, 'compare'],
    ['quant', 'krippendorff', 5, 'compare'],
    ['quant', 'krippendorff', 3, 'readCode'],
  ];
  for (const [id, kind, step, tool] of cases) {
    const project = projectWith(id, kind, step);
    moveSavedStep(project, AFTER, 3);
    assert.equal(toolAt(project), tool, `${id}/${kind} step ${step}`);
  }
  const now = projectWith('quant', 'krippendorff', 6);
  moveSavedStep(now, AFTER, ROUTES_VERSION);
  assert.equal(toolAt(now), 'compare');
});

// Design round 53: routes version 13 puts a Hypotheses step before Code all
// answers in quantitative content analysis; work saved before stays on its
// tool.
test('routes version 13: quantitative content analysis gains Hypotheses and saved steps keep their tool', () => {
  // Version 12 route: deidentify codeCards intercoder readCode compare report
  for (const [step, tool] of [[1, 'codeCards'], [2, 'intercoder'], [3, 'readCode'], [4, 'compare'], [5, 'report']]) {
    const project = projectWith('quant', 'krippendorff', step);
    moveSavedStep(project, AFTER, 12);
    assert.equal(toolAt(project), tool, `step ${step}`);
  }
});

test('routes version 5: Glaser’s Selective coding has its own step, after Group codes into categories', () => {
  // was (help after): deidentify readCode categories relate memos newCodesCurve report
  const cases = [[2, 'categories'], [3, 'relate'], [5, 'newCodesCurve'], [1, 'readCode']];
  for (const [step, tool] of cases) {
    const project = projectWith('gt', 'classic', step);
    moveSavedStep(project, AFTER, 4);
    assert.equal(toolAt(project), tool, `step ${step}`);
  }
  // Saved with version 2, the Codebook step sat after Open coding.
  const v2 = projectWith('gt', 'classic', 4); // deidentify readCode codeCards categories relate
  moveSavedStep(v2, AFTER, 2);
  assert.equal(toolAt(v2), 'relate');
});

test('routes version 6: new steps for missing phases keep saved work on its step', () => {
  // [method, kind, saved step, tool now] for work saved with version 5 (help: after)
  const cases = [
    ['ta', 'reflexive', 4, 'defineCategories'], // was: deidentify familiarisation readCode categories defineCategories
    ['ta', 'reflexive', 3, 'categories'],
    ['ta', 'codebook', 2, 'categories'], // was: deidentify familiarisation codeCards readCode; First template opens the categories since version 14
    ['ta', 'codebook', 3, 'readCode'],
    ['fw', 'gale', 3, 'readCode'], // Indexing, not the new Coding step
    ['hyb', 'fereday', 2, 'readCode'], // was: deidentify codeCards readCode
  ];
  for (const [id, kind, step, tool] of cases) {
    const project = projectWith(id, kind, step);
    moveSavedStep(project, AFTER, 5);
    assert.equal(toolAt(project), tool, `${id}/${kind} step ${step}`);
  }
});

test('routes version 20: Mayring’s main categories come before the second coder, and saved steps keep their tool', () => {
  // Version 19 route: deidentify codeCards readCode intercoder categories compare report
  for (const [step, tool] of [[1, 'codeCards'], [2, 'readCode'], [3, 'intercoder'], [4, 'categories'], [5, 'compare'], [6, 'report']]) {
    const project = projectWith('qca', 'mayringInductive', step);
    moveSavedStep(project, AFTER, 19);
    assert.equal(toolAt(project), tool, `step ${step}`);
  }
  const tools = routeOf(projectWith('qca', 'mayringInductive', 0)).map((s) => s.tool);
  assert.ok(tools.indexOf('categories') < tools.indexOf('intercoder'));
});

test('routes version 21: quantitative content analysis tests the final coding, and saved steps keep their tool', () => {
  // Version 20 route: deidentify hypotheses codeCards intercoder readCode compare report
  for (const [step, tool] of [[3, 'intercoder'], [4, 'readCode'], [5, 'compare'], [6, 'report']]) {
    const project = projectWith('quant', 'krippendorff', step);
    moveSavedStep(project, AFTER, 20);
    assert.equal(toolAt(project), tool, `step ${step}`);
  }
  // Emergent: deidentify preliminaryCoding codeCards intercoder hypotheses readCode compare report
  for (const [step, tool] of [[5, 'readCode'], [6, 'compare'], [7, 'report']]) {
    const project = projectWith('quant', 'emergent', step);
    moveSavedStep(project, AFTER, 20);
    assert.equal(toolAt(project), tool, `emergent step ${step}`);
  }
});

test('routes version 22: coding reliability has no Theme suggestions after its test, and saved steps keep their tool', () => {
  // Version 21 route: deidentify familiarisation preliminaryCoding codeCards intercoder readCode growTheme categories compare report
  for (const [step, tool] of [[4, 'intercoder'], [5, 'readCode'], [6, 'categories'], [7, 'categories'], [9, 'report']]) {
    const project = projectWith('ta', 'reliability', step);
    moveSavedStep(project, AFTER, 21);
    assert.equal(toolAt(project), tool, `step ${step}`);
  }
});
