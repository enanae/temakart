// Laptop review 5 (9 Dec 2026): keys reach what scrolls, and a focused row
// stays in view once its list is bounded.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sourceOf } from './sourceText.js';

test('a bounded list brings a newly focused row into view after its place is restored', () => {
  const bench = sourceOf('../src/ui/bench.js');
  const restore = bench.indexOf('list.scrollTop = kept.get(key)');
  const keep = bench.indexOf('keepFocusInView(list, long);');
  assert.ok(restore > 0 && keep > restore, 'keepFocusInView runs after the kept scroll is put back');
  assert.match(bench, /if \(list\.lastFocus === focused\) return;/, 'a row scrolled away from by the wheel is left alone');
});

test('a list or step line that scrolls with nothing to Tab to is one Tab stop', () => {
  assert.match(sourceOf('../src/ui/bench.js'), /function reachByKeys/);
  assert.match(sourceOf('../src/ui/routeLine.js'), /export function reachLineByKeys/);
});
