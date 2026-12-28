// Backlog 7.8 (28 Dec 2026, calmer screens in large projects): the steps on
// themes share one column of names, and the theme opened in one step is the
// one open in the next.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { codingScreen, madeUp, twoCategories, press } from './lib/screen.js';

const type = (field, text) => { field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); };
const atStep = (step) => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step, setUp: twoCategories });
const openStep = (ws, label) => ws.routeNav.open(ws.routeNav.steps.findIndex((s) => s.label === label), ws);
const openName = ($) => $('[data-theme-in][aria-pressed="true"] .columnName').textContent;

test('the theme opened in Reviewing is open in Defining and in Writing up', async () => {
  const { $, $$, ws } = await atStep('Reviewing themes');
  press($$('[data-theme-in]')[1]);
  assert.equal(openName($), 'Lag');
  openStep(ws, 'Defining and naming themes');
  assert.equal(openName($), 'Lag');
  assert.equal($$('.defineRow').length, 1, 'one theme is defined at a time');
  assert.equal($('.defineRow .catName').value, 'Lag');
  openStep(ws, 'Writing up');
  assert.equal(openName($), 'Lag');
  assert.equal($$('[data-writing]').length, 1);
});

test('a definition fills the theme\u2019s mark in place, and the others can be compared with it', async () => {
  const { $, $$ } = await atStep('Defining and naming themes');
  const button = $('[data-theme-in]');
  type($('[data-definition]'), 'What it covers');
  assert.equal($('[data-theme-in]'), button, 'the column is not drawn again under the pointer');
  assert.match(button.querySelector('.columnMark').getAttribute('style'), /100%/);
  assert.equal(button.querySelector('.srOnly').textContent, ', defined');
  assert.deepEqual($$('.neighbours dt').map((dt) => dt.textContent), ['Lag']);
  assert.match($('.neighbours dd').textContent, /^Codes: /, 'its codes until it has a definition');
});

test('a source line holding HTML is not escaped a second time in Focused coding', () => {
  const source = readFileSync(new URL('../src/ui/coding/focusedTab.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /esc\(who\)/);
});
