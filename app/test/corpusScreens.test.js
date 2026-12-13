// Design round 2 (6 December 2026): the corpus tool screens. Option B of
// three, after a walk with all 19 users: the word list beside its
// concordance, one set of counting rules for every word tool, one heading
// per step, counts that match between the list and the concordance.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { allCss } from './lib/css.js';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const views = read('../src/ui/coding/corpusViews.js');
const words = read('../src/ui/coding/wordsTab.js');
const panel = read('../src/ui/concordancePanel.js');
const css = allCss();

test('the step header is the only heading: no second tool heading or repeated description', () => {
  for (const src of [views, words]) {
    assert.doesNotMatch(src, /class="toolHead"/);
    assert.doesNotMatch(src, /<h2>Keywords \(keyness\)<\/h2>/);
  }
  assert.doesNotMatch(words, /data-words-view/, 'no switch: one Words step has the list and its concordance together');
});

test('every word tool names the counting rules and changes them in one place', () => {
  assert.match(views, /export function rulesLine/);
  assert.match(views, /\$\{rulesLine\(ws\)\}[\s\S]*\$\{picker\}/, 'keywords');
  assert.match(views, /export function countsView[\s\S]*rulesLine\(ws\)/, 'word frequencies');
  assert.match(words, /rulesLine\(ws\)/, 'words in context');
  assert.equal((views.match(/id="useStop"/g) ?? []).length, 1, 'the stop-word switch exists once, in the counting rules sheet');
});

test('keywords and the most used words follow the counting rules', () => {
  assert.match(views, /\.words\.filter\(\(w\) => !out\.has\(w\.word\)\)/);
  assert.match(words, /stopWords: leftOut\(ws\)/);
});

test('the word itself opens its concordance; no Concordance button on each row', () => {
  assert.doesNotMatch(views, />Concordance<\/button>/);
  assert.match(views, /export function wordButton/);
});

test('the concordance pane starts empty, on no word the computer chose', () => {
  assert.match(panel, /if \(!paneStates\.has\(key\)\) paneStates\.set\(key, freshState\(\)\)/);
  assert.match(panel, /Choose a word on the left to read every use of it here/);
});

test('the concordance says how many uses are the word as written, as the list counts it', () => {
  assert.match(panel, /as written in all answers/);
  assert.match(panel, /Show as written only/);
});

test('keys: J and K choose words, Enter goes into the lines, Esc goes back to the word', () => {
  assert.match(views, /key !== 'j' && key !== 'k'/);
  assert.match(views, /intoLines: event\.detail === 0/);
  assert.match(panel, /wordButton\(current\.st\.word\)\?\.focus\(\)/);
});

test('list and pane side by side where there is room, one column below 900 px', () => {
  assert.match(css, /\.wordsTwo\{display:grid;grid-template-columns:minmax\(280px,400px\) minmax\(0,1fr\)/);
  assert.match(css, /@media \(max-width:899px\)\{\.wordsTwo\{grid-template-columns:minmax\(0,1fr\)\}\.kwicHost\{display:none\}\}/);
});
