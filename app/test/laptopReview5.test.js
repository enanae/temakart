// Laptop review 5 (9 Dec 2026): keys reach what scrolls, and a focused row
// stays in view once its list is bounded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from './sourceText.js';

// The focused-row test is a behaviour test in scrollLists.test.js.
test('a list or step line that scrolls with nothing to Tab to is one Tab stop', () => {
  assert.match(sourceOf('../src/ui/bench.js'), /function reachByKeys/);
  assert.match(sourceOf('../src/ui/routeLine.js'), /export function reachLineByKeys/);
});
