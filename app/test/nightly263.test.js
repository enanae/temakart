// Issue 263 (nightly route check, 9 Dec 2026): two phone screens of
// quantitative content analysis were wider than the phone, which pushed the
// bottom bar (Overview, Next) below the screen. Guards the two fixes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
const phone = css.slice(css.indexOf('.viewSlot.withScope{flex-wrap:nowrap'));

test('on a phone, the choice of answers takes its own line beside the Manual coding | Machine-assisted coding switch', () => {
  assert.match(phone, /\.viewSlot\.withScope:has\(\[data-machineview\]\)\{flex-wrap:wrap\}/);
  assert.match(phone, /\.viewSlot\.withScope:has\(\[data-machineview\]\) \.questionScope\{flex:1 1 100%\}/);
});

test('on a phone, a frequency table caption wraps instead of widening the Report', () => {
  assert.match(phone, /\.freqTables \.freqTable caption\{white-space:normal\}/);
});

test('on a phone, the answers select starts from zero width, so WebKit does not size it by its longest option', () => {
  assert.match(phone, /\.viewSlot\.withScope \.questionScope select\{flex:1 1 0;min-width:0;width:0;/);
});

test('on a phone, the coding row takes the whole line and the answers label clips, so no engine can widen the page', () => {
  assert.match(phone, /\.viewSlot\.withScope\{[^}]*flex:1 1 0;min-width:0\}/);
  assert.match(phone, /\.viewSlot\.withScope \.questionScope\{overflow:hidden;padding:3px;margin:-3px\}/);
});
