// Design round 3 (6 December 2026, option B): coming back opens a project
// where it was left; the method screen shows the route the method gets;
// "I'll choose the tools myself" makes a route of the ticked tools; setup
// pages keep their main button in view.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { METHODS, OWN } from '../src/core/methods.js';
import { routeOf, builtCount } from '../src/core/route.js';
import { Project } from '../src/core/project.js';
import { routeFor, presetState, ownTools } from '../src/ui/methodScreen.js';

// Like the browser's storage: stored keys are the object's own keys.
globalThis.localStorage = Object.create({
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
  setItem(k, v) { this[k] = String(v); },
  removeItem(k) { delete this[k]; },
});
const { rememberSetup, setupFor, removeSession, saveSession, loadSession, savedWork } = await import('../src/core/session.js');
const { cardHtml, placeOf } = await import('../src/ui/carryOn.js');

const chosen = (state) => {
  const project = new Project();
  project.chooseMethod({ id: state.method, kind: state.kind, called: state.called, help: state.help, tools: state.tools, label: 'x' });
  return project;
};

test('every method screen lists the same steps, numbered alike, as the route it gives (N6)', () => {
  for (const method of [...METHODS, OWN]) {
    for (const kind of method.kinds) {
      const state = presetState(method.id, kind.id);
      const shown = routeFor(state).map(({ label, number }) => [label, number]);
      const real = routeOf(chosen(state)).map(({ label, number }) => [label, number]);
      assert.deepEqual(shown, real, `${method.id}/${kind.id}`);
    }
  }
});

test('qualitative content analysis shows its 6 numbered steps, not 5', () => {
  // Familiarisation is built since round 1; Similar answers while reading
  // left the route in the shape check (6 Dec): they are on the coding screen.
  // The Codebook step left Elo and Kyngäs's route in routes version 16.
  assert.equal(builtCount(routeFor(presetState('qca', 'eloKyngas'))), 6);
});

test('choosing the tools yourself starts with a short route of the ticked tools (N7)', () => {
  const state = presetState(OWN.id, null);
  assert.deepEqual(routeOf(chosen(state)).map((s) => s.tool), ['deidentify', 'readCode', 'codeCards', 'categories', 'negativeCases', 'compare', 'report']);
  const more = { ...state, tools: { ...ownTools(), outliers: true, negativeCases: false } };
  const tools = routeOf(chosen(more)).map((s) => s.tool);
  assert.ok(tools.includes('outliers'));
  assert.ok(!tools.includes('negativeCases'));
});

test('how a file was read is kept with the work and removed with it', () => {
  const setup = { kind: 'columns', sheetName: 'Svar', headerRow: 0, mapping: { text: 'Svar', person: 'IntervjuID', question: '' }, shown: ['Fakultet'] };
  rememberSetup('abc:Svar:IntervjuID', setup);
  assert.deepEqual(setupFor('abc:Svar:IntervjuID'), setup);
  removeSession('abc:Svar:IntervjuID');
  assert.equal(setupFor('abc:Svar:IntervjuID'), null);
});

test('the kept setup is never listed as a project of its own', () => {
  rememberSetup('def:Svar:IntervjuID', { kind: 'table', sheetName: 'Ark1', names: {} });
  assert.equal(savedWork().length, 0);
  removeSession('def:Svar:IntervjuID');
});

test('a card opens the project first and names the step it was left on (N5)', () => {
  const key = 'ghi:Svar:IntervjuID';
  const { themes, read, current } = loadSession(key);
  const project = chosen(presetState('qca', 'eloKyngas'));
  project.step = 2; // Open coding (index 1 is Familiarisation)
  saveSession(key, { themes, read, current, project, about: { fileName: 'mine.xlsx', savedAt: 0 } });
  assert.equal(placeOf(key).step, 'step 3 of 6, Open coding');
  const html = cardHtml(savedWork()[0], false);
  const buttons = [...html.matchAll(/<button class="([^"]*)"[^>]*>([^<]*)</g)].map(([, c, text]) => [c, text]);
  assert.deepEqual(buttons[0], ['btn go', 'Open the project'], 'it opens the overview, which has Carry on (re-entry study)');
  assert.doesNotMatch(html, /codes, .* read/, 'the counts are on the overview, not twice');
  // Design round "Coming back tidy": Remove is plain, at the far right; red only in the confirm.
  assert.match(buttons[1][0], /plainRemove/);
  assert.doesNotMatch(buttons[1][0], /away/);
  assert.match(cardHtml(savedWork()[0], true), /class="btn away" data-remove/);
  removeSession(key);
});

test('setup pages keep their main button in a bar at the bottom of the window (Q8, Q14)', () => {
  const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /\.setupBar\{position:sticky;bottom:0/);
  for (const file of ['columnsScreen', 'tableScreen', 'methodScreen']) {
    const src = fs.readFileSync(new URL(`../src/ui/${file}.js`, import.meta.url), 'utf8');
    assert.match(src, /class="nav[^"]*setupBar"[\s\S]*id="(go|start)"/, file);
  }
});
