// Design round 71 (Lane D, the map): the dot a press would pick shows a
// ring under the pointer, and the hand cursor only shows where a press
// picks something.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { drawHover } from '../src/map/mapCanvas.js';

const src = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');

test('no dot under the pointer: nothing is drawn', () => {
  const g = { beginPath() { throw new Error('drew'); } };
  drawHover(g, undefined);
});

test('the reading map rings the dot a press would pick, and sets the cursor by it', () => {
  const s = src('map/readingMap.js');
  assert.match(s, /onpointermove = \(event\) => this\.hoverAt\(event\)/);
  assert.match(s, /cursor = i >= 0 \? 'pointer' : 'default'/);
  assert.match(s, /drawHover\(g, this\.dots\[this\.hover\]\)/);
});

test('the outline map shows the hand only over an outline', () => {
  assert.match(src('map/areaMap.js'), /cursor = k >= 0 \? 'pointer' : 'default'/);
});
