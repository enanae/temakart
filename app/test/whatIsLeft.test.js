// Plan 6, week 3 (what is done, and what is left): a method that codes twice
// counts each coding step's own answers, a step says in words what it has
// left, and no step looks finished while the report says it is not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { routeOf } from '../src/core/route.js';
import { METHODS } from '../src/core/methods.js';
import { answersOfCodingStep, isLaterCoding } from '../src/core/codingPasses.js';
import { lastSession } from '../src/core/overview.js';
import { modelTrailLine } from '../src/core/computerTools.js';
import { stepProgress, stepCount, isFull, progressWords, ringSvg } from '../src/ui/stepProgress.js';
import { stepStatus } from '../src/ui/stepStatus.js';
import { whatIsLeft } from '../src/ui/whatIsLeft.js';
import { sessionCounts } from '../src/ui/lastSessionWords.js';
import { suggestedStep } from '../src/ui/suggestedStep.js';
import { goThroughAgain } from '../src/core/revision.js';
import { CHANGE } from '../src/core/changes.js';
import { writingSideHtml } from '../src/ui/reportWriting.js';
import { reportFacts } from '../src/ui/reportState.js';

const answers = Array.from({ length: 10 }, (_, k) => ({ id: `a${k + 1}`, personId: `p${k + 1}`, question: '1', text: 'We worked together.' }));

// A project of this method, as the coding screen holds it, open on a step.
function open(id, kind, label) {
  const project = new Project({ method: { id, kind, called: id === 'ta' ? 'themes' : 'categories', tools: {}, added: [] }, help: 'after', firstSample: null });
  const steps = routeOf(project);
  const ws = { project, answers, keepsCodebook: () => true, routeNav: { steps, current: 0 } };
  ws.at = (name) => { ws.routeNav.current = steps.findIndex((s) => s.label === name); return steps[ws.routeNav.current]; };
  project.onLaterCoding = () => isLaterCoding(steps, ws.routeNav.current);
  if (label) ws.at(label);
  return ws;
}
const codeOn = (ws, ids) => { for (const id of ids) { ws.project.openForCoding(id); ws.project.judgedAnswers.add(id); ws.project.codeAnswer(id, 'cooperation'); } };

test('Indexing counts the answers that Coding left, from the framework on', () => {
  const ws = open('fw', 'gale', 'Coding');
  const { project } = ws;
  codeOn(ws, ['a1', 'a2', 'a3']);
  const [coding, indexing] = ['Coding', 'Indexing'].map((label) => ws.routeNav.steps.find((s) => s.label === label));
  assert.deepEqual([stepCount(ws, coding).done, stepCount(ws, coding).of], [3, 10], 'no framework yet: Coding has the whole file');
  project.categories.create('Working together');
  assert.deepEqual([stepCount(ws, coding).done, stepCount(ws, coding).of, stepCount(ws, coding).unit], [3, 3, 'answer on this step']);
  assert.ok(isFull(stepProgress(ws, coding)));
  assert.deepEqual([stepCount(ws, indexing).done, stepCount(ws, indexing).of, stepCount(ws, indexing).unit], [0, 7, 'answer on this step']);
  assert.equal(stepProgress(ws, indexing).share, 0, 'Indexing has not begun because Coding is done');
  ws.at('Indexing');
  project.openForCoding('a4');
  codeOn(ws, ['a5', 'a6']);
  assert.equal(stepStatus(ws, indexing), '3 of 7 answers on this step opened for coding, 2 coded, 1 without a code');
  assert.equal(stepStatus(ws, coding), '3 answers on this step opened for coding, 3 coded, 0 without a code, 4 not opened yet');
  assert.equal(whatIsLeft(ws, indexing), '4 answers left', 'the same count as the status above: 3 of 7 opened');
});

