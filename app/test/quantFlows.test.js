// Design round 53: emergent coding as a second kind of quantitative content
// analysis, and hypotheses (or describe only) before coding all answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { presetFor, codingWords, methodById } from '../src/core/methods.js';
import { sampleSourceOf } from '../src/core/firstSample.js';
import { HypothesisBook, holm, wilson, reliabilitySampleSize, hypothesisText, comparisonKey } from '../src/core/hypotheses.js';
import { Project } from '../src/core/project.js';
import { setSample } from '../src/core/coders.js';

test('quantitative content analysis has an a priori kind with Hypotheses first and an emergent kind with them before Code all answers', () => {
  const quant = methodById('quant');
  assert.deepEqual(quant.kinds.map((k) => k.name), ['A priori coding', 'Emergent coding']);
  const apriori = presetFor('quant', 'krippendorff').steps.map(([, tool]) => tool);
  assert.deepEqual(apriori, ['hypotheses', 'codeCards', 'intercoder', 'readCode', 'finalReliability', 'compare', 'report']); // round 20 cause 3: Neuendorf 2017
  const emergent = presetFor('quant', 'emergent');
  assert.deepEqual(emergent.steps.map(([, tool]) => tool), ['preliminaryCoding', 'codeCards', 'intercoder', 'hypotheses', 'readCode', 'finalReliability', 'compare', 'report']);
  // The loop drafts on the sample, then revises with the coders.
  assert.equal(emergent.loop.from, 0);
  assert.equal(emergent.loop.to, 2);
  assert.equal(emergent.tools.hypotheses.state, 'on');
});

test('emergent coding drafts its codebook on a first sample; a priori coding has none', () => {
  assert.match(sampleSourceOf({ id: 'quant', kind: 'emergent' }), /Neuendorf 2017/);
  assert.equal(sampleSourceOf({ id: 'quant', kind: 'krippendorff' }), null);
});

test('preliminary coding speaks as open coding, even in a deductive method', () => {
  const method = { id: 'quant', kind: 'emergent' };
  assert.match(codingWords(method, 'preliminaryCoding').field, /your own words/);
  assert.match(codingWords(method, 'readCode').field, /codebook/);
});

test('Holm adjusts p-values for the number of planned tests, never below the one before', () => {
  const adjusted = holm([0.01, 0.04, 0.03]);
  assert.deepEqual(adjusted.map((p) => Number(p.toFixed(4))), [0.03, 0.06, 0.06]);
  assert.deepEqual(holm([0.5]), [0.5]);
  assert.equal(holm([0.6, 0.7])[0], 1);
});

test('Wilson’s interval stays inside 0 to 1 and holds the share', () => {
  const [lo, hi] = wilson(0, 10);
  assert.equal(lo, 0);
  assert.ok(Math.abs(hi - 0.2775) < 0.001);
  const [a, b] = wilson(4, 23);
  assert.ok(a < 4 / 23 && 4 / 23 < b && a > 0 && b < 1);
  assert.equal(wilson(0, 0), null);
});

test('Lacy and Riffe’s reliability sample grows with the file but levels off', () => {
  const small = reliabilitySampleSize(100);
  const large = reliabilitySampleSize(1000);
  const huge = reliabilitySampleSize(100000);
  assert.ok(small <= 100 && small < large && large < huge);
  assert.ok(large > 50 && large < 150, String(large));
  assert.ok(huge < 160, String(huge));
});

