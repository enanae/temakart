// Backlog 7.10 (real size): a table wider than its box (14 programmes as
// groups in Codes by group) fades at its right edge while columns are
// hidden there, like a bounded list fades at its bottom (round 73).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { allCss } from './lib/css.js';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const css = allCss();
const bench = read('../src/ui/bench.js');

test('a wide table fades at the right edge', () => {
  assert.match(css, /\.gridWrap\.moreRight\{[^}]*mask-image:linear-gradient\(to left/);
});

test('the mark follows the scroll and goes at the last column', () => {
  assert.match(bench, /classList\.toggle\('moreRight', wrap\.scrollWidth - wrap\.scrollLeft - wrap\.clientWidth > 4\)/);
  assert.match(bench, /matches\?\.\('\.gridWrap'\)\) markMoreRight/);
  assert.match(bench, /querySelectorAll\('\.gridWrap'\)\.forEach\(markMoreRight\)/);
  // marked whether or not the step is fitted to the window (FITTED is off)
  const fit = bench.slice(bench.indexOf('export function fitBench'));
  assert.ok(fit.indexOf('markWideTables(') < fit.indexOf('const on ='));
});

// Backlog 7.1 (real size): in the coding form a long variable name wraps
// beside its chosen value; "no value" keeps its whole width.
test('the chosen value beside a long variable name is never squeezed', () => {
  assert.match(css, /\.formChosen\{flex:none;max-width:45%/);
});
