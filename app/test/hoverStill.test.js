// 8 Dec (Ane): pointing at a button must never move it. On De-identify,
// pointing at Replace swapped the example word for its placeholder with
// display, the line rewrapped, the buttons jumped 22 px, the pointer fell
// off Replace, and the swap flickered on and off. A rule that applies on
// :hover may change how things look, never how much room they take.
// (scripts/routes.mjs also points at every button with a real pointer.)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { allCss } from './lib/css.js';

const css = allCss()
  .replace(/\/\*[\s\S]*?\*\//g, '');
const LAYOUT = /(^|;)\s*(display|position|width|height|min-width|min-height|max-width|max-height|margin[a-z-]*|padding[a-z-]*|border(-[a-z]+)?-width|border|font-size|font-weight|letter-spacing|line-height|content|white-space)\s*:/;

function hoverRules() {
  const rules = [];
  for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [, selector, body] = match;
    if (selector.includes(':hover')) rules.push({ selector: selector.trim(), body });
  }
  return rules;
}

test('no rule that applies on :hover changes the room a thing takes', () => {
  const rules = hoverRules();
  assert.ok(rules.length > 10, 'found the hover rules');
  const moving = rules.filter((r) => LAYOUT.test(r.body)).map((r) => `${r.selector}{${r.body.trim()}}`);
  assert.deepEqual(moving, [], 'use colour, outline, filter or visibility on :hover, not layout');
});

test('the Replace preview swaps two copies in one grid cell by visibility', () => {
  assert.match(css, /\.deidSwap\{display:grid\}/);
  assert.match(css, /\.deidSwap > \*\{grid-area:1\/1\}/);
  assert.doesNotMatch(css, /\.deidPreview/);
});

// Round 23 fixes (22 Dec): the first code on an answer adds "answers coded
// …" to the switch over the similar answers. A long code name wrapped the
// switch onto a second row and pushed the list down 30 px.
test('the switch over the similar answers stays on one row, however long the code', () => {
  const css = fs.readFileSync(new URL('../src/styles/reading.css', import.meta.url), 'utf8');
  assert.match(css, /\.centreSwitch \.seg\{[^}]*flex-wrap:nowrap/);
  assert.match(css, /\.nearUnder\.none\{visibility:hidden\}/);
});
