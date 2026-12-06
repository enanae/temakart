// Design round 7, C (round 6, T1): coded parts are numbered in text order,
// and a code on the whole answer is not a part.
import test from 'node:test';
import assert from 'node:assert/strict';
import { partsOf } from '../src/ui/coding/parts.js';

test('parts are numbered in text order and the whole answer is left out', () => {
  const answer = { text: 'One. Two. Three.' };
  const whole = { from: 0, to: 16, codes: ['a'] };
  const third = { from: 10, to: 16, codes: ['b'] };
  const second = { from: 5, to: 9, codes: ['c'] };
  assert.deepEqual(partsOf(answer, [whole, third, second]), [second, third]);
});
