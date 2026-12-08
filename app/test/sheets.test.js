// Round 14 (8 Dec 2026): one side sheet at a time, and the page's room for
// it (body.sheetOpen) must match whether a sheet is open.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetOpened, sheetClosed } from '../src/ui/sheets.js';

function fakeBody() {
  const classes = new Set();
  globalThis.document = { body: { classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c) } } };
  return classes;
}
const sheet = () => ({ isConnected: true });

test('opening another sheet closes the one open', () => {
  const classes = fakeBody();
  const a = sheet();
  let aClosed = false;
  const closeA = () => { aClosed = true; sheetClosed(closeA, a); };
  sheetOpened(closeA, a);
  sheetOpened(() => {}, sheet());
  assert.equal(aClosed, true);
  assert.equal(classes.has('sheetOpen'), true);
});

test('the same sheet wired again by a redrawn screen stays open', () => {
  const classes = fakeBody();
  const panel = sheet();
  let closed = 0;
  const first = () => { closed++; sheetClosed(first, panel); };
  sheetOpened(first, panel);
  const second = () => { closed++; sheetClosed(second, panel); };
  sheetOpened(second, panel);
  assert.equal(closed, 0);
  assert.equal(classes.has('sheetOpen'), true);
});

test('closing a sheet through a new close() still gives the room back', () => {
  const classes = fakeBody();
  const panel = sheet();
  sheetOpened(() => {}, panel);
  sheetClosed(() => {}, panel);
  assert.equal(classes.has('sheetOpen'), false);
});
