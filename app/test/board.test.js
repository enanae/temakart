// Design round 67 (Lane D, dragging): every board of cards in columns moves
// a card one way, with a way by single presses (WCAG 2.2, 2.5.7), and a
// dropped card is only marked where it lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nearestPlace, catchGaps, holdersOf, travelFrom, GAP_REACH } from '../src/ui/board.js';
import { allCss } from './lib/css.js';

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const BOARDS = ['ui/coding/reviewTab.js', 'ui/coding/accountsBoard.js', 'ui/coding/relateTab.js'];

test('every card board is wired by the one board module', () => {
  for (const path of BOARDS) {
    const s = src(path);
    assert.match(s, /wireBoard\(body, \{/, path);
    assert.doesNotMatch(s, /ondragstart|ondragover|ondrop/, `${path} wires dragging itself`);
  }
});

test('the board module picks up by press and Space, and puts down by press and Enter', () => {
  const s = src('ui/board.js');
  for (const event of ["'click'", "'keydown'", "'dragstart'", "'drop'", "'pointerdown'"]) assert.ok(s.includes(event), event);
  assert.match(s, /event\.key === ' '/);
  assert.match(s, /event\.key === 'Enter'/);
  assert.match(s, /event\.key === 'Escape'/);
  assert.match(s, /place\(col, 'hand'\)/);
});

test('a card dropped or pressed where it lands does not travel back', () => {
  const card = {};
  assert.equal(travelFrom('key', card), card);
  assert.equal(travelFrom('hand', card), null);
  for (const path of BOARDS) assert.match(src(path), /from: travelFrom\(how, card\)/, path);
  assert.match(src('ui/coding/categoriesTab.js'), /\{ travel: false \}/);
});

test('one look for lifted and target, taking no room', () => {
  const css = allCss();
  assert.doesNotMatch(css, /\.dragging\{opacity/);
  assert.doesNotMatch(css, /\.cat\.over|\.loose\.over/);
  for (const rule of ['.reviewCol.canTake{outline', '.reviewCol.dropHere,.loose.dropHere,.cat.dropHere{outline', '.reviewCard.lifted,.code.lifted{box-shadow']) assert.ok(css.includes(rule), rule);
});

// Plan 2, D4: two tiles 100 px wide with an 8 px gap between them, as on
// the boards' tile grids.
const tile = (left, top = 0, width = 100, height = 60) => ({ getBoundingClientRect: () => ({ left, top, right: left + width, bottom: top + height, width, height }) });

test('a point in the gap between two places goes to the nearer one; far off goes nowhere', () => {
  const a = tile(0);
  const b = tile(108);
  assert.equal(nearestPlace([a, b], 50, 30), a, 'on a place');
  assert.equal(nearestPlace([a, b], 103, 30), a, 'in the gap, nearer the left');
  assert.equal(nearestPlace([a, b], 106, 30), b, 'in the gap, nearer the right');
  assert.equal(nearestPlace([a, b], 50, 60 + GAP_REACH - 1), a, 'just under a place');
  assert.equal(nearestPlace([a, b], 50, 60 + GAP_REACH + 1), null, 'further than the reach');
  assert.ok(GAP_REACH >= 12, 'the reach covers the widest gap between places (12 px between memo piles)');
});

test('drags over the gaps are caught by the box that holds the places, not over the places themselves', () => {
  const a = tile(0);
  const b = tile(108);
  const handlers = {};
  const holder = { addEventListener: (type, fn) => { handlers[type] = fn; } };
  const seen = [];
  catchGaps([holder], { places: () => [a, b], over: (p) => seen.push(['over', p]), drop: (p) => seen.push(['drop', p]) });
  let prevented = 0;
  const event = (x, onPlace = false) => ({ clientX: x, clientY: 30, target: onPlace ? a : holder, preventDefault: () => { prevented += 1; } });
  handlers.dragover(event(103));
  handlers.drop(event(107));
  handlers.dragover(event(50, true)); // over a place: its own handler takes it
  handlers.drop({ clientX: 104, clientY: 30, target: { form: true }, preventDefault: () => { prevented += 1; } }); // on a form beside the places: never sent anywhere
  handlers.drop(event(400)); // far off: put back as before
  assert.deepEqual(seen, [['over', a], ['drop', b]]);
  assert.equal(prevented, 2);
  assert.deepEqual(holdersOf([{ parentElement: holder }, { parentElement: holder }]), [holder]);
});

test('the codes board catches gaps too, and the memo piles wrap instead of running off the side', () => {
  assert.match(src('ui/coding/categoriesTab.js'), /catchGaps\(/);
  assert.ok(allCss().includes('.reviewBoard.sortBoard{grid-auto-flow:row;grid-template-columns:repeat(auto-fill,minmax(220px,1fr))'));
});

test('while a card is held the tiles stay in sight, and only the holder\'s own empty area counts as a gap', () => {
  const board = src('ui/board.js');
  assert.match(board, /holder\.classList\.add\('holding'\)/);
  assert.match(board, /holder\.classList\.remove\('holding'\)/);
  assert.match(board, /holders\.includes\(event\.target\)/);
  assert.ok(allCss().includes('.reviewTiles.holding{position:sticky;top:0'));
});

test('with a card held, ↓ and ↑ go to the row below or above in a grid of tiles', () => {
  const board = src('ui/board.js');
  assert.match(board, /event\.key === 'ArrowDown' \|\| event\.key === 'ArrowUp'/);
  assert.match(board, /aimRow\(event\.key === 'ArrowDown'\)/);
  assert.match(board, /or the arrow keys then Enter/);
});

// Blind sessions of 28 Dec: 4 of 4 pressed an answer and then a theme's name,
// and the theme opened while the answer stayed where it was. (The press itself
// needs the capture phase, which linkedom does not play.)
test('with an answer held, a press on a theme\u2019s name puts it there before the button opens the theme', () => {
  assert.match(src('ui/board.js'), /if \(nameButton\) col\.addEventListener\('click', [\s\S]*?stopPropagation\(\);[\s\S]*?place\(col, 'hand'\);\n    \}, true\);/);
  assert.match(src('ui/coding/reviewTab.js'), /nameButton: '\[data-theme-in\]'/);
});
