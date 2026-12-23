// Expert review of quantitative content analysis, points Q9 to Q11:
// the methods draft follows Lombard and colleagues' (2002) reporting
// elements, and the whole answer is the unit of analysis.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { methodDraft, checklistOf } from '../src/core/methodDraft.js';
import { codesWholeAnswers, presetFor, UNITS } from '../src/core/methods.js';

const QUANT = { id: 'quant', kind: 'krippendorff', called: 'codes' };
const facts = { answers: 600, students: 200, groupNames: [], toolOn: () => false, version: 'test' };

function coded() {
  const project = new Project({ method: QUANT });
  const tone = project.categories.create('Tone');
  for (const v of ['Positive', 'Negative', 'Mixed']) project.categories.move(v, tone.id);
  const time = project.categories.create('Time');
  for (const v of ['Short', 'Long']) project.categories.move(v, time.id);
  const ids = Array.from({ length: 60 }, (_, i) => `a${i}`);
  for (const [i, id] of ids.entries()) { project.codeAnswer(id, i % 2 ? 'Positive' : 'Negative'); project.codeAnswer(id, i % 3 ? 'Short' : 'Long'); }
  return { project, ids };
}

test('Q9: variables and values, not codes on answers', () => {
  const { project } = coded();
  const text = methodDraft(project, facts).map((s) => s.text).join(' ');
  assert.match(text, /The unit of analysis was one answer: one student’s answer to one question\. The codebook had 2 variables with 2 to 3 values each, all nominal; each answer got at most one value of each variable/);
  assert.match(text, /I coded 60 answers of the 600 \(10%\)/);
  assert.doesNotMatch(text, /an answer could have more than one/);
});

test('Q9: the reliability test follows Lombard’s elements, and the checklist says what is missing', () => {
  const { project, ids } = coded();
  const sample = ids.slice(0, 50);
  project.coders.sample = { size: 50, ids: sample };
  const mine = Object.fromEntries(sample.map((id) => [id, [...project.codes.codesOf(id)]]));
  project.coders.partner = { name: 'B', coding: mine, mine };
  const sentences = methodDraft(project, facts);
  const text = sentences.map((s) => s.text).join(' ');
  assert.match(text, /The reliability sample for the pilot test, before the main coding, was 50 answers of the 600 answers \(8%\), drawn at random from the whole file/);
  assert.match(text, /Two coders coded the sample independently .* I coded the answers; the second coder coded the reliability sample only/);
  assert.match(text, /Krippendorff’s alpha, which corrects for agreement by chance/);
  assert.match(text, /by variable, lowest alpha first/);
  assert.match(text, /\[Say how the coders were trained/);
  const list = checklistOf(project, sentences);
  assert.match(list.name, /Lombard, Snyder-Duch and Bracken 2002/);
  assert.deepEqual(list.covered.map((c) => c.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.doesNotMatch(text, /COREQ/);
  // Before a second coder: the sample is reported, the rest is missing.
  const alone = coded().project;
  alone.coders.sample = { size: 50, ids: sample };
  const missing = checklistOf(alone, methodDraft(alone, facts)).missing.map((c) => c.n);
  assert.deepEqual(missing, [3, 4, 5, 6, 7]);
});

test('Q9: other methods keep COREQ', () => {
  const project = new Project({ method: { id: 'qca', kind: 'conventional', called: 'categories' } });
  project.codeAnswer('a1', 'Hope');
  assert.match(checklistOf(project, methodDraft(project, facts)).name, /COREQ/);
});

test('Q11: in quantitative content analysis the unit is the whole answer, and no part of one is coded', () => {
  assert.equal(codesWholeAnswers(QUANT), true);
  assert.equal(presetFor('quant', 'krippendorff').unit, UNITS.ANSWER);
  assert.equal(codesWholeAnswers({ id: 'qca', kind: 'conventional' }), false);
  assert.equal(codesWholeAnswers(null), false);
});

test('Q10: the quant report leads with frequency tables and agreement; no students-per-group table', async () => {
  const { mainOf, productName, extrasOf, MAIN } = await import('../src/core/report.js');
  const project = new Project({ method: QUANT });
  assert.equal(mainOf(project), MAIN.TABLES);
  assert.equal(productName(project), 'Frequency tables; agreement between coders not measured', 'week 5: no agreement named before a second coder');
  project.coders.partner = { name: 'Kim', self: false };
  assert.equal(productName(project), 'Frequency tables and agreement between coders');
  project.coders.partner = { self: true };
  assert.equal(productName(project), 'Frequency tables; agreement between coders not measured', 'recoding yourself is stability, not agreement');
  assert.deepEqual(extrasOf(project), ['agreement']);
});
