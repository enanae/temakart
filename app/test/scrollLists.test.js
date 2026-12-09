// Design round 73 (Lane D, scrolling inside panes): one rule for every list
// that scrolls inside the page. fitLists bounds it to the window, the wheel
// goes on to the page at its ends (never a trap, PR 219), the place is kept
// while the same list is drawn again, and more below shows as a fade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LONG_LISTS } from '../src/ui/bench.js';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const bench = readFileSync(new URL('../src/ui/bench.js', import.meta.url), 'utf8');

test('Your codes, the coding form and focused answers are bounded like every other long list', () => {
  for (const list of ['.codingForm', '.codeRows', '.focusAnswers']) assert.ok(LONG_LISTS.includes(list), list);
});

test('no list inside the page holds the wheel at its ends', () => {
  for (const rule of css.match(/[^{}]+\{[^}]*overscroll-behavior:contain[^}]*\}/g) ?? []) {
    const selector = rule.slice(0, rule.lastIndexOf('{')).split('{').pop().trim(); // inside an @media too
    assert.match(selector, /projectHistory|helpPanel|kwicPanel|tabBody|\.pane|sheet|Sheet/i, `only sheets over the page may keep the wheel: ${selector}`);
  }
});

test('lists drawn again keep their place and show a fade while more is below', () => {
  assert.match(bench, /kept\.set\(key, list\.scrollTop\); markMore\(list\);/);
  assert.match(css, /\.boundList\.moreBelow::after\{[^}]*position:sticky;bottom:0/);
  assert.match(css, /\.boundList\{[^}]*scroll-padding-bottom:20px/);
});
