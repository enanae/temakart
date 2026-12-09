// D3, design round 76: one table of key meanings, the same on every screen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MEANINGS, meaningOf, keyHandler, kbd } from '../src/ui/keys.js';

const on = (tag) => ({ closest: (selector) => (selector.split(',').some((s) => s.trim().startsWith(tag)) ? {} : null) });
const press = (key, more = {}) => ({ key, target: on('div'), getModifierState: () => false, preventDefault() { this.prevented = true; }, ...more });

test('every key has one meaning', () => {
  const letters = Object.keys(MEANINGS).map((k) => (k.length === 1 ? k.toLowerCase() : k));
  assert.equal(new Set(letters).size, letters.length);
  assert.equal(MEANINGS.y, 'yes');
  assert.equal(MEANINGS.n, 'no');
  assert.equal(MEANINGS.Delete, 'remove');
  assert.ok(!('f' in MEANINGS), 'fits is Y, not F');
  assert.ok(!('u' in MEANINGS) && !('a' in MEANINGS), 'rare letters with a button in reach are gone');
});

test('letters act outside text fields only, upper or lower case', () => {
  assert.equal(meaningOf(press('Y')).meaning, 'yes');
  assert.equal(meaningOf(press('y', { target: on('input') })), null);
  assert.equal(meaningOf(press('y', { target: on('textarea') })), null);
});

test('Ctrl, Cmd and Alt belong to the browser, but AltGr gets through', () => {
  assert.equal(meaningOf(press('y', { ctrlKey: true })), null);
  assert.equal(meaningOf(press('y', { metaKey: true })), null);
  const altGr = press('0', { ctrlKey: true, altKey: true, getModifierState: (m) => m === 'AltGraph' });
  assert.equal(meaningOf(altGr).meaning, 'nonAnswer');
});

test('digits are the Nth choice', () => {
  assert.deepEqual(meaningOf(press('3')), { meaning: 'choice', n: 3 });
});

test('Enter and Space on a focused button press the button, not the key meaning', () => {
  assert.equal(meaningOf(press('Enter', { target: on('button') })), null);
  assert.equal(meaningOf(press(' ', { target: on('button') })), null);
  assert.equal(meaningOf(press(' ')).meaning, 'tick');
});

test('a screen offers the meanings it has; other keys pass through', () => {
  const done = [];
  const handle = keyHandler({ yes: () => done.push('yes'), choice: (_, n) => done.push(n), no: () => false });
  const y = press('y'); handle(y);
  const two = press('2'); handle(two);
  const n = press('n'); handle(n);
  const j = press('j'); handle(j);
  assert.deepEqual(done, ['yes', 2]);
  assert.ok(y.prevented && two.prevented);
  assert.ok(!n.prevented, 'an action returning false leaves the key alone');
  assert.ok(!j.prevented, 'not offered here');
});

test('the key on a button is hidden from screen readers, so its name stays the same', () => {
  assert.equal(kbd('Y'), '<kbd class="keyHint" aria-hidden="true">Y</kbd>');
  assert.match(kbd('Delete'), />⌫</);
  assert.match(kbd('Backspace'), />⌫</);
});

test('keys shown once the keyboard is used stay shown on the next visit, and focus names the key', async () => {
  const { watchKeys } = await import('../src/ui/keysInUse.js');
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const page = () => {
    const classes = new Set();
    const listeners = {};
    return { body: { classList: { add: (c) => classes.add(c), contains: (c) => classes.has(c) } }, addEventListener: (t, f) => { listeners[t] = f; }, listeners, classes };
  };
  const first = page();
  watchKeys(first, storage);
  assert.ok(!first.classes.has('keysInUse'));
  first.listeners.keydown({ key: 'Tab' });
  assert.ok(first.classes.has('keysInUse'));
  const next = page(); // a new tab, another day
  watchKeys(next, storage);
  assert.ok(next.classes.has('keysInUse'));
  const button = { title: '', querySelector: () => ({ textContent: ' J ' }) };
  next.listeners.focusin({ target: { closest: () => button } });
  assert.equal(button.title, 'Key: J');
});

test('W opens the memo of the screen, whatever the screen', async () => {
  const { watchAppKeys } = await import('../src/ui/keys.js');
  let handler;
  const clicked = [];
  const hidden = { getClientRects: () => [], click: () => clicked.push('hidden') };
  const memo = { getClientRects: () => [1], click: () => clicked.push('memo') };
  const doc = { addEventListener: (_, f) => { handler = f; }, querySelectorAll: () => [hidden, memo] };
  watchAppKeys(doc);
  const w = { key: 'w', target: { closest: () => null }, getModifierState: () => false, preventDefault() { this.prevented = true; } };
  handler(w);
  assert.deepEqual(clicked, ['memo']);
  assert.ok(w.prevented);
  doc.querySelectorAll = () => [];
  const none = { ...w, prevented: false };
  handler(none);
  assert.ok(!none.prevented, 'no memo here: the key is left alone');
});
