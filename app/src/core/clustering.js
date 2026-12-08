// Epic H8: clustering of answers (or paragraphs) by their embeddings, and a
// check of how stable the clusters are. Runs in the map worker, so the page
// keeps responding. Every method is seeded, so the same file, model, unit
// and seed give the same clusters again.
//
//   k-means           spherical k-means (cosine), k-means++ start (Arthur
//                     and Vassilvitskii 2007), best of 5 starts
//   agglomerative     average linkage on cosine distance, cut at k clusters,
//                     by the nearest-neighbour chain (Murtagh 1983)
//   BERTopic-style    UMAP to 5 dimensions, then HDBSCAN (Campello, Moulavi
//                     and Sander 2013), as in BERTopic (Grootendorst 2022);
//                     points in no dense region are left out ("noise")
//
// The vectors are unit length, so the dot product is the cosine.
import { UMAP } from 'umap-js';
import { seeded } from './wholeLayout.js';

export const CLUSTER_METHODS = Object.freeze({ KMEANS: 'kmeans', AGGLOMERATIVE: 'agglomerative', HDBSCAN: 'hdbscan' });
export const MAX_AGGLOMERATIVE = 4000; // its distance table grows with n squared
const KMEANS_STARTS = 5;
const KMEANS_ROUNDS = 100;

const dot = (a, b) => {
  let s = 0;
  for (let d = 0; d < a.length; d++) s += a[d] * b[d];
  return s;
};

function normalise(v) {
  const length = Math.sqrt(dot(v, v)) || 1;
  return v.map((x) => x / length);
}

// labels: one cluster number per item, -1 for none. Returns
// [{ indexes }] ordered by size, largest first, and the relabelled labels.
export function groupsOf(labels) {
  const by = new Map();
  labels.forEach((c, i) => { if (c >= 0) { if (!by.has(c)) by.set(c, []); by.get(c).push(i); } });
  const groups = [...by.values()].sort((a, b) => b.length - a.length || a[0] - b[0]).map((indexes) => ({ indexes }));
  const relabelled = new Array(labels.length).fill(-1);
  groups.forEach((g, k) => { for (const i of g.indexes) relabelled[i] = k; });
  return { groups, labels: relabelled };
}

// ---------- k-means ----------

function kmeansOnce(vectors, k, random) {
  const n = vectors.length;
  const centres = [vectors[Math.floor(random() * n)]];
  const best = new Float64Array(n).fill(Infinity);
  while (centres.length < k) {
    const last = centres.at(-1);
    let total = 0;
    for (let i = 0; i < n; i++) {
      best[i] = Math.min(best[i], Math.max(0, 1 - dot(vectors[i], last)));
      total += best[i] ** 2;
    }
    let pick = random() * total;
    let chosen = n - 1;
    for (let i = 0; i < n; i++) { pick -= best[i] ** 2; if (pick <= 0) { chosen = i; break; } }
    centres.push(vectors[chosen]);
  }
  const labels = new Int32Array(n).fill(-1);
  let spread = 0;
  for (let round = 0; round < KMEANS_ROUNDS; round++) {
    let moved = 0;
    spread = 0;
    for (let i = 0; i < n; i++) {
      let at = 0;
      let close = -Infinity;
      for (let c = 0; c < k; c++) {
        const s = dot(vectors[i], centres[c]);
        if (s > close) { close = s; at = c; }
      }
      if (labels[i] !== at) { labels[i] = at; moved++; }
      spread += 1 - close;
    }
    if (!moved) break;
    const sums = Array.from({ length: k }, () => new Float64Array(vectors[0].length));
    const sizes = new Int32Array(k);
    for (let i = 0; i < n; i++) { sizes[labels[i]]++; vectors[i].forEach((x, d) => { sums[labels[i]][d] += x; }); }
    for (let c = 0; c < k; c++) centres[c] = sizes[c] ? normalise(sums[c]) : vectors[Math.floor(random() * n)];
  }
  return { labels: [...labels], spread };
}

