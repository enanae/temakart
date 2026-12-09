// Design round 24: steps that work on categories say what they need when
// there are none, and Theoretical coding opens on a pair, not on empty pickers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readyLineHtml } from '../src/ui/coding/readyLine.js';
import { startingPair } from '../src/ui/coding/relateTab.js';
import { sourceOf } from './sourceText.js';

const route = (steps, current = 0) => ({ routeNav: { steps, current } });

test('the ready line offers the route step that groups codes, by its number and name', () => {
  const ws = route([{ tool: 'readCode', home: { tab: 'code' }, number: 2, label: 'Initial coding' }, { tool: 'categories', home: { tab: 'categories', view: 'board' }, number: 4, label: 'Group codes into categories' }]);
  const html = readyLineHtml(ws, 'You have no categories yet.');
  assert.match(html, /You have no categories yet\./);
  assert.match(html, /data-ready-step="1"[^>]*>Open step 4, Group codes into categories</);
});

test('without a grouping step the ready line only says what is missing', () => {
  assert.doesNotMatch(readyLineHtml(route([{ tool: 'readCode', home: { tab: 'code' } }]), 'x'), /<button/);
});

test('Theoretical coding starts with the two largest, counted in students', () => {
  const coded = { tid: ['a1', 'a2', 'a3'], samarbeid: ['a4'], vekst: ['a5', 'a6'] };
  const ws = { project: { codes: { answersWith: (c) => coded[c] ?? [] } }, studentOf: (id) => id };
  const things = Object.keys(coded).map((c) => ({ kind: 'code', ref: c, label: c }));
  assert.deepEqual(startingPair(ws, things), { a: { kind: 'code', ref: 'tid' }, b: { kind: 'code', ref: 'vekst' } });
});

// Design round 25: the one way a step says "not yet", and the step's own
// button is the filled one, so Next is drawn in outline.
test('the ready line\'s step button is the filled one, and on the step it opens it offers nothing', () => {
  const steps = [{ home: { tab: 'code' }, number: 3, label: 'Coding' }, { home: { tab: 'categories', view: 'board' }, number: 4, label: 'Generating initial themes' }];
  assert.match(readyLineHtml(route(steps, 2), 'x'), /class="readyLine withMove"[\s\S]*class="btn small go" data-ready-step="1"/);
  assert.doesNotMatch(readyLineHtml(route(steps, 1), 'x'), /<button/, 'no button to the step you are on');
  assert.match(readyLineHtml(route(steps, 5), 'No quotes yet.', { tab: 'code' }), />Open step 3, Coding</);
  const waiting = readyLineHtml({ ...route(steps), meaningStatus: { slot: () => '<p data-meaning-status>42%</p>' } }, 'x', { waiting: true });
  assert.match(waiting, /data-meaning-status/);
  assert.doesNotMatch(waiting, /<button/, 'a wait has nothing to press');
});

test('Next step is drawn in outline where the ready line offers a step', () => {
  const src = sourceOf('ui/coding/codingWorkspace.js');
  assert.match(src, /classList\.toggle\('second', Boolean\(\$\('#nextInOrder, \.readyLine\.withMove', body\)\)\)/);
});

// categoriesTab: rendered in test/categoryViews.test.js (plan 2 code health B).
test('the steps that are not ready use the ready line', () => {
  for (const file of ['relateTab.js', 'saturationTab.js', 'reviewTab.js', 'compareTab.js', 'flaggedTab.js', 'readCodeTab.js']) {
    assert.match(fs.readFileSync(new URL(`../src/ui/coding/${file}`, import.meta.url), 'utf8'), /readyLineHtml\(ws,/, file);
  }
});
