// Design round 42 (8 Dec 2026): the first hour as one path. Guards for the
// four shared changes: the data's shape open on the column check, key
// letters only once the keyboard is in use, Replace previews its
// placeholder, Overview in the list of steps on a laptop.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { keyboardInUse } from '../src/ui/keysInUse.js';
import { Deidentification } from '../src/core/deidentify.js';

const read = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('the shape of the data is open on the column check, not folded', () => {
  assert.match(read('ui/columnsScreen.js'), /shapeHtml\(dataShape\(answers\)/);
  assert.doesNotMatch(read('ui/dataShapeView.js'), /<details/);
});

test('key letters wait for the keyboard', () => {
  const page = { closest: () => null };
  globalThis.Element ??= class {};
  assert.equal(keyboardInUse({ key: 'Tab', target: page }), true);
  assert.equal(keyboardInUse({ key: 'ArrowDown', target: page }), true);
  assert.equal(keyboardInUse({ key: 'j', target: page }), true);
  assert.equal(keyboardInUse({ key: 'c', ctrlKey: true, target: page }), false, 'copy is not a key move');
  assert.match(read('styles.css'), /body:not\(\.keysInUse\) :is\(\.keyHint,\.keyLine,\.btn kbd,\.keysOnly\)\{display:none\}/);
});

test('Replace previews the placeholder without replacing', () => {
  const deid = Deidentification.fromJSON({});
  const row = { key: 'kari', kind: 'person', word: 'Kari', reasons: ['name'], places: [] };
  assert.equal(deid.previewLabel(row, 'S1'), '[person 1]');
  assert.equal(deid.isReplaced('kari'), false);
});

test('Overview is the first project button in the list on a laptop', () => {
  assert.match(read('ui/frameRail.js'), /if \(inRail && overview\.parentElement !== buttons\) buttons\.prepend\(overview\);/);
});
