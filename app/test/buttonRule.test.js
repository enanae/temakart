// Version 1.3: one role, one look. The table of roles stands in
// styles/foundation.css; these tests hold every screen to it. Main is dark
// blue (yellow when you add something of your own), other buttons are white
// with a coloured icon, open is light blue, green is only what is finished.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAIN_MOVES, TYPED, pickMainMove } from '../src/ui/mainMove.js';
import { allCss } from './lib/css.js';

const css = allCss();
const rule = (selector) => css.split('\n').find((line) => line.startsWith(selector)) ?? '';

test('main is filled, other buttons are white, and only adding wears a wash', () => {
  assert.match(rule('.btn:is(.go,.show,.decide){'), /background:var\(--paper\);border-color:var\(--ink\)/);
  assert.match(rule('.btn.make{background'), /color-mix\(in srgb,var\(--c\) \d+%,var\(--paper\)\)/);
  assert.match(rule('.btn.main{'), /background:var\(--dblue\)/);
  assert.match(rule('.btn.main.make{'), /background:var\(--yellow\)/);
  const fills = css.split('\n').filter((line) => /^\s*[^{]*\.btn\.(go|show|decide)(?!\.on)[^{]*\{[^}]*background:(?!none|var\(--paper\)|var\(--panel\))/.test(line) && !/::before|::after/.test(line));
  assert.deepEqual(fills, [], 'a kind of button has a fill of its own again');
});

test('green says finished and nothing else: no button, choice or open thing wears it', () => {
  const green = css.split('\n').filter((line) => /\.(btn|on|chosen|shown|kind|mth|code)\b[^{]*\{[^}]*var\(--(green|done)\)/.test(line));
  assert.deepEqual(green, []);
  assert.doesNotMatch(css, /--picked/);
});

test('an open theme keeps its own colour', () => {
  assert.match(rule('.reviewColName[aria-pressed="true"]'), /var\(--hl/);
  assert.match(rule('.cat > .name > .themeOpen[aria-expanded="true"]'), /var\(--hl/);
});

test('coding the sample is the main move only while it is not finished', () => {
  assert.ok(MAIN_MOVES.includes('#codeSample.go'));
});

test('the ink ring means focus only: open and selected never draw one', () => {
  assert.doesNotMatch(css, /inset 0 0 0 2px var\(--ink\)/);
  assert.match(rule('.btn:is(.on,[aria-expanded="true"]):not(.main){'), /background:var\(--shown\)/);
  assert.match(rule('.seg button.on,.pageTab[aria-current="page"]{'), /box-shadow:0 1px 2px/);
  assert.doesNotMatch(rule('.seg button.on,.pageTab[aria-current="page"]{'), /border-color:var\(--ink\)/);
});

test('a code applied from a suggestion keeps its dashed edge', () => {
  assert.match(css, /\.code\.fromSuggestion\{border:2px dashed var\(--pencil\)/);
});

test('a disabled button never looks like a wash', () => {
  assert.match(css, /\.btn:disabled,\.btn\.main:disabled\{background:var\(--panel\);border-color:var\(--line\);color:var\(--pencil\)/);
});

test('the main move follows the work: a typed code first, the next step last', () => {
  assert.equal(MAIN_MOVES[0], TYPED);
  assert.ok(MAIN_MOVES.indexOf('#nextInOrder.go, #mostDifferent.go') > 0);
  assert.match(MAIN_MOVES.at(-1), /^#nextStep/);
});

test('the route check fails a screen with more than one main move', () => {
  const routes = fs.readFileSync(new URL('../scripts/routes.mjs', import.meta.url), 'utf8');
  assert.match(routes, /main moves .*one full fill per view/);
});

// Round 14: an empty memo field without a placeholder took the fill from
// Next interview on Familiarisation.
test('an empty field never makes its submit button the main move', () => {
  const field = (value, sent) => ({ type: 'textarea', value, dataset: { sent } });
  const submit = (value, sent) => ({ disabled: false, closest: () => null, getClientRects: () => [1], form: { querySelectorAll: () => [field(value, sent)] } });
  const next = { disabled: false, closest: () => null, getClientRects: () => [1] };
  const root = (value, sent) => ({ querySelectorAll: (sel) => (sel === TYPED ? [submit(value, sent)] : sel === '#famNext' ? [next] : []) });
  assert.equal(pickMainMove(root('')), next);
  assert.notEqual(pickMainMove(root('a first idea')), next);
  assert.equal(pickMainMove(root('a search', 'a search')), next, 'text that has been sent is no longer the next move');
  assert.notEqual(pickMainMove(root('another search', 'a search')), next);
});