test('an answer coded on the later step without being opened counts there; an uncoded one does not move back', () => {
  const ws = open('fw', 'gale', 'Coding');
  codeOn(ws, ['a1']);
  ws.at('Indexing');
  ws.project.codeAnswer('a2', 'cooperation');
  const indexing = ws.routeNav.steps[ws.routeNav.current];
  assert.deepEqual(answersOfCodingStep(ws.project, answers, ws.routeNav.steps, indexing).answers.length, 9);
  ws.project.uncodeAnswer('a2', 'cooperation');
  assert.deepEqual(answersOfCodingStep(ws.project, answers, ws.routeNav.steps, indexing).answers.length, 9);
});

test('the later answers are saved, and a project from before claims nothing for the later step', () => {
  const ws = open('fw', 'gale', 'Indexing');
  codeOn(ws, ['a1']);
  const saved = JSON.parse(JSON.stringify(ws.project));
  assert.deepEqual([...Project.fromJSON(saved).laterAnswers], ['a1']);
  delete saved.laterAnswers;
  assert.equal(Project.fromJSON(saved).laterAnswers.size, 0);
});

test('every method that codes twice counts its later step on the remaining answers', () => {
  const twice = METHODS.flatMap((m) => m.kinds.map((k) => [m.id, k.id])).filter(([id, kind]) => {
    const { steps } = open(id, kind).routeNav;
    return steps.some((_, i) => isLaterCoding(steps, i));
  }).map((pair) => pair.join('/'));
  assert.deepEqual(twice.sort(), ['fw/gale', 'gt/classic', 'gt/constructivist', 'quant/emergent', 'ta/codebook', 'ta/reliability']);
});

test('a second coding that is not compared says so on its step', () => {
  const ws = open('quant', 'krippendorff');
  const step = ws.routeNav.steps.find((s) => s.tool === 'intercoder');
  ws.project.workedSteps.add(step.label);
  ws.project.coders.recode = { answers: {} };
  assert.equal(whatIsLeft(ws, step), 'Not compared yet');
  ws.project.coders.partner = { name: 'B', answers: {} };
  assert.equal(whatIsLeft(ws, step), '');
});

test('what is left has its unit, and a full count with something missing is not finished', () => {
  const ws = open('qca', 'mayringInductive');
  const { project } = ws;
  codeOn(ws, answers.map((a) => a.id));
  project.codeCards = project.codeCards.constructor.fromJSON({ cooperation: { definition: 'The student did the work with others.', example: null, rule: '', versions: [], fromCodebook: false, origin: '' } });
  project.selection = { criterion: 'Work with others', abstraction: 'Concrete' };
  const definition = ws.routeNav.steps.find((s) => s.tool === 'codeCards');
  const progress = stepProgress(ws, definition);
  assert.equal(progress.share, 1);
  assert.equal(isFull(progress), false);
  assert.equal(progressWords(progress), 'partly done');
  assert.equal(whatIsLeft(ws, definition), 'Not revised yet');
  assert.ok(reportFacts(ws).some((fact) => /not revised/.test(fact)), 'the report says the same');
});

test('codes in no theme are said with their unit; grounded theory leaves codes out on purpose', () => {
  const thematic = open('ta', 'reflexive');
  codeOn(thematic, ['a1']);
  thematic.project.categories.create('Working together');
  const grouping = thematic.routeNav.steps.find((s) => s.tool === 'categories');
  assert.equal(whatIsLeft(thematic, grouping), '1 code in no theme');
  const grounded = open('gt', 'constructivist');
  codeOn(grounded, ['a1']);
  grounded.project.categories.create('Working together');
  assert.equal(whatIsLeft(grounded, grounded.routeNav.steps.find((s) => s.tool === 'categories')), '1 category without a memo');
});

test('the last session: counts for the project card, the codes used last for the Overview', () => {
  const HOUR = 36e5;
  const entries = [{ at: 0, text: 'Made the code “old”' }, { at: 10 * HOUR, text: 'Made the code “teamwork”' }];
  const session = lastSession(entries, { a1: { old: 0 }, a2: { teamwork: 10 * HOUR + 1, time: 10 * HOUR + 3 }, a3: { teamwork: 10 * HOUR + 2 } });
  assert.deepEqual(session.lastCodes, ['time', 'teamwork']);
  assert.equal(sessionCounts(session), 'coded 2 answers and made 1 new code');
  assert.equal(sessionCounts({ answersCoded: 0, codesMade: [] }), '');
});

