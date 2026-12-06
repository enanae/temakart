// Screens over their limits (route check, 6 Dec): fixes that keep them under.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

test('the table of counts per group is one arrow-key group, up and down by a row', () => {
  const src = fs.readFileSync(new URL('../src/ui/coding/compareTab.js', import.meta.url), 'utf8');
  assert.match(src, /<table class="cmp" data-arrows data-columns="\$\{groups\.length\}">/);
  assert.match(src, /class="cellBtn" data-arrow-cell/);
});
