import { test } from 'node:test';
import assert from 'node:assert/strict';
import { topRows, TOP_ROWS } from '../src/ui/topRows.js';

const rows = Array.from({ length: 30 }, (_, i) => ({ id: i, size: i % 7 }));
const size = (row) => row.size;

test('a long list shows the 10 rows the most students have, most first, ties in their own order', () => {
  const top = topRows(rows, size, false);
  assert.equal(top.cut, true);
  assert.equal(top.rows.length, TOP_ROWS);
  assert.deepEqual(top.rows.map((r) => r.id), [6, 13, 20, 27, 5, 12, 19, 26, 4, 11]);
});

test('the chosen row stays in view when it is not among the top 10', () => {
  const top = topRows(rows, size, false, (row) => row.id === 0);
  assert.equal(top.rows.length, TOP_ROWS + 1);
  assert.equal(top.rows.at(-1).id, 0);
});

test('Show all, or a list barely over 10, shows every row', () => {
  assert.equal(topRows(rows, size, true).rows.length, 30);
  assert.equal(topRows(rows.slice(0, TOP_ROWS + 3), size, false).cut, false);
});
