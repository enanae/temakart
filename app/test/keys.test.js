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

test('W goes to the memo field in view, else to the button on the thing, else to Memos', async () => {
  const { watchAppKeys } = await import('../src/ui/keys.js');
  let handler;
  const pressed = [];
  const part = (name, shown = true) => ({ getClientRects: () => (shown ? [1] : []), click: () => pressed.push(name), focus: () => pressed.push(`${name} field`) });
  const screen = {}; // what each selector finds
  const find = (selector) => Object.entries(screen).filter(([has]) => selector.includes(has)).flatMap(([, parts]) => parts);
  watchAppKeys({ addEventListener: (_, f) => { handler = f; }, querySelectorAll: find });
  const w = () => {
    const event = { key: 'w', target: { closest: () => null }, getModifierState: () => false, preventDefault() { this.prevented = true; } };
    handler(event);
    return Boolean(event.prevented);
  };
  assert.equal(w(), false, 'no memo here: the key is left alone');
  screen['#memosToggle'] = [part('Memos')];
  assert.ok(w());
  screen['[data-memo-open]'] = [part('hidden', false), part('on the answer')];
  w();
  screen['#memoText'] = [part('hidden', false)];
  w();
  screen['#interviewMemo'] = [part('interview')];
  w();
  assert.deepEqual(pressed, ['Memos', 'on the answer', 'on the answer', 'interview field']);
});

test('single-letter keys can be turned off (WCAG 2.1.4); Space, Enter and Delete still work', async () => {
  const store = new Map();
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const { setLetterKeys, letterKeysOn } = await import('../src/ui/keys.js');
  setLetterKeys(false);
  assert.equal(letterKeysOn(), false);
  assert.equal(meaningOf(press('y')), null);
  assert.equal(meaningOf(press('3')), null);
  assert.equal(meaningOf(press('Delete')).meaning, 'remove');
  assert.equal(meaningOf(press(' ')).meaning, 'tick');
  setLetterKeys(true);
  assert.equal(meaningOf(press('y')).meaning, 'yes');
  delete globalThis.localStorage;
});

test('the palette finds lines by every word typed, in any order and case', async () => {
  const { matching, TITLE } = await import('../src/ui/palette.js');
  const lines = { actions: [{ name: 'Write a memo' }, { name: 'Next answer' }], steps: [{ name: '3. Focused coding' }], codes: [{ name: 'working together' }], settings: [] };
  assert.deepEqual(matching(lines, 'memo').actions.map((l) => l.name), ['Write a memo']);
  assert.deepEqual(matching(lines, 'TOGETHER work').codes.map((l) => l.name), ['working together']);
  assert.equal(matching(lines, '').steps.length, 1, 'nothing typed: everything');
  assert.equal(matching({ ...lines, keys: [{ name: 'J and K move through the lines' }] }, 'keys').keys.length, 1, 'a group by its name');
  assert.equal(TITLE, 'Search for a step, code or action');
});

test('with single-letter keys off, no screen hears a letter outside a text field', async () => {
  const store = new Map([['temakart-letter-keys', 'off']]);
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const { stopsLetter } = await import('../src/ui/keys.js');
  assert.equal(stopsLetter(press('j')), true);
  assert.equal(stopsLetter(press('j', { target: on('input') })), false, 'typing still types');
  assert.equal(stopsLetter(press('k', { ctrlKey: true })), false, 'Ctrl+K still opens the palette');
  assert.equal(stopsLetter(press('Enter')), false);
  store.clear();
  assert.equal(stopsLetter(press('j')), false);
  delete globalThis.localStorage;
});

test('Cmd+K opens the search on a Mac, Ctrl+K elsewhere; Ctrl+K in a Mac text field keeps its own meaning', async () => {
  const { paletteChord } = await import('../src/ui/palette.js');
  assert.equal(paletteChord({ key: 'k', metaKey: true }, true), true);
  assert.equal(paletteChord({ key: 'k', ctrlKey: true }, true), false, 'Mac: Ctrl+K deletes to the end of the line');
  assert.equal(paletteChord({ key: 'K', ctrlKey: true }, false), true);
  assert.equal(paletteChord({ key: 'k', ctrlKey: true, altKey: true }, false), false, 'AltGr+K is a character');
});

test('C goes to the code field on the coding screen too, with or without a part chosen (Lane C, C7)', async () => {
  const { codingScreen, madeUp, key } = await import('./lib/screen.js');
  const { $ } = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding' });
  $('.quote').focus();
  key('c', $('.quote'));
  assert.equal(document.activeElement.id, 'codeField');
});
