// Design round 52 (8 Dec 2026), option B: Malterud's systematic text
// condensation is a kind of qualitative content analysis. Her four steps
// are named as she names them; code groups and subgroups are made on the
// board, condensates and analytic texts are written on the writing screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, loopOf } from '../src/core/route.js';
import { presetFor, groupWords, levelName, writingWords, approachOf, LOOP, TOOL_STATE, OWN } from '../src/core/methods.js';
import { methodDraft } from '../src/core/methodDraft.js';

const malterud = () => {
  const preset = presetFor('qca', 'malterud');
  const project = new Project();
  project.chooseMethod({ id: 'qca', kind: 'malterud', called: preset.called, help: preset.help, label: 'Systematic text condensation' });
  return project;
};

test('the route is Malterud’s four steps, condensation on its own view', () => {
  const steps = routeOf(malterud()).filter((s) => s.number);
  assert.deepEqual(steps.map((s) => [s.label, s.tool]), [
    ['De-identify', 'deidentify'],
    ['Total impression', 'familiarisation'],
    ['Meaning units and code groups', 'readCode'],
    ['Code groups and subgroups', 'categories'],
    ['Condensation', 'condensation'],
    ['Synthesising', 'report'],
  ]);
  for (const step of steps) assert.ok(step.purpose, `${step.label} says what it is for`);
  assert.equal(steps[4].sameAs ?? null, null, 'Condensation is not the report screen under another name');
});

test('code groups and subgroups, a condensate and an analytic text, in her words', () => {
  const { method } = malterud();
  assert.equal(presetFor('qca', 'malterud').called, 'code groups');
  assert.equal(presetFor('qca', 'eloKyngas').called, 'categories');
  assert.equal(groupWords(method).one, 'code group');
  assert.equal(levelName(method, 2, 0), 'code group');
  assert.equal(levelName(method, 2, 1), 'subgroup');
  assert.deepEqual(writingWords(method), { analysis: 'Analytic text', condensate: 'Condensate' });
  assert.equal(writingWords({ id: 'qca', kind: 'eloKyngas' }).condensate, null);
});

test('it sits under Conventional qualitative content analysis, with a free loop back to the data', () => {
  assert.equal(approachOf('qca', 'malterud').name, 'Conventional');
  const loop = loopOf(malterud());
  assert.equal(loop.type, LOOP.FREE);
  assert.match(loop.source, /recontextualisation/);
  const { tools } = presetFor('qca', 'malterud');
  assert.equal(tools.condensation.state, TOOL_STATE.ON);
  for (const id of ['codeCards', 'intercoder', 'compare']) assert.notEqual(tools[id].state, TOOL_STATE.ON, id);
});

test('condensation is offered only by its method, not in Your own choice of tools', () => {
  assert.notEqual(presetFor(OWN.id).tools.condensation.state, TOOL_STATE.ON);
});

test('the methods draft names systematic text condensation and its source', () => {
  const text = methodDraft(malterud(), { answers: 4, students: 4, modelId: null, groupNames: [], toolOn: () => false, version: 'x' }).map((s) => s.text).join(' ');
  assert.match(text, /Malterud’s systematic text condensation \(Malterud 2012\)/);
});
