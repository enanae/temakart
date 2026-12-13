// Layout stability (Ane, 8 Dec 2026): nothing on the screen moves unless
// the person moved it. The stillness sweep (scripts/stillness.mjs) presses
// every control on every laptop step and measures what moved; the route
// check (scripts/routes.mjs) repeats it for a few presses on every route.
// These tests keep the fixes for the causes the sweep found in place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sourceOf } from './sourceText.js';
import { allCss } from './lib/css.js';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const css = allCss();

test('cause 1: a decision keeps its own frame (pattern check, de-identify, reviewing themes)', () => {
  const flagged = read('ui/coding/flaggedTab.js');
  assert.match(flagged, /decisions, chosen/, 'the decided buttons stay, the chosen one marked');
  const deid = read('ui/deidentifyStep.js');
  assert.match(deid, /data-group-undo/, 'a settled group keeps a button where the decision was');
  assert.match(deid, /: wordList\(group\.rows\);/, 'a settled group lists the same words, so its line keeps its height');
  const review = read('ui/coding/reviewTab.js');
  assert.match(review, /ws\.reviewKept\.set\(/, 'an answer checked with Fits or Borderline stays in its column on this visit');
  assert.match(review, /reviewTiles/, 'every theme is a tile in view: no sideways scroll to keep (plan 2, B1)');
  assert.match(review, /keep\(card, 'out', said\)/, 'an answer whose last code of the theme is taken off stays in place on this visit');
  const things = read('ui/stepThings.js');
  assert.match(things, /things: keepOrder\(ws, things\)/, 'the step list keeps its order while the step is open');
});

test('cause 2: the page does not scroll by itself', () => {
  const fam = read('ui/coding/familiariseTab.js');
  assert.match(fam, /function toTop\(/);
  assert.doesNotMatch(fam, /\.famStep[^\n]*\.scrollIntoView\(\{ block: 'start' \}\)/);
});

test('cause 3: nothing appears above the control just pressed', () => {
  const code = sourceOf('ui/coding/readCodeTab.js');
  assert.ok(code.indexOf('id="newCode"') < code.indexOf('class="codesSlot'), 'the code field comes before the answer\'s codes');
  const cats = read('ui/coding/categoriesTab.js');
  assert.match(cats, /Press codes, then Move here on a /, 'the move line is there before a code is pressed (design round 9 Dec: Move here on each theme)');
  assert.match(css, /\.cmpTop\{[^}]*align-items:start/, 'the view switch stays at the top when the title beside it changes');
});

test('cause 4: a control keeps its size when its state changes', () => {
  assert.match(css, /\.btn\[aria-expanded="true"\]::after\{content:"▾" \/ "";position:absolute/, 'an open button is as wide as a closed one');
  assert.match(css, /\.code\[aria-pressed="true"\]::before\{content:"✓";position:absolute/, 'the tick on a pressed chip does not widen it');
});

test('the unseen codes slot before the first code has the height of one row of codes (flaky route check, 9 Dec)', () => {
  // The slot was marked "empty", which is also the empty-state box
  // (border, 20px padding): unseen, it was 52 px taller than one row, so
  // in the dock held at the window's foot the first code dropped the field.
  const tab = sourceOf('ui/coding/readCodeTab.js');
  const hidden = tab.match(/class="codesSlot\$\{coded \? '' : ' (\w+)'\}"/)?.[1];
  assert.ok(hidden, 'the codes slot marks itself before the first code');
  const rules = (css.match(new RegExp(`[^{}/]*\\.${hidden}\\b[^{}]*\\{`, 'g')) ?? []).map((r) => r.trim());
  assert.deepEqual(rules, [`.codesSlot.${hidden}{`], `only the codes slot's own rule may style .${hidden}`);
});