export function kmeans(vectors, k, seed) {
  const random = seeded(seed);
  let best = null;
  for (let start = 0; start < KMEANS_STARTS; start++) {
    const run = kmeansOnce(vectors, Math.min(k, vectors.length), random);
    if (!best || run.spread < best.spread) best = run;
  }
  return best.labels;
}

// ---------- agglomerative, average linkage ----------

export function agglomerative(vectors, k) {
  const n = vectors.length;
  if (n > MAX_AGGLOMERATIVE) throw new Error(`Agglomerative clustering is offered for up to ${MAX_AGGLOMERATIVE.toLocaleString('en-GB')} items; this unit has ${n.toLocaleString('en-GB')}. Choose whole answers or k-means.`);
  const distance = new Float32Array(n * n);
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const d = 1 - dot(vectors[i], vectors[j]); distance[i * n + j] = d; distance[j * n + i] = d; }
  const size = new Int32Array(n).fill(1);
  const alive = new Uint8Array(n).fill(1);
  const parent = Array.from({ length: n }, (_, i) => i); // union-find over merges
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  let clusters = n;
  const chain = [];
  while (clusters > Math.max(1, k)) {
    if (!chain.length) chain.push(alive.indexOf(1));
    const a = chain.at(-1);
    let b = -1;
    let close = Infinity;
    for (let j = 0; j < n; j++) {
      if (!alive[j] || j === a) continue;
      const d = distance[a * n + j];
      if (d < close || (d === close && j === chain.at(-2))) { close = d; b = j; }
    }
    if (chain.length > 1 && b === chain.at(-2)) {
      chain.pop(); chain.pop();
      // Merge b into a, with Lance-Williams average linkage.
      for (let j = 0; j < n; j++) {
        if (!alive[j] || j === a || j === b) continue;
        const d = (size[a] * distance[a * n + j] + size[b] * distance[b * n + j]) / (size[a] + size[b]);
        distance[a * n + j] = d; distance[j * n + a] = d;
      }
      size[a] += size[b];
      alive[b] = 0;
      parent[find(b)] = find(a);
      clusters--;
    } else chain.push(b);
  }
  return Array.from({ length: n }, (_, i) => find(i));
}

// ---------- UMAP + HDBSCAN ----------

const MIN_CLUSTER = (n) => Math.max(5, Math.round(n / 100));

function reduce(vectors, seed, dims = 5) {
  if (vectors.length <= dims + 2) return vectors;
  const umap = new UMAP({ nComponents: dims, nNeighbors: Math.min(15, vectors.length - 1), minDist: 0, random: seeded(seed), distanceFn: (a, b) => 1 - dot(a, b) });
  const total = umap.initializeFit(vectors);
  for (let e = 0; e < total; e++) umap.step();
  return umap.getEmbedding();
}

const gap = (a, b) => {
  let s = 0;
  for (let d = 0; d < a.length; d++) s += (a[d] - b[d]) ** 2;
  return Math.sqrt(s);
};

