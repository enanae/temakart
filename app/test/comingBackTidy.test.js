// Design round "Coming back tidy" (Lane A, 9 Dec 2026; first hour measured
// again, cause 4): look-alike codes paired with Merge where you code, and
// a plain Remove at the far right of the project card.
import test from 'node:test';
import assert from 'node:assert/strict';
import { lookAlikePairs } from '../src/ui/codeSuggest.js';
import { codingScreen, madeUp, press, settle } from './lib/screen.js';

// Four pairs of codes one typing slip apart, on eight answers.
const SLIPS = [['samarbeid', 'samarbeide'], ['tverrfaglig', 'tverfaglig'], ['motivasjon', 'motivasjonn'], ['læringsutbytte', 'læringsutbyte']];
async function yourCodes() {
  const screen = await codingScreen({ method: { id: 'ta', kind: 'reflexive' }, answers: madeUp(), step: 'Coding',
    setUp: (p) => SLIPS.flat().forEach((code, i) => p.codes.add(`a${i}`, code)) });
  press(screen.$('#side-codes'));
  await settle();
  return screen;
}

test('codes that differ only in case, spaces or hyphens are paired', () => {
  assert.deepEqual(lookAlikePairs(['teamwork', 'own growth', 'Team work']), [['teamwork', 'Team work']]);
  assert.deepEqual(lookAlikePairs(['co-operation', 'cooperation']), [['co-operation', 'cooperation']]);
});

test('one typing slip pairs; short or different codes do not', () => {
  assert.deepEqual(lookAlikePairs(['samarbeid', 'samarbied']), [['samarbeid', 'samarbied']]);
  assert.deepEqual(lookAlikePairs(['time', 'tine', 'own growth', 'growth']), [], 'under 5 letters, one slip is another word');
  assert.deepEqual(lookAlikePairs(['workload', 'teamwork']), []);
});

test('a broader and a narrower code are not offered as duplicates', () => {
  assert.deepEqual(lookAlikePairs(['teamwork', 'teamwork in seminars', 'inner benefit', 'inner benefit in seminars']), []);
  assert.deepEqual(lookAlikePairs(['benefit', 'benefits']), [['benefit', 'benefits']], 'word forms still pair');
});

test('each code is in one pair at most, the closest first', () => {
  const pairs = lookAlikePairs(['teamwork', 'team work', 'teamwrok']);
  assert.equal(pairs.length, 1);
  assert.deepEqual(pairs[0], ['teamwork', 'team work']);
});

test('Merge sits in Your codes and merges only when pressed', async () => {
  const { $, project } = await yourCodes();
  assert.equal(project.codes.names().length, 8, 'nothing merged before a press');
  press($('[data-merge-from="samarbeide"]'));
  await settle();
  assert.ok(!project.codes.names().includes('samarbeide'));
  assert.equal(project.codes.answersWith('samarbeid').length, 2, 'both answers keep the code');
});

test('only the closest few pairs show; the rest wait behind Show N more', async () => {
  const { $, $$ } = await yourCodes();
  const shown = $$('[data-merge-from]').filter((b) => !b.closest('details'));
  assert.equal(shown.length, 6, 'three pairs, two buttons each');
  assert.match($('details.morePairs > summary').textContent, /^Show 1 more$/);
});

test('the person picks which name stays: one button per name, each merging the other into it', async () => {
  const { $$ } = await yourCodes();
  const pair = $$('[data-merge-from]').filter((b) => ['samarbeid', 'samarbeide'].includes(b.dataset.mergeFrom));
  assert.deepEqual(pair.map((b) => [b.dataset.mergeFrom, b.dataset.mergeInto]).sort(), [['samarbeid', 'samarbeide'], ['samarbeide', 'samarbeid']]);
});
