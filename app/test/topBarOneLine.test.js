// Live walk 2026-12-06: with the Project button in the top bar, the full
// privacy line no longer fits beside the logo below about 1,070 px, and the
// top bar broke into two lines (107 px instead of 53 px on a 1024 px window).
// The short privacy line must take over before that happens.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const FULL_TOP_BAR_NEEDS = 1070;

test('the short privacy line starts before the full top bar stops fitting', () => {
  const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  const query = [...css.matchAll(/@media \(max-width:(\d+)px\)\{([^@]*)/g)].find(([, , body]) => /\.wideOnly\{display:none\}/.test(body));
  assert.ok(query, 'a media query hides the wide privacy text');
  assert.ok(Number(query[1]) >= FULL_TOP_BAR_NEEDS, `short line from ${query[1]} px`);
});
