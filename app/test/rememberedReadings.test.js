import { test } from 'node:test';
import assert from 'node:assert/strict';
import { paragraphKeys, withOwner, withoutOwner } from '../src/core/rememberedReadings.js';

test('a paragraph is found by its model and exact text, not by the app version', async () => {
  const [a, b, a2] = await paragraphKeys('model-x', ['Første avsnitt.', 'Andre avsnitt.', 'Første avsnitt.']);
  assert.equal(a, a2, 'the same text gives the same key every time');
  assert.notEqual(a, b);
  const [other] = await paragraphKeys('model-y', ['Første avsnitt.']);
  assert.notEqual(a, other, 'another model never reuses old numbers');
  assert.equal(a, (await paragraphKeys('model-x', ['Første avsnitt.']))[0], 'a fresh call (a new app version) finds the same key');
});

test('a paragraph shared by two saved files is kept until both let go', () => {
  const record = withOwner(withOwner({ vector: [1] }, 'file A'), 'file B');
  assert.deepEqual(record.owners, ['file A', 'file B']);
  assert.deepEqual(withOwner(record, 'file A').owners, ['file A', 'file B'], 'no duplicates');
  assert.deepEqual(withoutOwner(record, 'file A').owners, ['file B']);
  assert.deepEqual(withoutOwner(withoutOwner(record, 'file A'), 'file B').owners, []);
});
