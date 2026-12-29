// Session 1C (30 Dec 2026): where the app cannot know that a step is done, or
// the person stops with answers left, the person's own decision is the state
// of the step. It is kept with its date and reason, "Continue at" passes it,
// the count stays in view, and it is taken back in the same place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { trailText } from '../src/core/reportTables.js';
import { methodDraft, draftText } from '../src/core/methodDraft.js';
import { canSayEnough, stepsEnough } from '../src/ui/enoughForYou.js';
import { isEnough, leftAtStop } from '../src/ui/passedSteps.js';
import { stepsToGoOnWith, workLeft } from '../src/ui/suggestedStep.js';
import { leavingSays } from '../src/ui/leaveStep.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

const TA = { id: 'ta', kind: 'reflexive' };
const REASON = 'The last answers said nothing new';
const halfCoded = (p) => {
  p.deid.columns.markNotIdentifying({ name: 'Faculty' });
  for (const id of ['a0', 'a1', 'a2', 'a3']) { p.openForCoding(id); p.judgedAnswers.add(id); p.codeAnswer(id, 'cooperation'); }
  p.categories.create('Working together');
  p.categories.move('cooperation', p.categories.categories[0].id);
};
const screen = (step, setUp = halfCoded) => codingScreen({ method: TA, answers: madeUp(), step, setUp });
const stepNamed = (ws, label) => ws.routeNav.steps.find((s) => s.label === label);

async function sayEnough($, reason = '') {
  press($('#enoughStep'));
  await settle();
  if (!reason) return;
  $('#enoughReason').value = reason;
  $('#enoughReason').dispatchEvent(new globalThis.window.Event('change', { bubbles: true }));
}

test('coding is stopped with answers left: the count stays, and nothing suggests the step', async () => {
  const { $, ws } = await screen('Coding');
  const step = stepNamed(ws, 'Coding');
  assert.equal($('#enoughStep').getAttribute('aria-pressed'), 'false');
  await sayEnough($, REASON);
  assert.ok(isEnough(ws, step));
  assert.match($('#stepRule').textContent, /of 8 answers/, 'the count stays');
  ws.render();
  assert.equal($('#enoughReason').value, REASON);
  assert.ok($('.route .routeStep[data-label="Coding"] .ownTick'), 'the person’s own tick, in the list of steps');
  assert.equal($('.route .routeStep[data-label="Coding"] .ring.full'), null, 'and not the app’s');
  assert.equal(workLeft(ws, step), '');
  assert.equal(leftAtStop(ws, step), '');
  assert.equal(leavingSays(ws, step), null);
  const at = ws.routeNav.steps.indexOf(step);
  assert.ok(stepsToGoOnWith(ws, at).every((row) => row.at !== at));
  assert.equal(ws.project.history.entries.at(-1).note, REASON);
  assert.match(ws.project.history.entries.at(-1).text, /Decided that the step “Coding” is enough, with \d answers left/);
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(ws.project)));
  assert.equal(saved.enoughSteps.Coding.reason, REASON);
});

test('the decision is taken back in the same place', async () => {
  const { $, ws } = await screen('Coding');
  await sayEnough($);
  assert.equal($('#enoughStep').getAttribute('aria-pressed'), 'true');
  press($('#enoughStep'));
  await settle();
  assert.equal(isEnough(ws, stepNamed(ws, 'Coding')), false);
  assert.notEqual(workLeft(ws, stepNamed(ws, 'Coding')), '');
  assert.equal($('#enoughStep').getAttribute('aria-pressed'), 'false');
});

test('Reviewing themes can be judged before the app has seen any work on it', async () => {
  const { $, ws } = await screen('Reviewing themes');
  await sayEnough($, 'Read all of them twice');
  assert.deepEqual(stepsEnough(ws).map(({ label, reason }) => [label, reason]), [['Reviewing themes', 'Read all of them twice']]);
});

test('visiting a step keeps the decision as it was, and so does work on it', async () => {
  const { $, ws } = await screen('Coding');
  await sayEnough($);
  const at = ws.routeNav.steps.indexOf(stepNamed(ws, 'Coding'));
  ws.routeNav.open(at + 1, ws);
  ws.routeNav.open(at, ws);
  assert.equal(ws.project.enoughSteps.Coding.workedAt, undefined);
  ws.project.noteWorkOn('Coding');
  ws.render();
  assert.ok(isEnough(ws, stepNamed(ws, 'Coding')));
  assert.ok(ws.project.enoughSteps.Coding.workedAt);
});

test('De-identify, the report and a step not begun are not offered the choice', async () => {
  const { $, ws } = await screen('Coding', () => {});
  for (const label of ['De-identify', 'Defining and naming themes', 'Report']) {
    const step = stepNamed(ws, label);
    if (step) assert.equal(canSayEnough(ws, step), false, label);
  }
  assert.ok($('#nextStep'));
});

test('the Overview gives the decision with its reason, and the files say it too', async () => {
  const { $, ws } = await screen('Coding');
  await sayEnough($, REASON);
  ws.showTab('home');
  await settle();
  assert.match($('.homeRouteList .ownReason').parentNode.textContent, /^Enough · The last answers said nothing new · .* · \d answers left$/);
  const enough = stepsEnough(ws);
  const { text, texts } = trailText(ws.project, { title: 'Audit trail', draftFacts: { enough } });
  assert.match(text, /Steps the researcher decided were enough: Coding, \d answers left \(The last answers said nothing new\)\./);
  assert.ok(texts.some((t) => t.text === REASON), 'the check before saving looks for names in the reason');
  const facts = { answers: 8, students: 8, modelId: null, groupNames: [], toolOn: () => false, version: 'x', notDone: [], leftOut: [] };
  const draft = (steps) => draftText(methodDraft(ws.project, { ...facts, enough: steps }));
  assert.match(draft(enough), /The step “coding” was judged to be enough on .*, with \d answers left: The last answers said nothing new\. \[Say what this means for the findings\.\]/);
  assert.match(draft([{ ...enough[0], reason: '', left: '' }]), /\[Say why\.\]/);
});
