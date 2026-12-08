// Design round 37 (7 Dec): one rule for how buttons look. Colour says what a
// button does; a full fill means "your next move" (one per view, chosen by
// ui/mainMove.js); open and selected are a light-blue wash; the ink ring is
// keyboard focus only; codes on an answer are flat grey tags.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { MAIN_MOVES, TYPED, pickMainMove } from '../src/ui/mainMove.js';

const css = fs.readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const rule = (selector) => css.split('\n').find((line) => line.startsWith(selector)) ?? '';

test('coloured buttons wear a wash of their colour unless they are the main move', () => {
  assert.match(rule('.btn:is(.go,.make,.show,.decide){'), /color-mix\(in srgb,var\(--c\) var\(--wash\),var\(--paper\)\)/);
  assert.match(rule('.btn.main.go{'), /background:var\(--dblue\)/);
  assert.match(rule('.btn.main:is(.make,.decide){'), /background:var\(--c\)/);
  for (const kind of ['go', 'make', 'show', 'decide']) assert.doesNotMatch(css, new RegExp(`\\.btn\\.${kind}\\{background:var\\(--`), `.btn.${kind} is filled for every button again`);
});

test('the ink ring means focus only: open and selected never draw one', () => {
  assert.doesNotMatch(css, /inset 0 0 0 2px var\(--ink\)/);
  assert.match(rule('.btn:is(.on,[aria-expanded="true"]):not(.main){'), /--lblue\) 45%/);
  assert.match(rule('.seg button.on,.pageTab[aria-current="page"]{'), /box-shadow:0 1px 2px/);
  assert.doesNotMatch(rule('.seg button.on,.pageTab[aria-current="page"]{'), /border-color:var\(--ink\)/);
});

test('codes on an answer are flat grey tags, not buttons', () => {
  assert.match(css, /#answerCodes \.code,span\.code\{min-height:28px;padding:0 9px;background:#eeeef0\}/);
  assert.match(css, /#answerCodes \.code:not\(\.fromSuggestion\),span\.code\{border:0\}/, 'a code applied from a suggestion keeps its dashed edge');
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
  const field = (value) => ({ type: 'textarea', value });
  const submit = (value) => ({ disabled: false, closest: () => null, getClientRects: () => [1], form: { querySelectorAll: () => [field(value)] } });
  const next = { disabled: false, closest: () => null, getClientRects: () => [1] };
  const root = (value) => ({ querySelectorAll: (sel) => (sel === TYPED ? [submit(value)] : sel === '#famNext' ? [next] : []) });
  assert.equal(pickMainMove(root('')), next);
  assert.notEqual(pickMainMove(root('a first idea')), next);
});
