// Design round "Coming back tidy" (Lane A, 9 Dec 2026; first hour measured
// again, cause 4): look-alike codes paired with Merge where you code, and
// a plain Remove at the far right of the project card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookAlikePairs } from '../src/ui/codeSuggest.js';
import { sourceOf } from './sourceText.js';

test('codes that differ only in case, spaces or hyphens are paired', () => {
  assert.deepEqual(lookAlikePairs(['teamwork', 'own growth', 'Team work']), [['teamwork', 'Team work']]);
  assert.deepEqual(lookAlikePairs(['co-operation', 'cooperation']), [['co-operation', 'cooperation']]);
});

test('one typing slip pairs; short or different codes do not', () => {
  assert.deepEqual(lookAlikePairs(['samarbeid', 'samarbied']), [['samarbeid', 'samarbied']]);
  assert.deepEqual(lookAlikePairs(['time', 'tine', 'own growth', 'growth']), [], 'under 5 letters, one slip is another word');
  assert.deepEqual(lookAlikePairs(['workload', 'teamwork']), []);
});

test('a code narrowed by added words pairs with the plain code', () => {
  assert.deepEqual(lookAlikePairs(['teamwork', 'inner benefit', 'teamwork in seminars', 'inner benefit in seminars']),
    [['teamwork', 'teamwork in seminars'], ['inner benefit', 'inner benefit in seminars']]);
  assert.deepEqual(lookAlikePairs(['team', 'team spirit']), [], 'under 5 letters is too short to say');
  assert.deepEqual(lookAlikePairs(['growth', 'own growth', 'teamworking']), [], 'whole words, added after');
});

test('each code is in one pair at most, the closest first', () => {
  const pairs = lookAlikePairs(['teamwork', 'team work', 'teamwrok']);
  assert.equal(pairs.length, 1);
  assert.deepEqual(pairs[0], ['teamwork', 'team work']);
});

test('Merge sits in Your codes and merges only when pressed', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /pairsHtml\(ws, counts\)/);
  assert.match(src, /\[data-merge-from\]', body\)\) b\.onclick = \(\) => ws\.mergeCode/);
});

test('only the closest few pairs show; the rest wait behind Show N more', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /const PAIRS_SHOWN = 3;/);
  assert.match(src, /<details class="morePairs"[^`]*Show \$\{rest\.length\} more/);
});

test('the person picks which name stays: one button per name, each merging the other into it', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /Merge into<\/span>\$\{keep\(first, second\)\}\$\{keep\(second, first\)\}/);
});
