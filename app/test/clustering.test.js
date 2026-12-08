import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kmeans, agglomerative, hdbscan, adjustedRand, clusterWithCheck, groupsOf } from '../src/core/clustering.js';
import { classicalScaling, tsne } from '../src/core/otherLayouts.js';
import { typicalWordsOf } from '../src/core/clusterWords.js';
import { seeded } from '../src/core/wholeLayout.js';
import { settingsOfRun, stabilityWords, startCodeFrom } from '../src/core/computerTools.js';
import { Project } from '../src/core/project.js';

// Three clear groups of 40 unit vectors in 12 dimensions.
function blobs(seed = 1) {
  const random = seeded(seed);
  const vectors = [];
  const truth = [];
  for (let c = 0; c < 3; c++) {
    for (let i = 0; i < 40; i++) {
      const v = Array.from({ length: 12 }, (_, d) => (d === c * 4 ? 1 : 0) + (random() - 0.5) * 0.3);
      const length = Math.hypot(...v);
      vectors.push(v.map((x) => x / length));
      truth.push(c);
    }
  }
  return { vectors, truth };
}

test('k-means, agglomerative clustering and HDBSCAN find three clear groups', () => {
  const { vectors, truth } = blobs();
  assert.equal(adjustedRand(kmeans(vectors, 3, 42), truth), 1);
  assert.equal(adjustedRand(agglomerative(vectors, 3), truth), 1);
  assert.ok(adjustedRand(hdbscan(vectors, { minClusterSize: 5 }), truth) > 0.95);
});

test('the same seed gives the same clusters twice', () => {
  const { vectors } = blobs(2);
  assert.deepEqual(kmeans(vectors, 5, 7), kmeans(vectors, 5, 7));
  const a = clusterWithCheck(vectors, { method: 'hdbscan', k: 0, seed: 3 });
  const b = clusterWithCheck(vectors, { method: 'hdbscan', k: 0, seed: 3 });
  assert.deepEqual(a.labels, b.labels);
});

test('the adjusted Rand index is 1 for the same clusters under other numbers, about 0 for chance', () => {
  assert.equal(adjustedRand([0, 0, 1, 1, 2, 2], [5, 5, 3, 3, 9, 9]), 1);
  const random = seeded(4);
  const a = Array.from({ length: 2000 }, () => Math.floor(random() * 5));
  const b = Array.from({ length: 2000 }, () => Math.floor(random() * 5));
  assert.ok(Math.abs(adjustedRand(a, b)) < 0.02);
});

test('the stability check says in words how many clusters stayed', () => {
  const { vectors } = blobs(3);
  const run = { ...clusterWithCheck(vectors, { method: 'kmeans', k: 3, seed: 42 }), settings: { method: 'kmeans', k: 3, seed: 42 }, unit: 'answer', model: { id: 'm', version: 'v' } };
  assert.equal(stabilityWords(run), `Running again with another seed, 3 of 3 clusters stayed mostly the same, and ${vectors.length} of ${vectors.length} answers stayed in the same cluster (adjusted Rand index 1.00).`);
  assert.equal(settingsOfRun(run), 'k-means, k = 3, whole answers, seed 42, embeddings of m (version v)');
});

test('groups come largest first, and items in no group are left out', () => {
  const { groups, labels } = groupsOf([1, 1, -1, 0, 1]);
  assert.deepEqual(groups.map((g) => g.indexes), [[0, 1, 4], [3]]);
  assert.deepEqual(labels, [0, 0, -1, 1, 0]);
});

test('classical scaling and t-SNE keep the three groups apart', () => {
  const { vectors } = blobs(5);
  for (const positions of [classicalScaling(vectors), tsne(vectors)]) {
    const centre = (c) => [0, 1].map((d) => vectors.slice(c * 40, c * 40 + 40).reduce((s, _, i) => s + positions[2 * (c * 40 + i) + d], 0) / 40);
    const [a, b] = [centre(0), centre(1)];
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.1);
  }
});

test('typical words leave out stop words and words only one student used', () => {
  const items = [
    { text: 'Jeg lærte mye om samarbeid', personId: 'a' },
    { text: 'samarbeid var vanskelig', personId: 'b' },
    { text: 'Labben og målinger', personId: 'c' },
    { text: 'målinger i labben', personId: 'd' },
  ];
  const words = typicalWordsOf(items, [{ indexes: [0, 1] }, { indexes: [2, 3] }], { stopWords: new Set(['og', 'i', 'jeg', 'var', 'om']) });
  assert.deepEqual(words, [['samarbeid'], ['labben', 'målinger']]);
});

test('a word spread evenly over every cluster is not typical of any (round 5, S11)', () => {
  const items = [
    { text: 'fikk samarbeid', personId: 'a' },
    { text: 'fikk samarbeid', personId: 'b' },
    { text: 'fikk labben', personId: 'c' },
    { text: 'fikk labben', personId: 'd' },
  ];
  const words = typicalWordsOf(items, [{ indexes: [0, 1] }, { indexes: [2, 3] }]);
  assert.deepEqual(words, [['samarbeid'], ['labben']]);
});

test('a code made from a cluster says where it came from', () => {
  const project = new Project();
  const code = startCodeFrom(project, ' Samarbeid ', 'cluster 2 of 8, k-means');
  assert.equal(code, 'Samarbeid');
  assert.equal(project.codeCards.of('Samarbeid').origin, 'cluster 2 of 8, k-means');
  assert.throws(() => startCodeFrom(project, '  ', 'x'), /name/);
  assert.match(project.history.about('computer')[0].text, /Started the code “Samarbeid” from a computer suggestion/);
});