test('a hypothesis names one table; the same one twice is refused; describe only needs none', () => {
  const book = new HypothesisBook();
  const h = book.add({ measure: 'c1', measureName: 'Usefulness', by: ['Fakultet'], question: 2, questionName: 'Question 2', expect: ' humanities lower ' });
  assert.equal(h.number, 1);
  assert.equal(h.expect, 'humanities lower');
  assert.equal(hypothesisText(h), '“Usefulness” differs by Fakultet in Question 2');
  assert.ok(book.planned({ measure: 'c1', by: ['Fakultet'], question: 2 }));
  assert.equal(book.planned({ measure: 'c1', by: ['Fakultet'], question: 3 }), null);
  assert.throws(() => book.add({ measure: 'c1', by: ['Fakultet'], question: 2 }), /already/);
  assert.throws(() => book.add({ measure: 'c1', against: 'c1' }), /another code/);
  assert.throws(() => book.setDescribeOnly(true), /Remove the hypotheses/);
  book.remove(h.id);
  book.setDescribeOnly(true, 5);
  assert.equal(book.describeOnly, 5);
  assert.ok(book.decided);
  // Writing a hypothesis ends describe only.
  book.add({ measure: 'c2', measureName: 'Time', against: 'code:x', againstName: 'x' });
  assert.equal(book.describeOnly, null);
  assert.equal(comparisonKey({ measure: 'c2', against: 'code:x' }), 'c2|code:code:x|all');
  const back = HypothesisBook.fromJSON(JSON.parse(JSON.stringify(book.toJSON())));
  assert.equal(back.size, 1);
  assert.equal(back.hypotheses[0].number, 2);
});

test('the audit trail dates each hypothesis, says when it came after coding began, and labels exploratory tests', () => {
  const project = new Project();
  project.addHypothesis({ measure: 'c1', measureName: 'Usefulness', by: ['Fakultet'] }, { afterCoding: true });
  assert.match(project.history.entries.at(-1).text, /Wrote hypothesis H1: “Usefulness” differs by Fakultet \(written after coding all answers had begun\)/);
  assert.ok(project.testExploratory({ measure: 'c2', by: ['Fakultet'] }, 'Time by Fakultet'));
  assert.equal(project.testExploratory({ measure: 'c2', by: ['Fakultet'] }, 'Time by Fakultet'), false);
  assert.match(project.history.entries.at(-1).text, /Exploratory test \(not planned\): Time by Fakultet/);
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.equal(saved.hypotheses.size, 1);
  assert.ok(saved.hypotheses.isExploratory({ measure: 'c2', by: ['Fakultet'] }));
});

test('the reliability sample leaves out the first sample’s students and keeps them for the partner', () => {
  const project = new Project();
  const ids = Array.from({ length: 40 }, (_, i) => `a${i}`);
  const sample = setSample(project, ids.slice(10), 5, { skip: ['s1', 's2'] });
  assert.equal(sample.ids.length, 5);
  assert.ok(sample.ids.every((id) => !ids.slice(0, 10).includes(id)));
  assert.deepEqual(sample.skip, ['s1', 's2']);
  assert.match(project.history.entries.at(-1).text, /outside the first sample of 2 students/);
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(saved.coders.sample.skip, ['s1', 's2']);
});

test('a project saved on a priori coding before routes version 19 reopens on the same step', async () => {
  const { moveSavedStep } = await import('../src/core/stepMigration.js');
  const { routeOf } = await import('../src/core/route.js');
  const project = new Project();
  project.method = { id: 'quant', kind: 'krippendorff', called: 'codes', tools: {}, added: [] };
  project.help = 'after';
  const now = routeOf(project).map((s) => s.tool);
  assert.deepEqual(now.slice(0, 4), ['deidentify', 'hypotheses', 'codeCards', 'intercoder']);
  // Saved on Code all answers: step 4 of the old route (de-identify,
  // codebook, intercoder, hypotheses, code all answers).
  project.step = 4;
  moveSavedStep(project, Date.now(), 18);
  assert.equal(now[project.step], 'readCode');
  // Saved on the Hypotheses step (old step 3).
  project.step = 3;
  moveSavedStep(project, Date.now(), 18);
  assert.equal(now[project.step], 'hypotheses');
  // Saved with version 19: left alone.
  project.step = 3;
  moveSavedStep(project, Date.now(), 19);
  assert.equal(project.step, 3);
});
