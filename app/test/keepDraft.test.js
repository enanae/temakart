// Design round 68: the computer's work arriving redraws the screen, and the
// redraw keeps what the person was typing (a code half typed was emptied).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keepDraft } from '../src/ui/keepDraft.js';

globalThis.CSS ??= { escape: (s) => s };

function field(focus, value) {
  return {
    dataset: { focus }, id: '', value, selectionStart: value.length, selectionEnd: value.length,
    matches: () => true, focus() { doc.activeElement = this; }, setSelectionRange(a, b) { this.selectionStart = a; this.selectionEnd = b; },
  };
}
const doc = { activeElement: null, querySelector: () => null, getElementById: () => null };

test('a half-typed code survives the redraw, with its cursor and focus', () => {
  doc.activeElement = field('codeField', 'learning tog');
  doc.activeElement.selectionStart = 3;
  doc.activeElement.selectionEnd = 3;
  const fresh = field('codeField', '');
  keepDraft(() => { doc.activeElement = { matches: () => false }; doc.querySelector = () => fresh; }, doc);
  assert.equal(fresh.value, 'learning tog');
  assert.equal(doc.activeElement, fresh);
  assert.deepEqual([fresh.selectionStart, fresh.selectionEnd], [3, 3]);
});

test('nothing focused: the redraw just runs', () => {
  doc.activeElement = null;
  let ran = false;
  keepDraft(() => { ran = true; }, doc);
  assert.ok(ran);
});

test('the arrival of similar answers goes through keepDraft', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /keepDraft\(\(\) => workspace\.meaningReady\(\)\)/);
});
