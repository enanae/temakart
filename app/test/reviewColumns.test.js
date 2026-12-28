// Guidelines round, 8 Dec 2026 (double diamond round 2 lock, direction 1):
// Reviewing themes shows every theme as a column and lists the themes in
// the list of steps, the one that needs you most first. The "Theme"
// dropdown, Next theme and the Move dropdown on every answer are gone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reviewThings } from '../src/ui/coding/reviewTab.js';
import { codingScreen, madeUp, twoCategories } from './lib/screen.js';

const reviewing = () => codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Reviewing themes', setUp: twoCategories });

test('no theme dropdown, Next theme or Move dropdown in Reviewing themes', async () => {
  const { $ } = await reviewing();
  assert.equal($('#tabBody select'), null);
  assert.equal($('#reviewTheme'), null);
  assert.equal($('#reviewNext'), null);
});

test('the themes keep the order they have in every other step', () => {
  const themes = [{ id: 'a', name: 'A', codes: ['x'] }, { id: 'b', name: 'B', codes: ['y'] }, { id: 'c', name: 'C', codes: ['z'] }];
  const coded = { 1: ['x'], 2: ['x'], 3: ['y'], 4: ['y'], 5: ['z'] };
  const ws = {
    order: [0, 1, 2, 3, 4],
    answers: [1, 2, 3, 4, 5].map((id) => ({ id })),
    project: {
      countsShown: () => false,
      checkedIn: (id) => new Set(({ a: [1, 2], b: [3] })[id] ?? []),
      codes: { codesOf: (id) => coded[id] ?? [] },
      categories: { top: themes, allCodes: (c) => c.codes },
    },
  };
  assert.deepEqual(reviewThings(ws).map((t) => [t.id, t.checked, t.total]), [['a', 2, 2], ['b', 1, 2], ['c', 0, 1]]);
});

// Backlog 7.8 (28 Dec): with ten themes the same names stood up to three
// times on one screen, and the answers began under the window's edge.
test('one theme is open; every theme is named once in the column beside its answers', async () => {
  const { $, $$ } = await reviewing();
  const names = $$('#tabBody [data-theme-in]');
  assert.deepEqual(names.map((b) => b.querySelector('.columnName').textContent), ['Arbeid', 'Lag']);
  assert.deepEqual(names.map((b) => b.getAttribute('aria-pressed')), ['true', 'false']);
  assert.equal($('.railThings'), null, 'no second list of the themes under the step');
});
