// Expert review leftovers (8 Dec 2026): F3 word test, F10 blind check result.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordTest } from '../src/core/clusterWords.js';
import { checkFit } from '../src/core/patterns.js';

test('F3: a pattern word is counted on answers inside and outside the pattern', () => {
  const items = [
    { text: 'samarbeid med andre fag', personId: 'a' },
    { text: 'samarbeid gir nye ideer', personId: 'b' },
    { text: 'samarbeid er viktig', personId: 'c' },
    { text: 'lite tid til lesing', personId: 'd' },
    { text: 'mye lesing og tid', personId: 'e' },
    { text: 'samarbeid og lesing tar tid', personId: 'f' },
  ];
  const rows = wordTest(items, [0, 1, 2], [3, 4, 5]);
  const row = rows.find((r) => r.word === 'samarbeid');
  assert.deepEqual(row, { word: 'samarbeid', inside: { uses: 3, of: 3 }, outside: { uses: 1, of: 3 } });
});

test('F10: the blind check result splits decisions by inside and outside the pattern', () => {
  const pattern = { answerIds: ['a', 'b', 'c'], checked: { a: true, b: false, x: true, y: false } };
  assert.deepEqual(checkFit(pattern), { inside: { fits: 1, of: 2 }, outside: { fits: 1, of: 2 } });
  assert.deepEqual(checkFit({ answerIds: [] }), { inside: { fits: 0, of: 0 }, outside: { fits: 0, of: 0 } });
});