// HDBSCAN with excess-of-mass selection. points: low-dimensional arrays.
export function hdbscan(points, { minClusterSize = MIN_CLUSTER(points.length), minSamples = minClusterSize } = {}) {
  const n = points.length;
  if (n < minClusterSize * 2) return new Array(n).fill(-1);
  // Core distance: distance to the minSamples-th nearest point.
  const core = new Float64Array(n);
  const row = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) row[j] = gap(points[i], points[j]);
    core[i] = [...row].sort((x, y) => x - y)[Math.min(minSamples, n - 1)];
  }
  // Minimum spanning tree of mutual reachability distances (Prim).
  const inTree = new Uint8Array(n);
  const best = new Float64Array(n).fill(Infinity);
  const from = new Int32Array(n).fill(-1);
  const edges = [];
  let at = 0;
  for (let step = 0; step < n - 1; step++) {
    inTree[at] = 1;
    let next = -1;
    for (let j = 0; j < n; j++) {
      if (inTree[j]) continue;
      const d = Math.max(core[at], core[j], gap(points[at], points[j]));
      if (d < best[j]) { best[j] = d; from[j] = at; }
      if (next < 0 || best[j] < best[next]) next = j;
    }
    edges.push([from[next], next, best[next]]);
    at = next;
  }
  edges.sort((a, b) => a[2] - b[2]);
  // Single-linkage tree: nodes 0..n-1 are points, n.. are merges.
  const parent = new Int32Array(2 * n - 1).fill(-1);
  const sizeOf = new Int32Array(2 * n - 1).fill(1);
  const height = new Float64Array(2 * n - 1);
  const children = [];
  const uf = Array.from({ length: 2 * n - 1 }, (_, i) => i);
  const find = (i) => { while (uf[i] !== i) { uf[i] = uf[uf[i]]; i = uf[i]; } return i; };
  edges.forEach(([a, b, d], e) => {
    const node = n + e;
    const ra = find(a);
    const rb = find(b);
    parent[ra] = node; parent[rb] = node; uf[ra] = node; uf[rb] = node;
    sizeOf[node] = sizeOf[ra] + sizeOf[rb];
    height[node] = d;
    children[node] = [ra, rb];
  });
  const root = 2 * n - 2;
  // Condensed tree: walk down from the root; a split where both sides have
  // at least minClusterSize points makes two new clusters, otherwise the
  // small side's points fall out of the cluster at that height.
  const lambda = (d) => (d > 0 ? 1 / d : Infinity);
  const clusters = [{ parent: -1, birth: 0, stability: 0, kids: [], points: [] }];
  const leave = []; // [point, cluster, lambda]
  const pointsUnder = (node) => {
    const out = [];
    const stack = [node];
    while (stack.length) { const x = stack.pop(); if (x < n) out.push(x); else stack.push(...children[x]); }
    return out;
  };
  const stack = [[root, 0]];
  while (stack.length) {
    const [node, c] = stack.pop();
    if (node < n) { leave.push([node, c, Infinity]); continue; }
    const l = lambda(height[node]);
    const [a, b] = children[node];
    const big = (x) => sizeOf[x] >= minClusterSize;
    if (big(a) && big(b)) {
      for (const child of [a, b]) {
        clusters.push({ parent: c, birth: l, stability: 0, kids: [], points: [] });
        clusters[c].kids.push(clusters.length - 1);
        stack.push([child, clusters.length - 1]);
      }
      // Every point of c leaves it here, into one of the two new clusters.
      clusters[c].stability += (l - clusters[c].birth) * (sizeOf[a] + sizeOf[b]);
    } else {
      for (const child of [a, b]) {
        if (big(child)) stack.push([child, c]);
        else for (const p of pointsUnder(child)) leave.push([p, c, l]);
      }
    }
  }
  // Points that reached a leaf of the tree inside a cluster leave at the
  // largest lambda seen in that cluster.
  const maxLambda = new Float64Array(clusters.length);
  for (const [, c, l] of leave) if (Number.isFinite(l)) maxLambda[c] = Math.max(maxLambda[c], l);
  for (const entry of leave) if (!Number.isFinite(entry[2])) entry[2] = maxLambda[entry[1]] || clusters[entry[1]].birth;
  for (const [p, c, l] of leave) { clusters[c].stability += l - clusters[c].birth; clusters[c].points.push(p); }
  // Excess of mass: keep a cluster unless its children together are more stable.
  const chosen = new Set();
  const total = (c) => {
    const kids = clusters[c].kids;
    if (!kids.length) { chosen.add(c); return clusters[c].stability; }
    const fromKids = kids.reduce((s, k) => s + total(k), 0);
    if (c !== 0 && clusters[c].stability >= fromKids) {
      const drop = (x) => { chosen.delete(x); clusters[x].kids.forEach(drop); };
      clusters[c].kids.forEach(drop);
      chosen.add(c);
      return clusters[c].stability;
    }
    return fromKids;
  };
  total(0);
  chosen.delete(0);
  const labels = new Array(n).fill(-1);
  const owner = (c) => { let x = c; while (x > 0 && !chosen.has(x)) x = clusters[x].parent; return x > 0 ? x : -1; };
  for (const [p, c] of leave) labels[p] = owner(c);
  return labels;
}

