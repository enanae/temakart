// Round 17 walk (quantitative): the tiles said "10 values" and nothing
// else; the value whose share differs most between groups now says where
// to look, with groups under 5 students read left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { widestGap, withCodesTogether } from '../src/ui/coding/groupMap.js';

test('the value whose share differs most between groups is named', () => {
  const rows = [{ label: 'teamwork', counts: [5, 6] }, { label: 'role confusion', counts: [1, 9] }];
  assert.equal(widestGap(rows, [10, 10]).label, 'role confusion');
});

test('groups under 5 students read do not decide it, and no gap names nothing', () => {
  const rows = [{ label: 'a', counts: [4, 5, 0] }, { label: 'b', counts: [0, 0, 3] }];
  assert.equal(widestGap(rows, [10, 10, 3]).label, 'a');
  assert.equal(widestGap([{ label: 'same', counts: [5, 5] }], [10, 10]), null);
});

test('codes outside the variables share one map, a code a column', () => {
  const variable = { id: 'v', name: 'Tone', yesNo: false, rows: [], totals: [3, 9] };
  const code = (name, counts) => ({ id: `code:${name}`, name, yesNo: true, rows: [{ label: 'yes', counts }], totals: [20, 30] });
  const maps = withCodesTogether([variable, code('A', [1, 2]), code('B', [0, 4]), code('C', [5, 0])], 65);
  assert.deepEqual(maps.map((m) => m.rows.map((r) => r.label)), [[], ['A', 'B'], ['C']], 'in parts as wide as the page');
  assert.deepEqual(maps[1].rows[1], { id: 'code:B', label: 'B', counts: [0, 4] }, 'a square still opens its own code');
  assert.deepEqual(maps[2].totals, [20, 30]);
  assert.deepEqual(withCodesTogether([variable, code('A', [1, 2])], 65).map((m) => m.id), ['v', 'code:A'], 'one code alone keeps its name');
});
