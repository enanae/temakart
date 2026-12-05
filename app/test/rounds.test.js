import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf, loopOf } from '../src/core/route.js';
import { METHODS, LOOP, presetFor, profileProblems } from '../src/core/methods.js';
import { changesSince } from '../src/core/rounds.js';

const withMethod = (id, kind) => {
  const project = new Project();
  project.chooseMethod({ id, kind, called: 'categories', help: 'after', label: `${id}, ${kind}` });
  return project;
};

test('every kind has a loop; the table has no problems', () => {
  assert.deepEqual(profileProblems(), []);
  const types = METHODS.flatMap((m) => m.kinds.map((k) => presetFor(m.id, k.id).loop.type));
  assert.ok(types.includes(LOOP.DEFINED) && types.includes(LOOP.FREE) && types.includes(LOOP.NONE));
});

test('a defined loop marks its steps in the route and names them', () => {
  const project = withMethod('phen', 'akerlind');
  const steps = routeOf(project);
  assert.deepEqual(steps.filter((s) => s.inLoop).map((s) => s.label), ['Draft categories', 'Test against every answer']);
  const loop = loopOf(project);
  assert.deepEqual(loop.steps, [3, 4]); // after De-identify; "Whole transcripts first" is not built yet, so it has no number
  assert.equal(loop.round, 1);
  assert.equal(loop.end, 'The categories are stable');
});

test('free methods have no marked steps; reflexive thematic analysis is free', () => {
  const project = withMethod('ta', 'reflexive');
  assert.equal(loopOf(project).type, LOOP.FREE);
  assert.ok(!routeOf(project).some((s) => s.inLoop));
});

test('starting a round saves the codebook and categories and writes the trail', () => {
  const project = withMethod('phen', 'marton');
  project.codes.add('a1', 'nytt blikk');
  project.startRound('Merged two categories');
  assert.equal(project.round, 2);
  assert.deepEqual(project.rounds[0].saved.codes, { a1: ['nytt blikk'] });
  const [entry] = project.history.newestFirst();
  assert.equal(entry.text, 'Started round 2; the codebook and categories were saved as round 1');
  assert.equal(entry.note, 'Merged two categories');
  assert.equal(entry.about, 'method');
});

test('what changed since the last round is counted, never judged', () => {
  const project = withMethod('phen', 'marton');
  project.codes.add('a1', 'nytt blikk');
  project.codes.add('a2', 'samarbeid');
  const cat = project.categories.create('Changing as a person');
  cat.codes.push('nytt blikk');
  project.startRound();
  project.codes.add('a3', 'tid');
  project.codes.add('a2', 'nytt blikk');
  cat.codes.splice(0, 1);
  const c = changesSince(project.rounds[0].saved, project);
  assert.equal(c.codesAdded, 1);
  assert.equal(c.codesMoved, 1);
  assert.equal(c.answersRecoded, 2);
  assert.equal(c.categoriesAdded, 0);
});

test('the person ends the loop, and rounds are kept with the project', () => {
  const project = withMethod('gt', 'constructivist');
  project.startRound();
  project.endLoop('The categories are saturated');
  assert.equal(project.history.newestFirst()[0].text, 'Ended the loop after round 2: The categories are saturated');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(again.round, 2);
  assert.deepEqual(loopOf(again).ended.round, 2);
  assert.match(loopOf(again).note, /Theoretical sampling here means choosing which answers to read next/);
});

test('another method starts its loop at round 1; the same method keeps its rounds', () => {
  const project = withMethod('phen', 'marton');
  project.startRound();
  project.chooseMethod({ id: 'phen', kind: 'marton', called: 'categories', help: 'after', label: 'x' });
  assert.equal(project.round, 2);
  project.chooseMethod({ id: 'gt', kind: 'classic', called: 'categories', help: 'after', label: 'y' });
  assert.equal(project.round, 1);
});
