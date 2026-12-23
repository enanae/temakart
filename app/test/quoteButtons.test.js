// Version 1.3: the report shows the buttons of the quote in use only
// (round 24: nine buttons beside three quotes), and Tab still reaches all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quoteSourceHtml, studentLine } from '../src/ui/quoteSource.js';

const css = readFileSync(new URL('../src/styles/codes-and-steps.css', import.meta.url), 'utf8');

test('the line under a quote says whose it is and is the way to the answer', () => {
  const html = quoteSourceHtml(studentLine(4, 'INT<1>'), 'data-open="q1"');
  assert.match(html, /^<button [^>]*data-open="q1"/);
  assert.match(html, /Student 4 · INT&lt;1&gt; in your data file/);
  assert.match(html, /, open the answer</);
});

test('the other quotes hide their buttons from the eye, not from the keyboard', () => {
  const rule = css.split('\n').find((line) => line.includes('.reportQuote:not(:hover,:focus-within) > .nav'));
  assert.match(rule, /\{opacity:0\}/, 'display:none or visibility:hidden would take them out of the Tab order');
  assert.match(css, /@media \(hover:hover\)\{\s+\.reportQuote:not/, 'a touch screen shows them all');
});
