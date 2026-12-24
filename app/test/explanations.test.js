// Plan 8, part 3: Possible explanations in abductive analysis, and what the
// report and the methods section draft say of them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { EVIDENCE, OUTCOME, UNCLEAR, triedOn, leftToTry, codesOfSurprises } from '../src/core/explanations.js';
import { routeOf } from '../src/core/route.js';
import { moveSavedStep, keepJudgedCodes } from '../src/core/stepMigration.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { labelByName } from '../src/core/teamFile.js';
import { codingScreen } from './lib/screen.js';

const ABDUCTIVE = { id: 'abd', kind: 'timmermans' };
const FACTS = { answers: 6, students: 6, groupNames: [], toolOn: () => false };
const abductive = () => Project.fromJSON({ method: { ...ABDUCTIVE, called: 'categories' } });
const answers = ['Vi lo mye av misforståelsene.', 'Jeg lærte mest av å ta feil.', 'Vi delte ord.', 'Det gikk bra.', 'Vi kranglet om ord.', 'Kort.'].map((text) => ({ text }));

test('an answer an explanation was made from never counts as its test', () => {
  const p = abductive();
  const e = p.addExplanation('If humour makes it safe, it would be expected that they laugh', ['a0']);
  p.tryExplanation(e.id, 'a1', EVIDENCE.SUPPORTS, 'student 1');
  p.tryExplanation(e.id, 'a2', EVIDENCE.CONTRADICTS, 'student 2');
  p.tryExplanation(e.id, 'a3', UNCLEAR, 'student 3');
  assert.deepEqual(triedOn(p, e), { supports: ['a1'], contradicts: ['a2'], unclear: ['a3'] });
  p.toggleExplains(e.id, 'a1', 'student 1');
  assert.deepEqual(triedOn(p, e).supports, []);
  p.tryExplanation(e.id, 'a3', EVIDENCE.SUPPORTS, 'student 3');
  assert.deepEqual(triedOn(p, e), { supports: ['a3'], contradicts: ['a2'], unclear: [] }, 'one mark at a time');
});

test('the test starts among answers with the same codes, and can use any', () => {
  const p = abductive();
  p.codeAnswer('a0', 'humour'); p.codeAnswer('a1', 'humour'); p.codeAnswer('a2', 'words');
  const e = p.addExplanation('Humour makes it safe', ['a0']);
  const ids = ['a3', 'a2', 'a1', 'a0'];
  assert.deepEqual(codesOfSurprises(p, e), ['humour']);
  assert.deepEqual(leftToTry(p, e, ids), ['a1']);
  assert.deepEqual(leftToTry(p, e, ids, ''), ['a3', 'a2', 'a1']);
  assert.deepEqual(leftToTry(p, e, ids, 'words'), ['a2']);
});

test('explanations are kept, reworded, decided and removed with their marks', () => {
  const p = abductive();
  const e = p.addExplanation('First guess', ['a0']);
  assert.throws(() => p.addExplanation(' first GUESS '), /already/);
  assert.throws(() => p.addExplanation(' '), /Write/);
  p.rewordExplanation(e.id, 'Second guess');
  p.tryExplanation(e.id, 'a1', EVIDENCE.SUPPORTS, 's');
  p.decideExplanation(e.id, OUTCOME.KEPT);
  p.whyExplanation(e.id, 'it held');
  const back = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(back.explanations.toJSON(), p.explanations.toJSON());
  assert.deepEqual(triedOn(back, back.explanations.byId(e.id)).supports, ['a1']);
  assert.deepEqual(labelByName(back, `explanation:${e.id}`), { kind: 'explanation', name: 'Second guess' });
  back.removeExplanation(e.id);
  assert.equal(back.explanations.size, 0);
  assert.equal(back.judgements.answersWith(`explanation:${e.id}`, EVIDENCE.SUPPORTS).length, 0);
});

