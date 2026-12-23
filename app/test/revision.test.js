// Plan 6, week 4: Mayring's revision after a first part of the answers. The
// question before the next step opens it, the wording from before is kept,
// and the answers opened so far are listed to go through again.
import { stepProgress, isStarted, isFull } from '../src/ui/stepProgress.js';
import { whatIsLeft } from '../src/ui/whatIsLeft.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { CHANGE, changeName } from '../src/core/changes.js';
import { goThroughAgain, leaveUnchanged, revisionOpen, revisionState } from '../src/core/revision.js';
import { unmetOnLeaving } from '../src/core/methodChecks.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

const MAYRING = { id: 'qca', kind: 'mayringInductive' };

const coded = () => {
  const project = new Project();
  project.chooseMethod({ ...MAYRING, called: 'categories', help: 'after', label: 'Mayring' });
  project.setSelection('criterion', 'statements about time');
  project.codeAnswer('a1', 'time');
  return project;
};

test('with no first sample the revision is due once answers are coded, and stays kept when saved', () => {
  const project = coded();
  assert.equal(revisionState(project), 'due');
  project.setSelection('criterion', 'what took time');
  project.setSelection('criterion', 'what took their time');
  assert.equal(project.selectionBefore.criterion, 'statements about time', 'the wording the answers were coded with');
  assert.equal(revisionState(project), 'revised');
  assert.ok(revisionOpen(project), 'the answers are not gone through again yet');
  const again = new Project(JSON.parse(JSON.stringify(project)));
  assert.equal(again.selectionBefore.criterion, 'statements about time');
});

test('going through the answers again lists all the opened ones, coded or not', () => {
  const project = coded();
  const change = goThroughAgain(project, ['a1', 'a2']);
  assert.equal(change.what, CHANGE.TRIAL);
  assert.deepEqual(change.ids, ['a1', 'a2']);
  assert.equal(changeName(change), 'Revision');
  assert.equal(revisionOpen(project), false);
  assert.equal(unmetOnLeaving(project, 'readCode'), null);
});

test('a second revision takes the place of a list that is not finished', async () => {
  const project = coded();
  goThroughAgain(project, ['a1', 'a2']);
  await settle();
  goThroughAgain(project, ['a1', 'a2', 'a3']);
  assert.deepEqual(project.openChanges().map(({ ids }) => ids.length), [3]);
});

test('finding nothing to change settles the revision too', () => {
  const project = coded();
  leaveUnchanged(project);
  assert.equal(revisionState(project), 'revised');
  assert.equal(revisionOpen(project), false);
});

test('“Revise now” before the next step opens the criterion, with the categories under it', async () => {
  const answers = madeUp();
  const { $, ws } = await codingScreen({ method: MAYRING, answers, step: 'Inductive category formation', setUp: (project) => { project.setSelection('criterion', 'statements about time'); answers.forEach((_, i) => project.codeAnswer(`a${i}`, 'time')); } });
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn').textContent, /not revised yet/);
  press($('#nextWarnFix'));
  await settle();
  assert.equal(ws.routeNav.step.tool, 'codeCards');
  assert.equal(globalThis.document.activeElement.id, 'selCriterion');
  assert.match($('.selectionRule').textContent, /Version used so far\s*statements about time/);
  assert.ok($('.book'), 'the categories stand on the same step');
  press($('#goAgain'));
  await settle();
  assert.equal(ws.routeNav.step.tool, 'readCode');
  assert.match($('#changeAsk').textContent, /Coded before the revision/);
});

test('a step whose answers are gone through again is begun, not “Not started”', () => {
  const ws = {
    project: { codingPattern: 'change:c1', workedSteps: new Set(), readAnswers: new Set() },
    patternScope: () => ({ change: { all: 8, ids: [1, 2, 3, 4, 5, 6, 7, 8] } }),
  };
  const progress = stepProgress(ws, { tool: 'readCode', label: 'Inductive category formation' });
  assert.equal(progress.share, 0);
  assert.equal(isStarted(progress), true);
  assert.equal(isFull(progress), false);
});

test('the coding step says how many answers are left to go through again, wherever the person stands', async () => {
  const answers = madeUp();
  const { ws } = await codingScreen({ method: MAYRING, answers, step: 'Main categories', setUp: (project) => { answers.forEach((_, i) => project.codeAnswer(`a${i}`, 'time')); goThroughAgain(project, ['a0', 'a1', 'a2']); } });
  const step = ws.routeNav.steps.find(({ tool }) => tool === 'readCode');
  assert.equal(whatIsLeft(ws, step), '3 answers to go through again');
});
