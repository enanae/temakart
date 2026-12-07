// Design round 30 part 1: clusters and topics as groups to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUP_KINDS, defaultSettings, keptRunOf, runToKeep, shownGroups, typicalOrder, randomPick, readLine, stableLine } from '../src/core/groupRuns.js';

const run = {
  kind: GROUP_KINDS.CLUSTER,
  settings: { method: 'kmeans', k: 3, seed: 1 },
  unit: 'answer',
  labels: [0, 0, 1, 1, 1, 2, -1],
  check: { by: 'seed', ari: 0.5, same: 2, matches: [0.9, 0.2, 0.8] },
  read: [],
};

test('short answers get GSDMM, longer ones LDA; clustering starts with k-means', () => {
  assert.equal(defaultSettings(GROUP_KINDS.TOPIC, 12).method, 'gsdmm');
  assert.equal(defaultSettings(GROUP_KINDS.TOPIC, 80).method, 'lda');
  assert.equal(defaultSettings(GROUP_KINDS.CLUSTER, 12).method, 'kmeans');
});

test('a kept run survives a save and a reload, and nonsense is dropped', () => {
  const kept = runToKeep(GROUP_KINDS.CLUSTER, { ...run, texts: ['not kept'] });
  assert.equal(kept.texts, undefined);
  assert.deepEqual(keptRunOf(JSON.parse(JSON.stringify(kept))).labels, run.labels);
  assert.equal(keptRunOf({ labels: [1] }), null);
  assert.deepEqual(keptRunOf({ ...run, read: [1, 'x'] }).read, [1]);
});

test('stable groups come first, then by size', () => {
  const groups = shownGroups(run);
  assert.deepEqual(groups.map((g) => g.stable), [true, true, false]);
  assert.ok(groups[0].indexes.length >= groups[1].indexes.length);
});

test('typical answers come first and random ones are other answers, the same each time', () => {
  const vectors = [[1, 0], [0.9, 0.1], [0, 1], [0.95, 0.05]];
  const ordered = typicalOrder([0, 1, 2, 3], { vectors });
  assert.equal(ordered.at(-1), 2);
  const typical = ordered.slice(0, 1);
  const picked = randomPick(ordered, typical, 2, 7);
  assert.equal(picked.length, 2);
  assert.ok(!picked.includes(typical[0]));
  assert.deepEqual(randomPick(ordered, typical, 2, 7), picked);
});

test('lines say how many groups were read and how many held on a rerun', () => {
  assert.equal(readLine({ ...run, read: [0] }), '1 of 3 clusters read');
  assert.equal(stableLine(run, 'cluster'), '2 of 3 clusters stable on a rerun (adjusted Rand index 0.50).');
});
