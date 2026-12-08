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

// Review after round 16: a segmented control with many or long options
// wrapped onto two to four lines; a longer choice is a menu.
test('a choice among a few short options is a segmented control, a longer one a menu', async () => {
  const { choicePickHtml } = await import('../src/ui/choicePick.js');
  const few = choicePickHtml({ label: 'Question', attr: 'question', items: [{ value: 'all', text: 'All questions', on: true }, { value: '1', text: 'Question 1' }] });
  assert.match(few, /^<div class="seg" role="group"/);
  assert.match(few, /data-question="1"/);
  const many = choicePickHtml({ label: 'Variable', attr: 'measure', items: ['Working together', 'Learning', 'What it is good for', 'Practicalities', 'Tensions'].map((text, i) => ({ value: `v${i}`, text, on: i === 2 })) });
  assert.match(many, /<select class="field inline" data-measure-menu/);
  assert.match(many, /<option value="v2" selected>What it is good for<\/option>/);
  const long = choicePickHtml({ label: 'Group', attr: 'key-group', items: ['Økonomi og administrasjon', 'Nordisk språk og litteratur'].map((text) => ({ value: text, text })) });
  assert.match(long, /<select/, 'two long options do not fit one line either');
});

test('the tabs beside the answer stay three, so they fit one line', () => {
  const src = fs.readFileSync(new URL('../src/ui/coding/readCodeTab.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /tab\('machine'/, 'machine-assisted coding is a view of the step, not a fourth tab');
  assert.match(src, /\['human', 'Human coding'\], \['machine', 'Machine-assisted coding'\]/);
});

test('a list that is one Tab stop keeps its list role', () => {
  const dir = new URL('../src/ui/', import.meta.url);
  const files = fs.readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.js'));
  for (const f of files) assert.doesNotMatch(fs.readFileSync(new URL(f, dir), 'utf8'), /<(ul|ol)[^>]*role="group"/, f);
});
