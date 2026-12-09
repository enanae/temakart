// Removal and merge audit (9 Dec 2026, 19-user walk): one way per job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('the Second coder step shares the codebook in place, with no trip to the Codebook step', () => {
  const coders = src('ui/coding/codersTab.js');
  assert.match(coders, /shareHtml\(ws\)/, 'export and import sit in the step');
  assert.doesNotMatch(coders, /id="toBook"/, 'no "Go to Codebook" door');
  const book = src('ui/coding/codebookTab.js');
  assert.match(book, /coderStep\(ws\) \? '' : shareButton\(ws\)/, 'the Codebook step offers sharing only where no Second coder step does');
});

test('the Report step has no second door to Draft and exports', () => {
  assert.doesNotMatch(src('ui/reportStep.js'), /id="reportOutputs"/);
});
