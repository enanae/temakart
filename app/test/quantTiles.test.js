// Round 17 walk (quantitative): the tiles said "10 values" and nothing
// else; the value whose share differs most between groups now says where
// to look, with groups under 5 students read left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { widestGap } from '../src/ui/coding/variablesView.js';

test('the value whose share differs most between groups is named', () => {
  const rows = [{ label: 'teamwork', counts: [5, 6] }, { label: 'role confusion', counts: [1, 9] }];
  assert.equal(widestGap(rows, [10, 10]), 'role confusion');
});

test('groups under 5 students read do not decide it, and no gap names nothing', () => {
  const rows = [{ label: 'a', counts: [4, 5, 0] }, { label: 'b', counts: [0, 0, 3] }];
  assert.equal(widestGap(rows, [10, 10, 3]), 'a');
  assert.equal(widestGap([{ label: 'same', counts: [5, 5] }], [10, 10]), null);
});
