// Plan 9, part 2: a step counts the answers it asks the person to read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { answersOfCodingStep, isLaterCoding } from '../src/core/codingPasses.js';
import { SAMPLE } from '../src/core/theoreticalSampling.js';
import { stepProgress, stepCount, openCodingRule, isFull, isStarted } from '../src/ui/stepProgress.js';
import { stepStatus } from '../src/ui/stepStatus.js';
import { whatIsLeft } from '../src/ui/whatIsLeft.js';

const answers = Array.from({ length: 10 }, (_, k) => ({ id: `a${k + 1}`, personId: `p${k + 1}`, question: '1', text: 'We worked together.' }));
const idsTo = (n) => answers.slice(0, n).map((a) => a.id);

function open(id, kind) {
  const project = new Project({ method: { id, kind, called: 'categories', tools: {}, added: [] }, help: 'after', firstSample: null });
  const steps = routeOf(project);
  const ws = { project, answers, keepsCodebook: () => true, routeNav: { steps, current: 0 }, patternScope: () => null };
  const step = (label) => steps.find((s) => s.label === label);
  const at = (label) => { ws.routeNav.current = steps.indexOf(step(label)); };
  project.onLaterCoding = () => isLaterCoding(steps, ws.routeNav.current);
  return { ws, project, step, at };
}
const codeOn = (project, ids, code = 'cooperation') => { for (const id of ids) { project.openForCoding(id); project.judgedAnswers.add(id); project.codeAnswer(id, code); } };

test('Pattern refinement counts the answers in the named patterns, not the whole file', () => {
  const { ws, project, step } = open('gt', 'computational');
  const refinement = step('Pattern refinement');
  codeOn(project, ['a1', 'a9']);
  assert.equal(whatIsLeft(ws, refinement), '8 answers left', 'no pattern named yet: the step reads all answers');
  project.computerTools.patterns = [
    { id: 'p1', name: 'Sharing the work', k: 0, answerIds: ['a1', 'a2', 'a3'] },
    { id: 'p2', name: 'Time', k: 1, answerIds: ['a3', 'a4'] },
  ];
  assert.equal(whatIsLeft(ws, refinement), '3 answers left', 'a3 is in two patterns and counts once');
  assert.equal(stepStatus(ws, refinement), '1 of 4 answers in the patterns opened for coding, 1 coded, 0 without a code');
  assert.equal(stepProgress(ws, refinement).share, 1 / 4);
  codeOn(project, ['a2', 'a3', 'a4']);
  assert.ok(isFull(stepProgress(ws, refinement)));
});

test('a part chosen in the Read list never finishes the step', () => {
  for (const [id, kind, label] of [['quant', 'krippendorff', 'Code all answers'], ['gt', 'straussian', 'Open coding'], ['abd', 'timmermans', 'Read and code']]) {
    const { ws, project, step } = open(id, kind);
    codeOn(project, idsTo(2));
    project.codingPattern = SAMPLE;
    ws.patternScope = () => ({ ids: idsTo(2), sample: { name: 'Time' } });
    assert.equal(stepProgress(ws, step(label)).share, 0.2, `${id}/${kind}`);
    assert.match(whatIsLeft(ws, step(label)), /^8 answers (left|to code)$/);
  }
});

test('coding reliability: the first coding has no total before the codebook, and none of it counts for the main coding', () => {
  const { ws, project, step, at } = open('ta', 'reliability');
  const [first, main] = [step('Preliminary coding'), step('Code all answers')];
  assert.equal(isStarted(stepProgress(ws, first)), false);
  at('Preliminary coding');
  codeOn(project, idsTo(3));
  assert.equal(stepStatus(ws, first), '3 answers opened for coding, 3 coded, 0 without a code');
  assert.equal(stepCount(ws, first), null);
  assert.equal(whatIsLeft(ws, first), '');
  assert.match(openCodingRule(ws, first), /first few students’ answers/);
  assert.equal(openCodingRule(ws, main), '');
  assert.ok(isStarted(stepProgress(ws, first)));
  assert.equal(whatIsLeft(ws, main), '7 answers left');
  assert.equal(stepProgress(ws, main).share, 0);
});

test('Charmaz: initial coding ends at the focused codes, and focused coding counts every answer without one', () => {
  const { ws, project, step } = open('gt', 'constructivist');
  const [initial, focused] = [step('Initial coding'), step('Focused coding')];
  codeOn(project, idsTo(4), 'waiting');
  codeOn(project, ['a5'], 'sharing');
  assert.equal(whatIsLeft(ws, initial), '5 answers left');
  project.focused.choose('waiting');
  assert.ok(isFull(stepProgress(ws, initial)));
  assert.equal(whatIsLeft(ws, focused), '6 answers with no focused code');
  assert.equal(stepProgress(ws, focused).share, 0.4);
});

test('Glaser: open coding ends at the core category; Strauss and Corbin set no such end', () => {
  for (const [kind, ends] of [['classic', true], ['straussian', false]]) {
    const { ws, project, step } = open('gt', kind);
    codeOn(project, idsTo(4), 'waiting');
    codeOn(project, ['a5'], 'rooms');
    project.setCoreCategory({ kind: 'code', ref: 'waiting' }, () => 'waiting');
    project.notRelevantToCore('a5', 'student 5');
    assert.equal(isFull(stepProgress(ws, step('Open coding'))), ends, kind);
    assert.equal(whatIsLeft(ws, step('Selective coding')), ends ? '5 answers not coded for the core' : '');
  }
});

test('open coding that reached every answer promises none to a later step', () => {
  const { ws, project, step } = open('gt', 'classic');
  const openCoding = step('Open coding');
  codeOn(project, idsTo(10), 'waiting');
  project.setCoreCategory({ kind: 'code', ref: 'waiting' }, () => 'waiting');
  assert.equal(answersOfCodingStep(project, ws.answers, ws.routeNav.steps, openCoding), null);
  assert.ok(isFull(stepProgress(ws, openCoding)));
  assert.match(stepStatus(ws, openCoding), /^10 of 10 answers opened for coding/);
});
