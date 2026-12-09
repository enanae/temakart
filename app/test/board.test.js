// Design round 67 (Lane D, dragging): every board of cards in columns moves
// a card one way, with a way by single presses (WCAG 2.2, 2.5.7), and a
// dropped card is only marked where it lands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
  assert.match(src('ui/coding/reviewTab.js'), /from: how === 'key' \?/);
  assert.match(src('ui/coding/accountsBoard.js'), /from: how === 'key' \?/);
  assert.match(src('ui/coding/relateTab.js'), /from: how === 'key' \?/);
  assert.match(src('ui/coding/categoriesTab.js'), /\{ travel: false \}/);
});

test('one look for lifted and target, taking no room', () => {
  const css = src('styles.css');
  assert.doesNotMatch(css, /\.dragging\{opacity/);
  assert.doesNotMatch(css, /\.cat\.over|\.loose\.over/);
  for (const rule of ['.reviewCol.canTake{outline', '.reviewCol.dropHere,.loose.dropHere,.cat.dropHere{outline', '.reviewCard.lifted,.code.lifted{background']) assert.ok(css.includes(rule), rule);
});