// ---------- one run, with its stability check ----------

// Adjusted Rand index (Hubert and Arabie 1985) between two labellings of
// the same items; items with -1 in either count as one more cluster each.
export function adjustedRand(a, b) {
  const n = a.length;
  const choose2 = (x) => (x * (x - 1)) / 2;
  const table = new Map();
  const rows = new Map();
  const cols = new Map();
  for (let i = 0; i < n; i++) {
    const x = a[i] < 0 ? `n${i}` : a[i];
    const y = b[i] < 0 ? `n${i}` : b[i];
    const key = `${x}|${y}`;
    table.set(key, (table.get(key) ?? 0) + 1);
    rows.set(x, (rows.get(x) ?? 0) + 1);
    cols.set(y, (cols.get(y) ?? 0) + 1);
  }
  const index = [...table.values()].reduce((s, v) => s + choose2(v), 0);
  const sumRows = [...rows.values()].reduce((s, v) => s + choose2(v), 0);
  const sumCols = [...cols.values()].reduce((s, v) => s + choose2(v), 0);
  const expected = (sumRows * sumCols) / choose2(n);
  const max = (sumRows + sumCols) / 2;
  return max === expected ? 1 : (index - expected) / (max - expected);
}

// For each group of the first run: the share of overlap (Jaccard) with its
// best match in the second. A group "stayed mostly the same" at 0.5 or more.
export function bestMatches(groups, otherLabels) {
  return groups.map(({ indexes }) => {
    const counts = new Map();
    for (const i of indexes) if (otherLabels[i] >= 0) counts.set(otherLabels[i], (counts.get(otherLabels[i]) ?? 0) + 1);
    let best = 0;
    for (const [c, overlap] of counts) {
      const otherSize = otherLabels.filter((x) => x === c).length;
      best = Math.max(best, overlap / (indexes.length + otherSize - overlap));
    }
    return best;
  });
}
export const MOSTLY_SAME = 0.5;

export function clusterOnce(vectors, { method, k, seed }) {
  if (method === CLUSTER_METHODS.KMEANS) return kmeans(vectors, k, seed);
  if (method === CLUSTER_METHODS.AGGLOMERATIVE) return agglomerative(vectors, k);
  if (method === CLUSTER_METHODS.HDBSCAN) return hdbscan(reduce(vectors, seed));
  throw new Error(`No clustering method “${method}”.`);
}

// Runs the clustering and, for the stability check, runs it again with the
// next seed. Agglomerative clustering has no random start, so its check
// runs on a resample: every item but a seeded tenth.
export function clusterWithCheck(vectors, settings) {
  const { groups, labels } = groupsOf(clusterOnce(vectors, settings));
  let again;
  let checkedBy;
  if (settings.method === CLUSTER_METHODS.AGGLOMERATIVE) {
    const random = seeded(settings.seed + 1);
    const kept = vectors.map((_, i) => i).filter(() => random() >= 0.1);
    const sub = clusterOnce(kept.map((i) => vectors[i]), settings);
    again = new Array(vectors.length).fill(-1);
    kept.forEach((i, j) => { again[i] = sub[j]; });
    checkedBy = 'resample';
  } else {
    again = clusterOnce(vectors, { ...settings, seed: settings.seed + 1 });
    checkedBy = 'seed';
  }
  const both = labels.map((_, i) => i).filter((i) => again[i] !== -1 || checkedBy === 'seed');
  const ari = adjustedRand(both.map((i) => labels[i]), both.map((i) => again[i]));
  const present = (g) => ({ indexes: g.indexes.filter((i) => again[i] !== -1 || checkedBy === 'seed') });
  const matches = bestMatches(groups.map(present), again);
  // Design round 42: the rerun's labels are kept, so the app can say how
  // many answers stayed in the same cluster, and which moved.
  return { groups, labels, check: { by: checkedBy, ari, matches, same: matches.filter((m) => m >= MOSTLY_SAME).length, again: [...again] } };
}
