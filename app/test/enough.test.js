// Plan 4, week 2: the method's own "enough" and steps left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { enoughRule, leftBehind } from '../src/core/enough.js';

test('a rule comes from the kind, then the method, else none', () => {
  assert.match(enoughRule('focusedCoding', { id: 'gt', kind: 'constructivist' }), /^Charmaz 2014: /);
  assert.match(enoughRule('frameworkMatrix', { id: 'fw', kind: 'gale' }), /^Gale and colleagues 2013: /);
  assert.equal(enoughRule('focusedCoding', { id: 'ta', kind: 'reflexive' }), '');
  assert.equal(enoughRule('report', { id: 'gt', kind: 'constructivist' }), '');
  assert.equal(enoughRule('relate', null), '');
});

test('steps before the last step with work, not at their end, are left behind', () => {
  const steps = ['a', 'b', 'c', 'd', 'e'];
  const states = [{ met: true, started: true }, { met: false, started: false }, null, { met: false, started: true }, { met: false, started: false }];
  assert.deepEqual(leftBehind(steps, (i) => states[i]), [1]);
});

test('nothing is left behind before any later work, and views never are', () => {
  const steps = ['a', 'b', 'c'];
  assert.deepEqual(leftBehind(steps, () => ({ met: false, started: false })), []);
  assert.deepEqual(leftBehind(steps, (i) => (i === 1 ? null : { met: false, started: i === 2 })), [0]);
});
