// Design round 52 (8 Dec 2026): Tjora's stepwise-deductive induction is a
// kind of grounded theory. Its steps are his (empirical close coding, code
// grouping, concept development), its groups are code groups, and his
// deductive tests between stages are the kind's loop (option A).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, loopOf } from '../src/core/route.js';
import { codingWords, presetFor, groupWords, levelName, propertiesLabel, inMethodWords, LOOP, TOOL_STATE } from '../src/core/methods.js';
import { methodDraft } from '../src/core/methodDraft.js';

const tjora = () => {
  const preset = presetFor('gt', 'tjora');
  const project = new Project();
  project.chooseMethod({ id: 'gt', kind: 'tjora', called: preset.called, help: preset.help, label: 'Stepwise-deductive induction' });
  return project;
};

test('the route is Tjora’s steps, each opening the screen for that job', () => {
  const steps = routeOf(tjora()).filter((s) => s.number);
  assert.deepEqual(steps.map((s) => [s.label, s.tool]), [
    ['De-identify', 'deidentify'],
    ['Empirical close coding', 'readCode'],
    ['Code grouping', 'categories'],
    ['Concept development', 'defineCategories'],
    ['Report', 'report'],
  ]);
  for (const step of steps) assert.ok(step.purpose, `${step.label} says what it is for`);
  assert.match(steps[1].purpose, /own words \(in vivo codes\)/);
  assert.match(steps[2].purpose, /codes that belong together in a code group/);
  assert.match(steps[3].purpose, /concept/);
});

test('his groups are code groups, in his words, on every shared screen', () => {
  const { method } = tjora();
  assert.equal(presetFor('gt', 'tjora').called, 'code groups');
  assert.equal(presetFor('gt', 'constructivist').called, 'categories', 'other kinds keep the method’s word');
  assert.deepEqual(groupWords(method), { many: 'code groups', one: 'code group', Many: 'Code groups', One: 'Code group' });
  assert.equal(inMethodWords('Put codes in a category', method), 'Put codes in a code group');
  assert.equal(levelName(method, 2, 1), 'subgroup');
  assert.equal(propertiesLabel(method), null, 'properties and dimensions are Strauss and Charmaz, not Tjora');
});

test('the deductive tests are the loop over the three stages, and nothing Tjora does not name is on', () => {
  const loop = loopOf(tjora());
  assert.equal(loop.type, LOOP.DEFINED);
  assert.deepEqual(loop.steps, [2, 3, 4]);
  assert.match(loop.rule, /codes against the answers, code groups against the codes, concepts against the code groups/);
  const { tools } = presetFor('gt', 'tjora');
  for (const id of ['newCodesCurve', 'relate', 'focusedCoding', 'selectiveCoding']) assert.notEqual(tools[id].state, TOOL_STATE.ON, id);
});

test('the methods draft names stepwise-deductive induction and its source', () => {
  const text = methodDraft(tjora(), { answers: 4, students: 4, modelId: null, groupNames: [], toolOn: () => false, version: 'x' }).map((s) => s.text).join(' ');
  assert.match(text, /follows stepwise-deductive induction \(Tjora 2021\)/);
});

test('the coding step asks for codes close to the student’s words, not in your own', () => {
  assert.match(codingWords({ id: 'gt', kind: 'tjora' }).hint, /student’s own words/);
  assert.match(codingWords({ id: 'gt', kind: 'classic' }).hint, /your own words/);
  assert.match(codingWords({ id: 'gt', kind: 'constructivist' }).hint, /gerunds/, 'expert review GT14: Charmaz codes actions');
});
