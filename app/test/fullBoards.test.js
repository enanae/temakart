// Round 19 (9 Dec 2026): boards over limits on a full project.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('Theoretical sampling: changes open under their own row, no folds per row', () => {
  const source = read('ui/coding/saturationTab.js');
  assert.equal((source.match(/aria-expanded/g) ?? []).length, 1, 'only the table toggle is a fold');
  assert.match(source, /aria-pressed/);
});

test('Counts per category: all students first, groups behind By group', () => {
  const source = read('ui/reportProducts.js');
  assert.match(source, /data-by-group="0"[^>]*>All students/);
  assert.match(source, /data-by-group="1"[^>]*>By group/);
});
