// Design round 29: the list of steps ticks the steps you have opened,
// so the project keeps their names when it is saved and reopened.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';

test('the steps you have opened survive saving and reopening', () => {
  const project = new Project();
  project.visitedSteps.add('Familiarisation');
  project.visitedSteps.add('Open coding');
  const reopened = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual([...reopened.visitedSteps], ['Familiarisation', 'Open coding']);
});

test('an old project without the list opens with no ticks', () => {
  assert.equal(Project.fromJSON({}).visitedSteps.size, 0);
});
