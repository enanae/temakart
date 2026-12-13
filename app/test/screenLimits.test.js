// Screens over their limits (route check, 6 Dec): fixes that keep them under.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, twoCategories } from './lib/screen.js';

test('the table of counts per group is one arrow-key group, up and down by a row', async () => {
  const { $, $$ } = await codingScreen({ method: { id: 'dca', kind: 'mayringDeductive' }, answers: madeUp(), step: 'Compare groups', setUp: twoCategories });
  const table = $('table.cmp');
  assert.ok(table.hasAttribute('data-arrows'), 'one Tab stop for the table');
  assert.equal(table.getAttribute('data-columns'), '2', 'two faculties');
  assert.ok($$('table.cmp .cellBtn').length > 0);
  assert.ok($$('table.cmp .cellBtn').every((cell) => cell.hasAttribute('data-arrow-cell')));
});
