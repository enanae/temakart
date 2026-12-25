// Mayring 2014 (steps D4.1 and D4.2): the anchor example and the coding rule
// are written while coding, at the answer they come from.
import test from 'node:test';
import assert from 'node:assert/strict';
import { definitionHtml, guidelineHereHtml, whatDecides } from '../src/ui/coding/readCode/guidelineHere.js';
import { CodeCards } from '../src/core/codeCards.js';
import { Deidentification } from '../src/core/deidentify.js';

const wsWith = (kind, card = {}) => ({
  project: { method: { id: 'dca', kind }, codeCards: new CodeCards({ cooperation: card }), deid: new Deidentification(), words: (text) => text },
  indexById: new Map([['a1', 0], ['a2', 1]]),
  answer: (i) => ({ id: `a${i + 1}`, personId: 'p1', text: ['We tried.', 'We <all> worked on one problem.'][i] }),
});

test('Mayring’s deductive analysis offers the rule and the anchor example at the answer', () => {
  const html = guidelineHereHtml(wsWith('mayringDeductive', { rule: 'Counts <only> when named' }), 'cooperation', 'a1');
  assert.match(html, /Coding rule/);
  assert.match(html, /Counts &lt;only&gt; when named/);
  assert.match(html, /No anchor example yet/);
  assert.match(html, /Use as anchor example/);
});

test('the card shows the answer that is the anchor example now', () => {
  const ws = wsWith('mayringDeductive', { example: 'a2' });
  assert.match(guidelineHereHtml(ws, 'cooperation', 'a1'), /Anchor example: <q>We &lt;all&gt; worked/);
  const here = guidelineHereHtml(ws, 'cooperation', 'a2');
  assert.match(here, /This answer is the anchor example/);
  assert.doesNotMatch(here, /Use as anchor example/);
});

test('the category field shows what decides each category', () => {
  assert.equal(whatDecides(wsWith('mayringDeductive', { definition: 'Working on one problem', rule: 'Not for advice' }), 'cooperation'), 'Working on one problem · Coding rule: Not for advice');
  assert.equal(whatDecides(wsWith('mayringDeductive'), 'cooperation'), 'No definition yet');
  assert.equal(whatDecides(wsWith('hsiehShannon', { definition: 'x' }), 'cooperation'), '');
});

test('a missing definition is written on the card, and a written one is only read there', () => {
  assert.match(definitionHtml(wsWith('mayringDeductive'), 'cooperation'), /id="definitionHere"/);
  assert.equal(definitionHtml(wsWith('mayringDeductive', { definition: 'Written' }), 'cooperation'), '');
});

test('other methods keep the small card as it was', () => {
  assert.equal(guidelineHereHtml(wsWith('hsiehShannon'), 'cooperation', 'a1'), '');
});
