// Round 14 (8 Dec 2026): the small-groups warning shared by Compare groups and the report.
import { test } from 'node:test';
import assert from 'node:assert/strict';
// Round 14: the report carries the same warning as Compare groups.
test('one small-groups warning, worded for every group or some', async () => {
  const { smallGroupsWarning, SMALL_GROUP } = await import('../src/core/groups.js');
  const ids = (n, p) => Array.from({ length: n }, (_, i) => `${p}${i}`);
  const a = { students: ids(20, 'a') };
  const b = { students: ids(20, 'b') };
  assert.match(smallGroupsWarning([a, b], new Set(['a1', 'b1'])), /^Every group has under 12/);
  assert.match(smallGroupsWarning([a, b], new Set([...ids(SMALL_GROUP, 'a'), 'b1'])), /^Groups with under 12 students with an answer opened for coding are marked/);
  assert.equal(smallGroupsWarning([a, b], new Set([...ids(SMALL_GROUP, 'a'), ...ids(SMALL_GROUP, 'b')])), '');
});
