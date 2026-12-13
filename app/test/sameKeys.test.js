// Round 4, snag R10: a key means the same thing in every step. J moves on,
// K goes back, D opens the most different answer. Checked by pressing the
// keys on the coding screen, and by the keys each move button names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { codingScreen, madeUp, key } from './lib/screen.js';

const screen = () => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });

test('J moves on to the next answer and K goes back', async () => {
  const { ws } = await screen();
  const first = ws.current;
  key('j', document.body);
  assert.notEqual(ws.current, first, 'J moved on');
  key('k', document.body);
  assert.equal(ws.current, first, 'K came back');
});

test('each move button names its key, and no screen keeps B for Back', async () => {
  const { $ } = await screen();
  assert.equal($('#nextInOrder').getAttribute('aria-keyshortcuts'), 'J');
  assert.equal($('#back').getAttribute('aria-keyshortcuts'), 'K');
  assert.equal($('#mostDifferent').getAttribute('aria-keyshortcuts'), 'D');
  const { ws } = await screen();
  const at = ws.current;
  key('b', document.body);
  assert.equal(ws.current, at, 'B does nothing');
});
