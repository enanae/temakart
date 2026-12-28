// Design round 73 (Lane D, scrolling inside panes): one rule for every list
// that scrolls inside the page. fitLists bounds it to the window, the wheel
// goes on to the page at its ends (never a trap, PR 219), the place is kept
// while the same list is drawn again, and more below shows as a fade.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LONG_LISTS, fitLists } from '../src/ui/bench.js';
import { allCss } from './lib/css.js';

const css = allCss();


test('Your codes, the coding form and focused answers are bounded like every other long list', () => {
  for (const list of ['.codingForm', '.codeRows', '.focusAnswers']) assert.ok(LONG_LISTS.includes(list), list);
});

test('no list inside the page holds the wheel at its ends', () => {
  for (const rule of css.match(/[^{}]+\{[^}]*overscroll-behavior:contain[^}]*\}/g) ?? []) {
    const selector = rule.slice(0, rule.lastIndexOf('{')).split('{').pop().trim(); // inside an @media too
    assert.match(selector, /projectHistory|helpPanel|kwicPanel|tabBody|\.pane|sheet|Sheet|palette/i, `only sheets over the page may keep the wheel: ${selector}`);
  }
});

// A stand-in for one long list on a laptop window, enough for fitLists.
function laptop() {
  globalThis.matchMedia = () => ({ matches: true });
  globalThis.window = { scrollY: 0, innerHeight: 768 };
  globalThis.location = { hash: '#coding' };
  globalThis.document = { activeElement: null };
}
function codeRows() {
  const classes = new Set();
  const listeners = {};
  return {
    style: {}, dataset: {}, scrollTop: 0, scrollHeight: 2000, clientHeight: 400, nextElementSibling: null,
    firstElementChild: { textContent: 'working together' },
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
    matches: (selector) => selector === '.codeRows:not(.codingForm .codeRows)',
    getClientRects: () => [1], getBoundingClientRect: () => ({ top: 300, bottom: 2300 }),
    querySelector: () => ({}), hasAttribute: () => false, contains: () => false,
    addEventListener: (type, fn) => { listeners[type] = fn; }, listeners,
  };
}
const inside = (list) => ({ querySelectorAll: (selector) => (selector === LONG_LISTS ? [list] : []) });

test('a long list is bounded to the window, keeps its place when drawn again, and fades while more is below', () => {
  laptop();
  const first = codeRows();
  fitLists(inside(first));
  assert.equal(first.style.maxHeight, '444px', '768 - 300 - 24');
  assert.ok(first.classList.contains('boundList'));
  assert.ok(first.classList.contains('moreBelow'));
  first.scrollTop = 1600;
  first.listeners.scroll();
  assert.ok(!first.classList.contains('moreBelow'), 'the end is in view');
  const again = codeRows(); // the same list drawn again
  fitLists(inside(again));
  assert.equal(again.scrollTop, 1600);
});

test('a newly focused row below the edge is brought in once; a row the wheel left alone stays', () => {
  laptop();
  const list = codeRows();
  list.firstElementChild = { textContent: 'another list' }; // no kept place
  list.getBoundingClientRect = () => ({ top: 300, bottom: 744 }); // bounded to 444 px
  const row = { dataset: { focus: 'codeRow-time' }, getBoundingClientRect: () => ({ top: 760, bottom: 796 }) };
  list.contains = () => true;
  globalThis.document.activeElement = row;
  fitLists(inside(list));
  assert.equal(list.scrollTop, 796 - 744 + 20, 'in view, above the fade');
  list.scrollTop = 0; // the person wheels back up
  fitLists(inside(list)); // a redraw with the same focus
  assert.equal(list.scrollTop, 0, 'left where the person put it');
  const again = Object.assign(codeRows(), { firstElementChild: list.firstElementChild, contains: () => true, getBoundingClientRect: list.getBoundingClientRect });
  globalThis.document.activeElement = { ...row }; // the list drawn again, with focus back on the same row
  fitLists(inside(again));
  assert.equal(again.scrollTop, 0, 'also when the list is drawn again');
});

test('the fade sits at the bottom of a bounded list, above its scroll padding', () => {
  assert.match(css, /\.boundList\.moreBelow::after\{[^}]*position:sticky;bottom:0/);
  assert.match(css, /\.boundList\{[^}]*scroll-padding-bottom:20px/);
});
