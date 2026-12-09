// Backlog 9.3 (full route check, phone): nothing on a step is wider than
// the screen. Read sits beside the view switch only while there is room;
// a frequency table's title wraps.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

test('Read goes to the next line beside a long view switch on a phone', () => {
  assert.match(css, /\.viewSlot\.withScope\{flex-wrap:wrap;gap:8px\}/);
  assert.match(css, /\.viewSlot\.withScope \.questionScope\{flex:1 1 140px/);
});

test('a frequency table title wraps on a phone', () => {
  assert.match(css, /@media \(max-width:600px\)\{\.freqTable caption\{white-space:normal\}\}/);
});
