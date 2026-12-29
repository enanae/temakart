// Backlog 29.1, 29.3 and 29.8 (29 Dec 2026): a step not done yet, a step the
// method's source lets you leave out, and a step left out on purpose are three
// things, and the list, the warning, the report and the files say which.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { trailText } from '../src/core/reportTables.js';
import { methodDraft, draftText } from '../src/core/methodDraft.js';
import { endRule } from '../src/core/enough.js';
import { stepsSwitchedOff } from '../src/core/stepNeed.js';
import { stepsNotStarted, stepsLeftOut } from '../src/ui/reportState.js';
import { passedWithNothingDone, isLeftOut } from '../src/ui/passedSteps.js';
import { suggestedStep } from '../src/ui/suggestedStep.js';
import { leavingSays } from '../src/ui/leaveStep.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

const MAYRING = { id: 'qca', kind: 'mayringInductive' };
const labelsOf = (ws, indexes) => indexes.map((i) => ws.routeNav.steps[i].label);
const mayring = (step, setUp) => codingScreen({ method: MAYRING, answers: madeUp(), step, setUp });
const stepNamed = (ws, label) => ws.routeNav.steps.find((s) => s.label === label);

test('main categories are optional in Mayring’s inductive steps only', () => {
  const optional = (id, kind) => routeOf(new Project({ method: { id, kind, tools: {}, added: [] }, help: 'after' })).filter((s) => s.optional).map((s) => s.label);
  assert.deepEqual(optional('qca', 'mayringInductive'), ['Main categories']);
  assert.deepEqual(optional('dca', 'mayringDeductive'), []);
  assert.deepEqual(optional('ta', 'reflexive'), []);
});

test('an optional step passed with nothing done asks nothing and is no gap', async () => {
  const { ws } = await mayring('Counts and quotes per category');
  assert.equal(leavingSays(ws, stepNamed(ws, 'Main categories')), null);
  assert.ok(!stepsNotStarted(ws).includes('Main categories'));
  assert.ok(!labelsOf(ws, passedWithNothingDone(ws)).includes('Main categories'));
  assert.ok(stepsNotStarted(ws).includes('Coding consistency'));
});

test('a step is left out from the warning, with a reason, and included again', async () => {
  const { $, ws } = await mayring('Coding consistency');
  const at = ws.routeNav.current;
  press($('#nextStep'));
  await settle();
  assert.match($('#nextWarn').textContent, /Mayring 2014 asks for this check/);
  press($('#nextWarnLeaveOut'));
  $('#leaveOutReason').value = 'I work alone';
  press($('#leaveOutYes'));
  await settle();
  assert.equal(ws.routeNav.current, at + 1, 'and the person goes on');
  const step = ws.routeNav.steps[at];
  assert.ok(isLeftOut(ws, step));
  assert.deepEqual(stepsLeftOut(ws), [{ label: 'Coding consistency', reason: 'I work alone' }]);
  assert.ok(!stepsNotStarted(ws).includes('Coding consistency'));
  assert.equal(ws.project.history.entries.at(-1).note, 'I work alone');
  assert.equal(leavingSays(ws, step), null, 'a decision is not asked about again');
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(ws.project)));
  assert.equal(saved.leftOutSteps['Coding consistency'].reason, 'I work alone');

  ws.routeNav.open(at, ws);
  assert.match($('#stepLeftOut').textContent, /You left this step out: I work alone/);
  press($('#includeStep'));
  await settle();
  assert.equal($('#stepLeftOut'), null);
  assert.deepEqual(stepsLeftOut(ws), []);
});

test('work on a step that was left out includes it again', async () => {
  const { ws } = await mayring('Coding consistency', (p) => p.leaveOutStep('Coding consistency'));
  const step = stepNamed(ws, 'Coding consistency');
  assert.ok(isLeftOut(ws, step));
  ws.project.workedSteps.add('Coding consistency');
  assert.equal(isLeftOut(ws, step), false);
});

test('the only coding step and De-identify cannot be left out', async () => {
  const { ws } = await mayring('Inductive category formation', (p) => { p.selection.criterion = 'What helps cooperation'; });
  const said = leavingSays(ws, stepNamed(ws, 'Inductive category formation'));
  assert.ok(said.words);
  assert.equal(said.leaveOut, undefined);
  assert.equal(leavingSays(ws, stepNamed(ws, 'De-identify'))?.leaveOut, undefined);
});

test('the audit trail file and the methods section draft say what is not done and what is left out', () => {
  const project = new Project({ method: { ...MAYRING, tools: {}, added: [] }, help: 'after' });
  const draftFacts = { notDone: ['Main categories'], leftOut: [{ label: 'Coding consistency', reason: 'I work alone.' }] };
  const { text, texts } = trailText(project, { title: 'Audit trail', draftFacts });
  assert.match(text, /Steps not started: Main categories\./);
  assert.match(text, /Steps left out: Coding consistency \(I work alone\.\)\./);
  assert.ok(texts.some((t) => t.text === 'I work alone.'), 'the check before saving looks for names in the reason');
  const facts = { answers: 1, students: 1, modelId: null, groupNames: [], toolOn: () => false, version: 'x' };
  const draft = (leftOut) => draftText(methodDraft(project, { ...facts, notDone: [], leftOut }));
  assert.match(draft(draftFacts.leftOut), /The step “coding consistency” was left out: I work alone\. \[Say what this means for the findings\.\]/);
  assert.match(draft([{ label: 'Coding consistency', reason: '' }]), /was left out\. \[Say why, and what this means for the findings\.\]/);
});

test('a step of the method removed in the Method panel counts as left out; an added or optional one does not', () => {
  const method = { ...MAYRING, tools: { intercoder: false, categories: false, compare: false }, added: [] };
  assert.deepEqual(stepsSwitchedOff({ method }), ['Coding consistency']);
});

test('Continue returns to the earliest step with work left, before the steps after it', async () => {
  const halfCoded = (p) => {
    p.selection.criterion = 'What helps cooperation';
    for (const { id } of madeUp().slice(0, 4)) { p.openForCoding(id); p.judgedAnswers.add(id); p.codeAnswer(id, 'cooperation'); }
    p.categories.create('Working together');
    p.categories.move('cooperation', p.categories.categories[0].id);
  };
  const { ws } = await mayring('Counts and quotes per category', halfCoded);
  ws.project.deid.columns.markNotIdentifying({ name: 'Faculty' });
  const at = (label) => ws.routeNav.steps.indexOf(stepNamed(ws, label));
  const { at: suggested, why } = suggestedStep(ws, at('Main categories'));
  assert.deepEqual([ws.routeNav.steps[suggested].label, why], ['Category definition and level of abstraction', 'not revised yet']);
});

test('a step with no count says what finishes it, by name only where a source was read', () => {
  assert.match(endRule('intercoder', MAYRING), /^Mayring 2014: /);
  assert.equal(endRule('intercoder', { id: 'ta', kind: 'reliability' }), 'done when two codings are compared');
  assert.equal(endRule('relate', { id: 'gt', kind: 'constructivist' }), '');
});
