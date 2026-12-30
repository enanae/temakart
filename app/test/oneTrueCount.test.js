// Whole-app walk, 29 Dec 2026: the signs of how far a step is said more than
// the app knew. Each says one true thing, and the same everywhere.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp } from './lib/screen.js';
import { markRelevance, wholeUnit, UNIT_ROLES, REASONS } from '../src/core/meaningUnits.js';
import { codingProgress } from '../src/core/readForCoding.js';
import { isOptional } from '../src/ui/passedSteps.js';
import { suggestedStep } from '../src/ui/suggestedStep.js';
import { factsBesideHeader } from '../src/ui/frameRail.js';
import { stepProgress, isFull } from '../src/ui/stepProgress.js';

const REFLEXIVE = { id: 'ta', kind: 'reflexive' };
const MAYRING = { id: 'dca', kind: 'mayringDeductive' };
const stepOf = (ws, tool) => ws.routeNav.steps.findIndex((step) => step.tool === tool);
function openAll(ws, codeOf) {
  for (const [k, { id }] of ws.answers.entries()) {
    ws.project.openForCoding(id);
    ws.project.judgedAnswers.add(id);
    const code = codeOf(k);
    if (code) ws.project.codeAnswer(id, code);
  }
}

test('the parts of a coding count add up to the answers opened', async () => {
  const { ws, $ } = await codingScreen({ method: REFLEXIVE, answers: madeUp(), step: 'Coding' });
  openAll(ws, (k) => (k < 3 ? 'learning' : null));
  markRelevance(ws.project.judgements, wholeUnit(ws.answers[4].id), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER);
  const { done, coded, notRelevant, uncoded } = codingProgress(ws.project, ws.answers);
  assert.deepEqual([coded, notRelevant, uncoded], [3, 1, 4]);
  assert.equal(coded + notRelevant + uncoded, done);
  ws.render();
  assert.match($('#stepRule').textContent, /^8 of 8 answers opened for coding✓?, 3 coded, 1 not relevant · An answer may get no code$/, 'the others are not said to be left');
});

test('Continue goes past a step whose count is full, to the next one that is not', async () => {
  const { ws } = await codingScreen({ method: REFLEXIVE, answers: madeUp(), step: 'Coding' });
  const coding = stepOf(ws, 'readCode');
  assert.equal(suggestedStep(ws, coding).at, coding, 'coding is not finished');
  openAll(ws, () => 'learning');
  assert.equal(suggestedStep(ws, coding).at, stepOf(ws, 'categories'));
});

test('Continue stays at a coding step that has no total, however much of it is done', async () => {
  const { ws } = await codingScreen({ method: { id: 'ta', kind: 'reliability' }, answers: madeUp(), step: 'Preliminary coding' });
  const coding = stepOf(ws, 'preliminaryCoding');
  const { id } = ws.answers[0];
  ws.project.openForCoding(id);
  ws.project.codeAnswer(id, 'learning');
  ws.project.workedSteps.add('Preliminary coding');
  assert.equal(suggestedStep(ws, coding).at, coding);
});

test('the first code adds no line to the list of steps, so the steps under it stay where they are', async () => {
  const { ws } = await codingScreen({ method: { id: 'ta', kind: 'reliability' }, answers: madeUp(), step: 'Preliminary coding' });
  const step = ws.routeNav.steps[stepOf(ws, 'preliminaryCoding')];
  const facts = () => factsBesideHeader(ws, step).split(', ').length;
  const [first, second] = ws.answers;
  ws.project.openForCoding(first.id);
  ws.project.openForCoding(second.id);
  const before = facts();
  ws.project.codeAnswer(first.id, 'learning');
  assert.equal(facts(), before);
});

test('Next stays plain where nobody can count the work', async () => {
  const { ws, $ } = await codingScreen({ method: REFLEXIVE, answers: madeUp(), step: 'Coding' });
  openAll(ws, () => 'learning');
  ws.project.categories.create('Working together', ['learning']);
  ws.routeNav.open(stepOf(ws, 'reviewThemes'), ws);
  ws.project.workedSteps.add('Reviewing themes');
  ws.render();
  assert.ok('notReady' in $('#nextStep').dataset, 'one answer marked says nothing about the rest');
});

test('the queue of answers no code fits is finished when nothing waits in it', async () => {
  const { ws } = await codingScreen({ method: MAYRING, answers: madeUp(), step: 'Trial coding, then final coding' });
  const step = ws.routeNav.steps[stepOf(ws, 'noCodeFits')];
  openAll(ws, () => null);
  assert.equal(isFull(stepProgress(ws, step)), false);
  for (const { id, text } of ws.answers) ws.project.codeSegment(id, 0, text.length, 'learning');
  assert.equal(isFull(stepProgress(ws, step)), true);
});

test('a step temakart adds is optional, except the one that protects people', () => {
  assert.equal(isOptional({ tool: 'negativeCases', added: 'to look for answers' }), true);
  assert.equal(isOptional({ tool: 'deidentify', added: 'to replace names' }), false);
  assert.equal(isOptional({ tool: 'negativeCases', added: null }), false, 'the method has it itself');
});
