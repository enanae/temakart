// Round 17 walk (9 Dec 2026): a hired coder could not see that the
// quantitative codebook is fixed, nor which step measured agreement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { METHODS, codingWords } from '../src/core/methods.js';
import { Project } from '../src/core/project.js';

const quant = METHODS.find((m) => m.id === 'quant');

test('quantitative kinds name the agreement step by its measure', () => {
  for (const kind of quant.kinds) {
    const names = kind.steps.filter(([, tool]) => tool === 'intercoder').map(([name]) => name);
    assert.deepEqual(names, ['Reliability before coding (pilot)'], kind.id);
  }
});

test('the code field in quantitative coding offers only the codebook, and says what a new code costs', () => {
  for (const kind of quant.kinds) {
    const words = codingWords({ id: 'quant', kind: kind.id }, 'readCode');
    assert.equal(words.field, 'Code from your codebook', kind.id);
    assert.match(words.hint, /agreement test no longer covers it/, kind.id);
  }
  assert.equal(codingWords({ id: 'quant', kind: 'emergent' }, 'preliminaryCoding').field, 'Add a code, in your own words', 'preliminary coding stays open coding');
});

test('a step visited under its old name keeps its mark', () => {
  const p = Project.fromJSON({ visitedSteps: ['Two coders, a sample'], workedSteps: ['Two coders, a sample'] });
  assert.ok(p.visitedSteps.has('Reliability before coding (pilot)'));
  assert.ok(p.workedSteps.has('Reliability before coding (pilot)'));
});
