// Design round 54: the expert review of quantitative content analysis,
// points Q1 to Q7 (reliability). The statistics of Q1 and Q7 are tested in
// quantVariables.test.js; Q3 (a fresh sample each round) came with design
// round 56 (checksProtected.test.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { bookOf, bookChangesSinceTest, scoresLine, lowestFirst } from '../src/core/coders.js';
import { crossTab, measures } from '../src/core/variables.js';
import { presetFor } from '../src/core/methods.js';
import { HELP } from '../src/core/project.js';

const QUANT = { id: 'quant', kind: 'krippendorff', called: 'codes' };

function quantProject() {
  const project = new Project({ method: QUANT });
  const tone = project.categories.create('Tone');
  for (const v of ['Positive', 'Negative']) project.categories.move(v, tone.id);
  return { project, tone };
}

test('Q4: changes to the codebook after the agreement test are counted', () => {
  const { project, tone } = quantProject();
  assert.equal(bookChangesSinceTest(project), null);
  project.coders.tested = { at: 1, book: bookOf(project) };
  assert.equal(bookChangesSinceTest(project).total, 0);
  project.defineCode('Mixed');
  project.categories.move('Mixed', tone.id);
  project.codeCards.set('Positive', 'definition', 'Says something good');
  project.codeCards.commit('Positive');
  assert.deepEqual(bookChangesSinceTest(project), { added: 1, removed: 0, moved: 0, defined: 1, total: 2, addedNames: ['mixed'] });
});

test('Q5: quantitative content analysis keeps similar answers until after coding', () => {
  assert.equal(presetFor('quant', 'krippendorff').help, HELP.AFTER);
  assert.equal(presetFor('quant', 'emergent').help, HELP.AFTER);
});

test('Q6: with variables, scores are by variable, lowest alpha first, with no score over all codes', () => {
  assert.deepEqual(lowestFirst([{ alpha: 0.9 }, { alpha: null }, { alpha: 0.7 }]).map((v) => v.alpha), [null, 0.7, 0.9]);
  const { project } = quantProject();
  const time = project.categories.create('Time');
  for (const v of ['Short', 'Long']) project.categories.move(v, time.id);
  const mine = { a1: ['Positive', 'Short'], a2: ['Negative', 'Long'], a3: ['Positive', 'Long'], a4: ['Negative', 'Short'] };
  const theirs = { a1: ['Positive', 'Long'], a2: ['Negative', 'Short'], a3: ['Positive', 'Long'], a4: ['Negative', 'Short'] };
  project.coders.partner = { name: 'B', coding: theirs, mine };
  const line = scoresLine(project);
  assert.match(line, /by variable, lowest alpha first, no value counted as a value: Time: .*; Tone: /);
  assert.doesNotMatch(line, /all codes/);
  assert.match(line, /values on fewer than 5 sample answers/);
});

test('Q2: students read with no value of a variable are counted, outside the percentages', () => {
  const { project } = quantProject();
  project.codeAnswer('a1', 'Positive');
  project.readAnswers.add('b1');
  const answers = [{ id: 'a1', personId: 'p1', question: '1' }, { id: 'b1', personId: 'p2', question: '1' }];
  const groups = [{ key: 'H', students: ['p1', 'p2'] }];
  const isRead = (id) => project.readAnswers.has(id) || project.codes.codesOf(id).length > 0;
  const tab = crossTab(project, measures(project)[0], { answers, groups, isRead, question: '1' });
  assert.deepEqual(tab.totals, [1]);
  assert.deepEqual(tab.noValue, [1]);
});
