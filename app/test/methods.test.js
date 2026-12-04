import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHODS, TOOLS, TOOL_STATE, HELPS, presetFor, profileProblems, methodById } from '../src/core/methods.js';

test('the method table has no problems', () => {
  assert.deepEqual(profileProblems(), []);
});

test('the list holds ten methods, each with at least one kind', () => {
  assert.equal(METHODS.length, 10);
  for (const method of METHODS) assert.ok(method.kinds.length > 0, method.id);
});

test('every preset gives every tool a state', () => {
  for (const method of METHODS) {
    for (const kind of method.kinds) {
      const preset = presetFor(method.id, kind.id);
      assert.equal(Object.keys(preset.tools).length, TOOLS.length);
    }
  }
});

test('reflexive thematic analysis switches grouping off and says why', () => {
  const preset = presetFor('ta', 'reflexive');
  assert.equal(preset.tools.growTheme.state, TOOL_STATE.OFF);
  assert.match(preset.tools.growTheme.reason, /Braun and Clarke/);
  assert.equal(preset.tools.readCode.state, TOOL_STATE.ON);
});

test('a kind can change how the computer helps', () => {
  assert.equal(presetFor('ta', 'codebook').help, HELPS.WHILE);
  assert.equal(presetFor('ta', 'reflexive').help, methodById('ta').help);
});

test('an unknown kind falls back to the first kind', () => {
  assert.equal(presetFor('gt', 'nope').kind, methodById('gt').kinds[0].id);
});

test('an unknown method is refused in plain words', () => {
  assert.throws(() => presetFor('nope'), /There is no method “nope”/);
});

test('choosing a method sets the help and writes both in the audit trail', async () => {
  const { Project } = await import('../src/core/project.js');
  const project = new Project();
  project.chooseMethod({ id: 'ta', kind: 'reflexive', called: 'themes', help: 'after', label: 'Thematic analysis, Reflexive (Braun and Clarke)' }, 'I expect cooperation');
  assert.equal(project.help, 'after');
  assert.deepEqual(project.method, { id: 'ta', kind: 'reflexive', called: 'themes', tools: {}, added: [] });
  const lines = project.history.newestFirst().map((e) => e.text).reverse();
  assert.deepEqual(lines, ['Chose the method: Thematic analysis, Reflexive (Braun and Clarke); groups of codes are called themes', 'Chose when the computer helps: After I have coded', 'Wrote down my preconceptions']);
});

test('the method survives saving and loading', async () => {
  const { Project } = await import('../src/core/project.js');
  const project = new Project();
  project.chooseMethod({ id: 'gt', kind: 'classic', called: 'categories', help: 'while', label: 'Grounded theory, Classic (Glaser)' });
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(again.method, project.method);
  assert.equal(again.offerMethod, false);
});

test('a project from before methods keeps its help and is offered a method once', async () => {
  const { Project } = await import('../src/core/project.js');
  const old = Project.fromJSON({ help: 'while', history: [] });
  assert.equal(old.help, 'while');
  assert.equal(old.offerMethod, true);
  old.notNowMethod();
  assert.equal(Project.fromJSON(old.toJSON()).offerMethod, false);
});

test('changing the method later says so, and leaves the same preconceptions alone', async () => {
  const { Project } = await import('../src/core/project.js');
  const project = new Project();
  project.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis, Elo and Kyngäs' }, 'cooperation');
  project.chooseMethod({ id: 'phen', kind: 'marton', called: 'categories of description', help: 'after', label: 'Phenomenography, Marton' }, 'cooperation');
  const lines = project.history.newestFirst().map((e) => e.text);
  assert.deepEqual(lines.slice(0, 2), ['Switched when the computer helps to: After I have coded', 'Changed the method: Phenomenography, Marton; groups of codes are called categories of description']);
  assert.equal(lines.filter((l) => l === 'Wrote down my preconceptions').length, 1);
});
