// Two-week plan C6: keys and screen reader on the boards. Measured with
// axe-core (WCAG 2.1 A and AA, scripts/routes.mjs AXE=1) and a keys-only
// pass on filled projects; these guard what that pass fixed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (file) => fs.readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');

test('an interview that scrolls in its box can be reached with Tab', () => {
  assert.match(read('ui/coding/familiariseTab.js'), /<article class="box famInterview" aria-labelledby="famWho" tabindex="0">/);
});

test('Side by side: every row of the table holds only cells, the record line too', () => {
  const src = read('ui/coding/categoriesTab.js');
  assert.match(src, /role="columnheader" class="srOnly">What you did</);
  assert.match(src, /<div class="sbsRecord" role="cell">/);
  assert.match(src, /sbsSame" role="cell"/);
});

test('report tables that may scroll sideways are named regions with a Tab stop', () => {
  for (const file of ['ui/reportMain.js', 'ui/reportProducts.js']) {
    for (const [, attrs] of read(file).matchAll(/<div class="satTable([^>]*)>/g)) assert.match(attrs, /tabindex="0" role="region" aria-label="/, `${file}: ${attrs}`);
  }
});

test('the column check leaves room above and below a focused control for the sticky heading and bar', () => {
  assert.match(read('styles.css'), /html:has\(\.columns \.colsLayout\)\{scroll-padding:56px 0 88px\}/);
});
