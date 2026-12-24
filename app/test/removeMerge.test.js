// Removal and merge audit (9 Dec 2026, 19-user walk): one way per job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, twoCategories } from './lib/screen.js';

const step = (id, kind, name) => codingScreen({ method: { id, kind }, answers: madeUp(), step: name, setUp: twoCategories });

test('the step where codings are compared shares the codebook in place, with no trip to the Codebook step', async () => {
  const coder = await step('dca', 'mayringDeductive', 'Coding consistency');
  assert.ok(coder.$('#tabBody #shareBook'), 'sharing sits in the step');
  assert.equal(coder.$('#toBook'), null, 'no "Go to Codebook" door');
  const book = await step('dca', 'mayringDeductive', 'Coding guideline: definition, anchor example, coding rule');
  assert.equal(book.$('#shareBook'), null, 'where a Second coder step shares, the codebook step does not');
});

test('the Report step has no second door to Draft and exports', async () => {
  const { $ } = await step('dca', 'mayringDeductive', 'Counts per category');
  assert.equal($('#tabBody #reportOutputs'), null);
});
