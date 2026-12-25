// Mayring's deductive analysis: the research question above the coding
// guideline (2014, step D1), the guideline revised as one table after the
// trial coding (D5), and the question whether the changes make earlier
// codings wrong (D6.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { guidelineRevisionDue, codeAgainFromTheBeginning, keepEarlierCodings } from '../src/core/revision.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { stepProgress, isFull } from '../src/ui/stepProgress.js';
import { whatIsLeft } from '../src/ui/whatIsLeft.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

const DEDUCTIVE = { id: 'dca', kind: 'mayringDeductive' };
const IDS = Array.from({ length: 200 }, (_, i) => String(i));
const facts = { answers: 200, students: 200, groupNames: [], toolOn: () => false };
const draftOf = (project) => methodDraft(project, facts).map(({ text }) => text).join(' ');

async function trialCoded(kind = DEDUCTIVE) {
  const project = new Project();
  project.chooseMethod({ ...kind, called: 'main categories', help: 'after', label: 'Mayring' });
  project.ensureFirstSample(IDS);
  project.defineCode('time');
  project.writeCard('time', 'definition', 'Hours spent');
  project.codeAnswer('a1', 'time');
  await settle(); // the change comes after the coding
  project.writeCard('time', 'definition', 'Hours spent on the group');
  return project;
}

test('the revision is due once every answer of the first sample is opened, in this method only', async () => {
  const project = await trialCoded();
  assert.equal(guidelineRevisionDue(project, [{ id: 'a1' }, { id: 'a2' }]), false);
  assert.equal(guidelineRevisionDue(project, [{ id: 'a1' }]), true);
  project.codeRemainingAnswers();
  assert.equal(guidelineRevisionDue(project, [{ id: 'a1' }]), false);
  assert.equal(guidelineRevisionDue(await trialCoded({ id: 'dca', kind: 'hsiehShannon' }), [{ id: 'a1' }]), false);
});

test('going on without an answer lists only the answers of changed categories', async () => {
  const project = await trialCoded();
  project.codeRemainingAnswers();
  assert.deepEqual(project.openChanges().map(({ label, ids }) => [label, ids]), [['time', ['a1']]]);
});

test('changes that make earlier codings wrong list every opened answer once', async () => {
  const project = await trialCoded();
  const change = codeAgainFromTheBeginning(project, ['a1', 'a2']);
  assert.deepEqual(project.openChanges().map(({ id, ids }) => [id, ids]), [[change.id, ['a1', 'a2']]]);
  assert.equal(project.activeSample, null);
  assert.match(draftOf(project), /the 2 answers opened for coding by then were listed to go through again from the beginning \(Mayring 2014\); 2 of them have not been gone through\./);
});

test('changes that do not leave the earlier codings as they are', async () => {
  const project = await trialCoded();
  keepEarlierCodings(project);
  assert.deepEqual(project.openChanges(), []);
  assert.equal(project.activeSample, null);
  assert.match(draftOf(project), /did not make earlier codings wrong, so these were kept/);
});

test('the research question is kept, noted in the audit trail and stated in the methods draft', async () => {
  const project = await trialCoded();
  project.setSelection('question', 'How do students use their time?');
  const again = new Project(JSON.parse(JSON.stringify(project)));
  assert.equal(again.selection.question, 'How do students use their time?');
  assert.ok(again.history.entries.some(({ text }) => text === 'Wrote the research question: How do students use their time?'));
  assert.match(draftOf(again), /The research question was: How do students use their time\? /);
});

const answers = madeUp();
const revising = () => codingScreen({
  method: DEDUCTIVE, answers, step: 'Coding guideline',
  setUp: (project) => {
    project.ensureFirstSample(IDS);
    project.firstSample.students = answers.map((a, i) => String(a.person ?? i + 1));
    for (const code of ['time', 'trust']) { project.defineCode(code); project.writeCard(code, 'definition', `What the group says of its ${code}`); }
    answers.forEach((_, i) => project.codeAnswer(`a${i}`, 'time'));
  },
});

test('the guideline is revised in one table, and the step is not finished before the question is answered', async () => {
  const { $, $$, ws, project } = await revising();
  const step = ws.routeNav.step;
  assert.equal(isFull(stepProgress(ws, step)), false);
  assert.equal(whatIsLeft(ws, step), 'To revise now');
  assert.equal($$('.guidelineTable tbody tr').length, 2);
  const rule = $('[data-code="time"][data-guideline="rule"]');
  rule.value = 'Not for travel';
  rule.oninput();
  rule.onchange();
  assert.equal(project.codeCards.of('time').rule, 'Not for travel');
  assert.match($('.changedSince').textContent, new RegExp(`Changed · ${answers.length} answers coded before the change`));
  press($('[data-entry="trust"]'));
  await settle();
  assert.equal($('.guidelineTable'), null);
  press($('#backToTable'));
  await settle();
  assert.ok($('.guidelineTable'));
  press($('#codeAgain'));
  await settle();
  assert.equal(ws.routeNav.step.tool, 'readCode');
  assert.equal(project.round, 2);
  assert.equal(whatIsLeft(ws, step), '');
});

test('keeping the earlier codings goes on with the remaining answers', async () => {
  const { $, ws, project } = await revising();
  press($('#keepCodings'));
  await settle();
  assert.equal(ws.routeNav.step.tool, 'readCode');
  assert.equal(project.activeSample, null);
  assert.deepEqual(project.openChanges(), []);
});
