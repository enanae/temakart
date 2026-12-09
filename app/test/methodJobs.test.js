// Returning-user walk (9 Dec, cause 1): a shared screen says what this
// method makes there, so a person who knows another method does not do
// their home method's job on it. Checked by a method-expert panel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingWords, kindOf, METHODS } from '../src/core/methods.js';
import { matrixSheetsOf } from '../src/core/frameworkMatrix.js';

const stepsOf = (id, kind) => kindOf(METHODS.find((m) => m.id === id), kind).steps.map(([label]) => label);

test('Mayring forms categories while coding, and groups them under main categories after', () => {
  assert.match(codingWords({ id: 'qca', kind: 'mayringInductive' }).field, /category/);
  assert.ok(stepsOf('qca', 'mayringInductive').includes('Main categories'));
  assert.ok(stepsOf('dca', 'mayringDeductive').includes('Main categories'));
});

test('framework indexing applies the working framework, not a codebook', () => {
  const words = codingWords({ id: 'fw', kind: 'gale' });
  assert.match(words.field, /framework/);
  assert.doesNotMatch(`${words.field} ${words.hint}`, /codebook/);
});

test('the framework matrix leads with the themes; the question sheet comes last', () => {
  const theme = { id: 't1', name: 'Working together', codes: ['shared goals'] };
  const project = {
    codeNames: () => ['shared goals', 'loose one'],
    categories: { categories: [theme], loose: (codes) => codes.filter((c) => c === 'loose one') },
  };
  const answers = [{ personId: 'p1', question: 'Q1', text: 'a' }];
  const sheets = matrixSheetsOf(project, answers);
  assert.equal(sheets[0].theme, theme);
  assert.equal(sheets.at(-1).byQuestion, true);
});