test('the guess beside a surprising answer becomes an explanation, shared by the same words', () => {
  const p = abductive();
  p.explainAnswer('a0', 'Humour makes it safe');
  p.explainAnswer('a1', 'humour makes it safe');
  assert.deepEqual(p.explanations.explanations.map((e) => e.from), [['a0', 'a1']]);
  p.explainAnswer('a1', 'Mistakes teach');
  assert.deepEqual(p.explanations.explanations.map((e) => [e.text, e.from]), [['Humour makes it safe', ['a0']], ['Mistakes teach', ['a1']]]);
  p.explainAnswer('a1', '');
  assert.equal(p.explanations.size, 1, 'an emptied guess with nothing else on it is gone');
});

test('the step: write one, say what it explains, test it on another answer, decide', async () => {
  const setUp = (project) => {
    const theory = project.addTheory('Rational choice', 'pay');
    project.toggleSurprise('a0', theory.id, 'student 1');
    project.codeAnswer('a0', 'humour'); project.codeAnswer('a1', 'humour');
  };
  const { project, $, $$ } = await codingScreen({ method: ABDUCTIVE, answers, step: 'Possible explanations', setUp });
  $('#explainText').value = 'If humour makes it safe, it would be expected that they laugh';
  $('#explainAdd').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  const [e] = project.explanations.explanations;
  $('[data-explains="a0"]').click();
  assert.deepEqual(e.from, ['a0']);
  $('[data-view="others"]').click();
  assert.equal($('.recodeCard').dataset.answer, 'a1');
  $(`[data-try="${EVIDENCE.CONTRADICTS}"]`).click();
  assert.deepEqual(triedOn(project, e).contradicts, ['a1']);
  assert.match($('.theory.chosen').textContent, /tested: 0 fit, 1 contradict/);
  assert.equal($('.recodeCard'), null, 'no more answers with its codes');
  $('[data-outcome="dropped"]').click();
  assert.equal(e.outcome, OUTCOME.DROPPED);
  assert.ok($('#explainWhy'));
  $('[data-untry="a1"]').click();
  assert.deepEqual(triedOn(project, e).contradicts, []);
  assert.equal($$('.theory').length, 1);
});

test('without surprising answers the step says where to mark them', async () => {
  const { screen } = await codingScreen({ method: ABDUCTIVE, answers, step: 'Possible explanations' });
  assert.match(screen.textContent, /marked no answers as surprising yet/);
});

test('the draft says how the explanations did, and asks for the reasons', () => {
  const p = abductive();
  p.addTheory('Rational choice', 'pay');
  const said = () => methodDraft(p, FACTS).map((s) => s.text).join(' ');
  assert.match(said(), /\[Say which surprises led to a new explanation/);
  const e = p.addExplanation('Humour makes it safe', ['a0']);
  assert.match(said(), /I wrote 1 possible explanation for 1 surprising answer\. They were not tested/);
  p.tryExplanation(e.id, 'a1', EVIDENCE.SUPPORTS, 's');
  p.tryExplanation(e.id, 'a2', EVIDENCE.CONTRADICTS, 's');
  p.decideExplanation(e.id, OUTCOME.KEPT);
  assert.match(said(), /in 2 comparisons of an answer with an explanation, 1 fit and 1 contradicted it\. Of the explanations, 1 was kept\. \[Say what each/);
  assert.doesNotMatch(said(), /\[Say which surprises led/);
});

test('a project from before opens on the new step, and keeps the old ones it worked on', () => {
  const old = (worked) => { const p = abductive(); p.workedSteps = new Set(worked); return p; };
  const now = ['deidentify', 'preconceptions', 'familiarisation', 'readCode', 'outliers', 'negativeCases', 'categories', 'relate', 'compare', 'report'];
  const open = (p, tool) => { p.step = now.indexOf(tool); moveSavedStep(p, Date.now(), 22); keepJudgedCodes(p, 22); return routeOf(p)[p.step].tool; };
  assert.equal(open(old([]), 'outliers'), 'explanations');
  assert.equal(open(old([]), 'negativeCases'), 'explanations');
  assert.equal(open(old([]), 'report'), 'report');
  const worked = old(['Negative cases']);
  assert.equal(open(worked, 'report'), 'report');
  assert.ok(routeOf(worked).some((s) => s.tool === 'negativeCases'));
  assert.ok(!routeOf(worked).some((s) => s.tool === 'outliers'));
});
