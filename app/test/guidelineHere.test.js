// Mayring 2014 (steps D4.1 and D4.2): the anchor example and the coding rule
// are written while coding, at the answer they come from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { guidelineHereHtml } from '../src/ui/coding/readCode/guidelineHere.js';
import { CodeCards } from '../src/core/codeCards.js';

const wsWith = (kind, card = {}) => ({
  project: { method: { id: 'dca', kind }, codeCards: new CodeCards({ cooperation: card }) },
  indexById: new Map([['a1', 0], ['a2', 1]]),
  studentName: (i) => `Student ${i + 1}`,
});

test('Mayring’s deductive analysis offers the rule and the anchor example at the answer', () => {
  const html = guidelineHereHtml(wsWith('mayringDeductive', { rule: 'Counts <only> when named' }), 'cooperation', 'a1');
  assert.match(html, /Coding rule/);
  assert.match(html, /Counts &lt;only&gt; when named/);
  assert.match(html, /No anchor example yet/);
  assert.match(html, /Use as anchor example/);
});

test('the card says which answer is the anchor example now', () => {
  const ws = wsWith('mayringDeductive', { example: 'a2' });
  assert.match(guidelineHereHtml(ws, 'cooperation', 'a1'), /Anchor example: Student 2/);
  const here = guidelineHereHtml(ws, 'cooperation', 'a2');
  assert.match(here, /This answer is the anchor example/);
  assert.doesNotMatch(here, /Use as anchor example/);
});

test('other methods keep the small card as it was', () => {
  assert.equal(guidelineHereHtml(wsWith('hsiehShannon'), 'cooperation', 'a1'), '');
});
