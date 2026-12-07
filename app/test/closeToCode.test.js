import test from 'node:test';
import assert from 'node:assert/strict';
import { searchVector, closestAnswers, searchedWith } from '../src/core/closeToCode.js';

const unit = (...v) => { const l = Math.hypot(...v); return Float32Array.from(v.map((x) => x / l)); };

test('a code with neither a definition nor coded answers is not searched', () => {
  assert.equal(searchVector(null, []), null);
});

test('the definition and the coded answers count equally, however many answers', () => {
  const search = searchVector(unit(1, 0), [unit(0, 1), unit(0, 1), unit(0, 1)]);
  assert.ok(Math.abs(search[0] - search[1]) < 1e-6);
  assert.ok(Math.abs(Math.hypot(...search) - 1) < 1e-6);
});

test('answers come closest first, and skipped ones are left out', () => {
  const vectors = [unit(1, 0), unit(0, 1), unit(1, 1)];
  const found = closestAnswers(vectors, unit(1, 0.2), new Set([0]));
  assert.deepEqual(found.map((f) => f.index), [2, 1]);
});

test('the search is described in words', () => {
  assert.equal(searchedWith(true, 0), 'its definition');
  assert.equal(searchedWith(true, 1), 'its definition and the answer that has it');
  assert.equal(searchedWith(false, 3), 'the 3 answers that have it');
});

test('the codebook entry offers the search on the Suggestions tab (one door, design round 30), and it is written to the audit trail', async () => {
  const fs = await import('node:fs');
  const book = fs.readFileSync(new URL('../src/ui/coding/codebookTab.js', import.meta.url), 'utf8');
  const ws = fs.readFileSync(new URL('../src/ui/coding/codingWorkspace.js', import.meta.url), 'utf8');
  assert.match(book, /close: 'Find answers close to this code'/);
  assert.match(book, /ws\.openSuggestions\(code\)/);
  const tab = fs.readFileSync(new URL('../src/ui/coding/flaggedTab.js', import.meta.url), 'utf8');
  assert.match(tab, /ws\.findCloseToCode\(code\)/, 'the Suggestions tab searches from the definition');
  assert.match(ws, /Searched for answers close in meaning to the code/);
});
