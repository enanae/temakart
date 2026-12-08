// Design round 30 part 1: clusters and topics as groups to read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GROUP_KINDS, defaultSettings, keptRunOf, runToKeep, shownGroups, typicalOrder, randomPick, readLine, stableLine, stayedOf, SWEEP_KS, hasNumber, mostStable, sweepRow, sweepTrailLine } from '../src/core/groupRuns.js';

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
  assert.equal(stableLine(run, 'cluster'), '2 of 3 clusters stable on a rerun with the next random seed (adjusted Rand index 0.50).');
});

// Design round 42: stability in answers, and which answers moved.
test('a run with the rerun kept says how many answers stayed, per cluster and in all', () => {
  const kept = { ...run, check: { ...run.check, again: [0, 0, 1, 1, 2, 2, -1] } };
  const s = stayedOf(kept);
  assert.deepEqual(s.byK.map((g) => [g.stayed, g.total]), [[2, 3], [2, 2], [1, 1]]);
  assert.deepEqual(s.byK[0].moved, [4]);
  assert.deepEqual([s.stayed, s.total], [5, 6]);
  assert.equal(stableLine(kept, 'cluster'), 'On a rerun with the next random seed, 5 of 6 answers in clusters stayed in the same cluster.');
  assert.equal(stayedOf(run), null);
  // An answer in no cluster on the rerun has moved.
  assert.deepEqual(stayedOf({ ...run, labels: [0, 0, 0], check: { ...run.check, again: [3, 3, -1] } }).byK[0].moved, [2]);
});

// Design round 32: stable on a rerun, by number of clusters.
test('the most stable number is the largest share of stable groups, then the higher index, then fewer groups', () => {
  const sweep = [
    { k: 3, same: 2, n: 3, ari: 0.42 }, { k: 4, same: 0, n: 4, ari: 0.26 }, { k: 7, same: 6, n: 7, ari: 0.55 },
    { k: 8, same: 3, n: 8, ari: 0.31 }, { k: 10, same: 6, n: 10, ari: 0.5 },
  ];
  assert.equal(mostStable(sweep), 7);
  assert.equal(mostStable([{ k: 6, same: 3, n: 6, ari: 0.5 }, { k: 4, same: 2, n: 4, ari: 0.5 }, { k: 8, same: 4, n: 8, ari: 0.6 }]), 8);
  assert.equal(mostStable([{ k: 6, same: 3, n: 6, ari: 0.5 }, { k: 4, same: 2, n: 4, ari: 0.5 }]), 4);
  assert.equal(mostStable([]), null);
  assert.equal(hasNumber('hdbscan'), false);
  assert.equal(hasNumber('kmeans'), true);
  assert.deepEqual(SWEEP_KS, [3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('the comparison is one audit-trail line and is kept with the run', () => {
  const sweep = [{ k: 3, same: 2, n: 3, ari: 0.4 }, { k: 4, same: 1, n: 4, ari: 0.2 }];
  assert.equal(sweepTrailLine(sweep, 3, 'cluster', true), 'Numbers of clusters 3 to 4 compared, clusters stable on a rerun: 3: 2 of 3, 4: 1 of 4. 3 kept (the most stable).');
  assert.match(sweepTrailLine(sweep, 4, 'topic', false), /4 kept \(chosen\)\.$/);
  const kept = runToKeep('cluster', { settings: { method: 'kmeans', k: 3, seed: 42 }, unit: 'answer', labels: [0, 1], check: { by: 'seed', ari: 1, matches: [1, 1], same: 2 }, sweep, picked: true });
  const back = keptRunOf(JSON.parse(JSON.stringify(kept)));
  assert.deepEqual(back.sweep, sweep);
  assert.equal(back.picked, true);
  assert.equal(keptRunOf({ ...kept, sweep: undefined, picked: undefined }).sweep, null);
  assert.equal(sweepRow(5, { check: { same: 2, matches: [1, 1, 0, 0, 1], ari: 0.3 } }).n, 5);
});