// Plan 6, week 3, step 6: "Coded answers" went from 142 to 138 when four
// quotes were chosen in round 24. Version 1.2 counts all of them.
test('choosing a quote leaves the answer in the count of coded answers beside the report', () => {
  const ws = open('ta', 'reflexive', 'Writing up');
  codeOn(ws, ['a1', 'a2', 'a3']);
  const theme = ws.project.categories.create('Working together');
  theme.codes.push('cooperation');
  ws.reportFocus = theme.id;
  ws.corpus = { questionLabel: () => '' };
  const panel = () => writingSideHtml(ws, { byId: new Map(answers.map((a) => [a.id, a])), numbers: new Map(answers.map((a, i) => [a.personId, i + 1])) }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(panel(), /Coded answers 3 /);
  ws.project.quotes.add({ answerId: 'a1', personId: 'p1', from: 0, to: answers[0].text.length });
  assert.match(panel(), /Coded answers 3 /);
  assert.match(panel(), /1 quote not in your analysis text/);
});

// Round 25 (version 1.3): the ring and the words beside it say the same.
test('categories without a selection criterion leave the ring empty and say what is missing', () => {
  const ws = open('qca', 'mayringInductive', 'Inductive category formation');
  codeOn(ws, ['a1']);
  const definition = ws.routeNav.steps.find((s) => s.tool === 'codeCards');
  assert.equal(stepProgress(ws, definition).share, 0);
  assert.equal(whatIsLeft(ws, definition), 'No selection criterion');
  ws.project.selection.criterion = 'What working together asked of them';
  assert.equal(stepProgress(ws, definition).share, 1);
});

test('a codebook with codes in it is begun, also before the first definition', () => {
  const ws = open('quant', 'krippendorff', 'Code all answers');
  codeOn(ws, ['a1']);
  const book = ws.routeNav.steps.find((s) => s.tool === 'codeCards');
  assert.ok(stepProgress(ws, book).worked);
  assert.equal(whatIsLeft(ws, book), '1 code to define');
});

test('in the middle of a revision, Continue goes to the answers to go through again', () => {
  const ws = open('qca', 'mayringInductive', 'Inductive category formation');
  codeOn(ws, ['a1', 'a2']);
  ws.workStep = ws.routeNav.steps.findIndex((s) => s.tool === 'codeCards');
  assert.equal(suggestedStep(ws, ws.workStep).at, ws.workStep);
  goThroughAgain(ws.project, ['a1', 'a2']);
  assert.equal(ws.routeNav.steps[suggestedStep(ws, ws.workStep).at].tool, 'readCode');
});

test('what the computer wrote on opening the file is not the last session', () => {
  const work = { at: 1000, text: 'Added the code “time”' };
  const model = { at: 9e9, text: modelTrailLine({ id: 'm', version: '1' }, null, 630) };
  assert.equal(lastSession([work, model]).start, 1000);
  assert.equal(lastSession([model]), null);
});

test('the first answers of a method that codes the others later close the ring without a tick', () => {
  const ws = open('fw', 'gale', 'Coding');
  codeOn(ws, ['a1', 'a2', 'a3']);
  ws.project.categories.create('Working together');
  const progress = stepProgress(ws, ws.routeNav.steps[ws.routeNav.current]);
  assert.equal(progress.part, true, '7 answers were never opened');
  assert.doesNotMatch(ringSvg(progress, 3), /ring full/);
});

test('the project card says category where the method does', () => {
  assert.equal(sessionCounts({ answersCoded: 0, codesMade: ['a', 'b'] }, ['category', 'categories']), 'made 2 new categories');
});

test('a first sample coded again is not a revision: Continue stays where the work was', () => {
  const ws = open('quant', 'emergent', 'Preliminary coding');
  codeOn(ws, ['a1', 'a2']);
  ws.workStep = ws.routeNav.current;
  ws.project.changes.madeOther(CHANGE.TRIAL, 'first sample', ['a1', 'a2'], Date.now());
  assert.equal(suggestedStep(ws, ws.workStep).at, ws.workStep);
});
