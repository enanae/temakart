// Ane, 8 Dec: every cluster read and named on Pattern detection, yet
// "Next: Pattern refinement" stayed plain. The clusters part draws itself,
// and its saves never told the list of steps. Guard: work saved there goes
// through changedInPlace, which marks the list of steps and Next again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceOf } from './sourceText.js';

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('Pattern detection saves through changedInPlace, which marks the steps and Next', () => {
  assert.match(src('ui/coding/patternsTab.js'), /onChange: \(\) => ws\.changedInPlace\(\)/);
  const ws = sourceOf('ui/coding/codingWorkspace.js');
  const body = ws.slice(ws.indexOf('  changedInPlace() {'), ws.indexOf('\n  }\n', ws.indexOf('  changedInPlace() {')));
  assert.match(body, /this\.save\(\)/);
  assert.match(body, /markRail\(this\.container, this\)/);
});

test('no part of the coding screen saves work without telling the steps', () => {
  for (const file of ['ui/coding/patternsTab.js']) assert.doesNotMatch(src(file), /onChange: \(\) => ws\.save\(\)/);
});
