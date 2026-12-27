// Coding screen walk 2026-12-06 (option A with C's page tabs): the coding
// screen shows one interview text in full. The same student's other
// answers are page tabs, similar answers are cut to their closest
// sentence, and only one move button is filled.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sourceOf } from './sourceText.js';
import { allCss } from './lib/css.js';

const src = sourceOf('ui/coding/readCodeTab.js');
const css = allCss();

test('the same student\'s answers are page tabs, not full texts', () => {
  assert.match(src, /class="pageTabs" aria-label="This student's answers"/, 'kept on a narrow list of short answers');
  assert.ok(src.includes("tab('student', `This student"), 'design round 39: the whole account is a side-panel tab');
  assert.ok(src.includes("similarInRow ? pageTabs(ws) : ''"), 'no page tabs where the side panel shows');
  assert.match(src, /aria-current="page"/);
  assert.doesNotMatch(src, /Same person, \$\{/);
});

test('a long similar answer is cut, with a button for the rest', () => {
  assert.match(src, /' clip'\}">\$\{nearHtml\(/);
  assert.match(src, /shownHtml\(ws\.project, item, partsDecorator\(/, 'placeholders still apply in the cut text');
  assert.match(css, /\.nearCard \.clip\.cut\{[^}]*max-height/);
  assert.match(src, /data-near-more=/);
});

test('only the move used last is filled', () => {
  const moves = src.slice(src.indexOf('id="nextInOrder"') - 80, src.indexOf('id="mostDifferent"') + 20);
  assert.doesNotMatch(moves, /class="btn go"/);
  assert.match(moves, /lastMove === 'different' \? '' : ' go'/);
  assert.match(moves, /lastMove === 'different' \? ' go' : ''/);
});

test('the key help is one line', () => {
  const line = src.match(/id="codeKeys">([^<]*)</)[1];
  assert.ok(line.length < 90, line);
});
