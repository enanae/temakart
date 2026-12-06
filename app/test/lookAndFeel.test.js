// Look and feel on a laptop (review, 6 Dec): one focus ring, selects that
// look like the fields beside them, one control height per pointer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('every focus ring is the same 2 px ink line', () => {
  const rings = [...css.matchAll(/:focus-visible[^{]*\{[^}]*outline:([^;}]+)/g)].map((m) => m[1].trim());
  assert.ok(rings.length > 10);
  for (const ring of rings) assert.equal(ring, '2px solid var(--ink)');
});

test('a select is drawn like a field, with the browser’s own list', () => {
  assert.match(css, /select,select\.field\{-webkit-appearance:none;appearance:none;/);
  assert.doesNotMatch(css, /select\{min-height:44px\}/, 'no select sets its own height');
});

test('with a mouse or trackpad, buttons, fields and selects share one height', () => {
  assert.match(css, /@media \(pointer:fine\)\{\s*\.btn,\.field,select,select\.field,\.routeStep\{min-height:40px\}/);
});

test('the page does not jump sideways when a scroll bar appears', () => {
  assert.match(css, /html\{scrollbar-gutter:stable\}/);
});

test('on a laptop the Method panel and Audit trail are a side sheet, each with its own Close', () => {
  assert.match(css, /@media \(min-width:861px\)\{\s*\.sheetClose\{position:sticky;top:0;z-index:1\}\s*\.panelStack > \.projectHistory:not\(\[hidden\]\)\{position:fixed;top:0;right:0;bottom:0;/);
  const bar = fs.readFileSync(new URL('../src/ui/projectBar.js', import.meta.url), 'utf8');
  assert.match(bar, /methodBox\.innerHTML = CLOSE \+/);
  assert.match(bar, /historyBox\.innerHTML = CLOSE \+/);
});

test('a chosen kind looks chosen the way a chosen method does: green', () => {
  assert.match(css, /\.kind\.on\{[^}]*var\(--green\)/);
});

test('small print is on the type scale, not the browser’s “smaller”', () => {
  assert.match(css, /\nsmall\{font-size:var\(--t-foot\)\}/);
});
