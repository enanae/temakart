// Round 77 (Lane D with Lane A, 9 Dec): the step head's one forward move.
// Where the method revises what its first sample was coded with, the round
// takes the slot and is the only door to that step; elsewhere the bracket's
// foot holds the move on (round 78) and Next step says where it goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { presetState, routeFor } from '../src/ui/methodScreen.js';
import { roundDoor, factsBesideHeader } from '../src/ui/frameRail.js';
import { setForward } from '../src/ui/routeBar.js';
import { stepStatus } from '../src/ui/stepStatus.js';
import { Project } from '../src/core/project.js';

globalThis.matchMedia ??= () => ({ matches: true });

const atRoundEnd = (method, kind) => {
  const steps = routeFor(presetState(method, kind));
  const current = steps.findIndex((s) => s.tool === 'readCode');
  return { routeNav: { steps, current }, project: { activeSample: { students: [1, 2], of: 20 }, round: 1 }, codeRemaining() {} };
};
const labelAt = (ws, i) => ws.routeNav.steps[i]?.label;

test('Mayring inductive: the round goes back to the loop’s first step', () => {
  const ws = atRoundEnd('qca', 'mayringInductive');
  assert.match(labelAt(ws, roundDoor(ws)), /^Category definition/);
});

test('Hsieh and Shannon, directed: the round goes back to the codebook from theory', () => {
  const ws = atRoundEnd('dca', 'hsiehShannon');
  assert.equal(labelAt(ws, roundDoor(ws)), 'Codebook from theory');
});

test('Elo and Kyngäs: no round in the slot; the bracket’s foot holds the move on', () => {
  assert.equal(roundDoor(atRoundEnd('qca', 'eloKyngas')), -1);
});

test('no round once the first sample is done', () => {
  const ws = atRoundEnd('qca', 'mayringInductive');
  ws.project.activeSample = null;
  assert.equal(roundDoor(ws), -1);
});

const newButton = () => {
  const { document } = parseHTML('<button></button>');
  globalThis.document ??= document;
  return document.querySelector('button');
};

test('the forward move reads its label; the arrow after it is not read out', () => {
  const button = newButton();
  setForward(button, 'Round 2: Codebook from theory', { description: 'Your codes are kept' });
  assert.equal(button.innerHTML, 'Round 2: Codebook from theory<span aria-hidden="true"> →</span>');
  assert.equal(button.getAttribute('aria-description'), 'Your codes are kept');
  setForward(button, 'Next step: Report');
  assert.equal(button.hasAttribute('aria-description'), false);
  assert.equal(button.dataset.label, 'Next step: Report');
  setForward(button, 'Draft and exports', { arrow: false });
  assert.equal(button.textContent, 'Draft and exports');
});

test('a redraw during a tap keeps what the tap landed on', () => {
  const button = newButton();
  setForward(button, 'Next step: Coding');
  const landedOn = [...button.childNodes];
  setForward(button, 'Next step: Coding');
  setForward(button, 'Next step: Report');
  assert.deepEqual([...button.childNodes].map((node, i) => node === landedOn[i]), [true, true]);
});

test('the list of steps does not repeat the count under the step’s title', () => {
  const steps = routeFor(presetState('hyb', 'fereday'));
  const step = steps.find((s) => s.tool === 'familiarisation' || /Summarising/.test(s.label));
  const answers = [{ id: 'a', personId: 'p', question: 'q', text: 'x' }, { id: 'b', personId: 'r', question: 'q', text: 'y' }];
  const project = new Project({});
  project.method = presetState('hyb', 'fereday');
  const ws = { project, answers, wordsLeft: 0, routeNav: { steps, current: steps.indexOf(step) }, sampleAnswers: () => answers };
  assert.match(stepStatus(ws, step), /^\d+ of \d+ /);
  assert.doesNotMatch(factsBesideHeader(ws, step), /\d+ of \d+/);
});
