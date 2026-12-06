// Design round 24: steps that work on categories say what they need when
// there are none, and Theoretical coding opens on a pair, not on empty pickers.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readyLineHtml } from '../src/ui/coding/readyLine.js';
import { startingPair } from '../src/ui/coding/relateTab.js';

const route = (steps) => ({ routeNav: { steps } });

test('the ready line offers the route step that groups codes, by its number and name', () => {
  const ws = route([{ tool: 'readCode', home: {}, number: 2, label: 'Initial coding' }, { tool: 'categories', home: {}, number: 4, label: 'Group codes into categories' }]);
  const html = readyLineHtml(ws, 'You have no categories yet.');
  assert.match(html, /You have no categories yet\./);
  assert.match(html, /data-ready-step="1"[^>]*>Open step 4, Group codes into categories</);
});

test('without a grouping step the ready line only says what is missing', () => {
  assert.doesNotMatch(readyLineHtml(route([{ tool: 'readCode', home: {} }]), 'x'), /<button/);
});

test('Theoretical coding starts with the two largest, counted in students', () => {
  const coded = { tid: ['a1', 'a2', 'a3'], samarbeid: ['a4'], vekst: ['a5', 'a6'] };
  const ws = { project: { codes: { answersWith: (c) => coded[c] ?? [] } }, studentOf: (id) => id };
  const things = Object.keys(coded).map((c) => ({ kind: 'code', ref: c, label: c }));
  assert.deepEqual(startingPair(ws, things), { a: { kind: 'code', ref: 'tid' }, b: { kind: 'code', ref: 'vekst' } });
});

test('the steps that need categories use the ready line', () => {
  for (const file of ['relateTab.js', 'saturationTab.js', 'reviewTab.js']) {
    assert.match(fs.readFileSync(new URL(`../src/ui/coding/${file}`, import.meta.url), 'utf8'), /readyLineHtml\(ws,/, file);
  }
});
