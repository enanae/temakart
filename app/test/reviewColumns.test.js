// Guidelines round, 8 Dec 2026 (double diamond round 2 lock, direction 1):
// Reviewing themes shows every theme as a column and lists the themes in
// the list of steps, the one that needs you most first. The "Theme"
// dropdown, Next theme and the Move dropdown on every answer are gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { reviewThings } from '../src/ui/coding/reviewTab.js';

const source = fs.readFileSync(new URL('../src/ui/coding/reviewTab.js', import.meta.url), 'utf8');

test('no theme dropdown, Next theme or Move dropdown in Reviewing themes', () => {
  assert.doesNotMatch(source, /id="reviewTheme"|id="reviewNext"|<select/);
});

test('the themes that need you most come first, finished ones last', () => {
  const themes = [{ id: 'a', codes: ['x'] }, { id: 'b', codes: ['y'] }, { id: 'c', codes: ['z'] }];
  const coded = { 1: ['x'], 2: ['x'], 3: ['y'], 4: ['y'], 5: ['z'] };
  const ws = {
    order: [0, 1, 2, 3, 4],
    answers: [1, 2, 3, 4, 5].map((id) => ({ id })),
    project: {
      checkedIn: (id) => new Set(({ a: [1, 2], b: [3] })[id] ?? []),
      codes: { codesOf: (id) => coded[id] ?? [] },
      categories: { top: themes, allCodes: (c) => c.codes },
    },
  };
  assert.deepEqual(reviewThings(ws).map((t) => [t.id, t.checked, t.total]), [['c', 0, 1], ['b', 1, 2], ['a', 2, 2]]);
});

// Round 19 (9 Dec): on a full project every column open was 350 words and
// 24 presses in view. One theme is checked at a time (Braun and Clarke,
// level 1); the others keep name and counts and stay places to move to.
test('every theme is a tile in view; only the theme in focus lists its answers', () => {
  assert.match(source, /data-open-col=/);
  assert.match(source, /panelHtml\(ws, memoTheme, g\)/);
  assert.doesNotMatch(source, /data-memo-theme/);
});
