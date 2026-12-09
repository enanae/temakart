// Epic G1: one flat map of every answer. UMAP (uniform manifold
// approximation and projection, McInnes and colleagues 2018) places each
// answer so that answers the embedding model finds similar sit close
// together. A flat map cannot keep every distance of the model's 384
// dimensions, so it keeps close neighbours roughly and says how well
// (keptShare). Distances between far-apart parts and the size of a clump
// mean little (G6).
//
// The random choices inside UMAP come from a seeded generator, so the same
// vectors and settings give the same picture every time (two coders see the
// same map). Runs in the map worker, never on the page itself.
import { UMAP } from 'umap-js';

// Bump version when anything here changes the picture: kept layouts made
// with another version are not used.
export const LAYOUT = Object.freeze({
  version: 1,
  method: 'UMAP',
  library: 'umap-js 1.4.0',
  neighbours: 15,
  minDist: 0.1,
  seed: 42,
});

// Fewer passes for big files keeps 5,000 answers under 30 s on a 2-core
// laptop; the Python UMAP library makes the same trade (500 below 10,000).
const MANY = 2000;
export const epochsFor = (n) => (n > MANY ? 200 : 500);

// The map's own settings, in plain words for the audit trail.
export function settingsLine(n) {
  return `${LAYOUT.method} (${LAYOUT.library}), ${LAYOUT.neighbours} neighbours, minimum distance ${LAYOUT.minDist}, ${epochsFor(n)} epochs, seed ${LAYOUT.seed}, cosine distance`;
}

// Mulberry32: a small seeded random number generator, 0 <= x < 1.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Vectors come normalised from the model, so 1 - dot product is the
// cosine distance.
function cosineDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return 1 - sum;
}

// UMAP can leave small, separate groups (near-identical answers, such as
// "I don't know") far from the rest; scaled as they are, everything else
// would be squeezed into a corner. So dots further from the middle than
// three quarters of all dots are pulled in along their own direction into
// an outer band, keeping their order. Backlog 7.4 (9 Dec): on the made-up
// interviews more than a tenth of the answers sit in such islands (near-
// identical short answers stack up), so a 90% radius took the islands in
// and the main cloud used a third of the map's width. UMAP's distances
// between far groups carry little meaning (McInnes and colleagues 2018),
// so pulling them in loses nothing true. points: [[x, y]]; returns new points.
const MOST = 0.75;
const BAND = 0.35; // the outer band, as a share of the radius that holds most dots

function quantile(sorted, q) {
  return sorted[Math.round(q * (sorted.length - 1))];
}

export function pullInStragglers(points) {
  const median = (k) => quantile(points.map((p) => p[k]).sort((a, b) => a - b), 0.5);
  const [cx, cy] = [median(0), median(1)];
  const gaps = points.map(([x, y]) => Math.hypot(x - cx, y - cy));
  const radius = quantile([...gaps].sort((a, b) => a - b), MOST);
  if (!radius) return points;
  return points.map(([x, y], i) => {
    const gap = gaps[i];
    if (gap <= radius) return [x, y];
    const pulled = radius * (1 + BAND * (1 - Math.exp(-(gap - radius) / radius)));
    return [cx + ((x - cx) / gap) * pulled, cy + ((y - cy) / gap) * pulled];
  });
}

// Scales points into the unit square inside a thin margin, keeping their
// shape (one scale for both axes) and centring the shorter side.
// points: [[x, y]]. Returns a Float32Array [x0, y0, x1, y1, ...], 0..1.
export const EDGE = 0.03;

export function fitSquare(points) {
  const out = new Float32Array(points.length * 2);
  if (!points.length) return out;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  const inner = 1 - 2 * EDGE;
  const offX = EDGE + ((1 - (maxX - minX) / span) / 2) * inner;
  const offY = EDGE + ((1 - (maxY - minY) / span) / 2) * inner;
  points.forEach(([x, y], i) => {
    out[2 * i] = offX + ((x - minX) / span) * inner;
    out[2 * i + 1] = offY + ((y - minY) / span) * inner;
  });
  return out;
}

// Too few answers for UMAP: put them on a line, in order.
function tinyLayout(n) {
  return Array.from({ length: n }, (_, i) => [i, 0]);
}

// vectors: one array of numbers per answer. onProgress(done, total) is
// called during the passes. Returns positions as fitSquare does.
export function layOut(vectors, { onProgress = () => {} } = {}) {
  const n = vectors.length;
  if (n < 4) return fitSquare(tinyLayout(n));
  const umap = new UMAP({
    nComponents: 2,
    nNeighbors: Math.min(LAYOUT.neighbours, n - 1),
    minDist: LAYOUT.minDist,
    nEpochs: epochsFor(n),
    random: seeded(LAYOUT.seed),
    distanceFn: cosineDistance,
  });
  const total = umap.initializeFit(vectors);
  const every = Math.max(1, Math.round(total / 50));
  for (let epoch = 0; epoch < total; epoch++) {
    umap.step();
    if (epoch % every === 0) onProgress(epoch, total);
  }
  onProgress(total, total);
  return fitSquare(pullInStragglers(umap.getEmbedding()));
}

const squaredGap = (pos, i, j) => (pos[2 * i] - pos[2 * j]) ** 2 + (pos[2 * i + 1] - pos[2 * j + 1]) ** 2;

// The k dots closest to dot i on the map, closest first, leaving out dots
// for which skip(j) is true (the same student's other answers).
export function mapNearest(pos, i, k, skip = (j) => j === i) {
  const top = [];
  const n = pos.length / 2;
  for (let j = 0; j < n; j++) {
    if (j === i || skip(j)) continue;
    const gap = squaredGap(pos, i, j);
    if (top.length === k && gap >= top[k - 1][1]) continue;
    let at = top.length;
    while (at > 0 && top[at - 1][1] > gap) at--;
    top.splice(at, 0, [j, gap]);
    if (top.length > k) top.pop();
  }
  return top.map(([j]) => j);
}

// Is answer j far from answer i on the map? Far means more than a tenth of
// all dots sit closer to i than j does (the rule from the sketch).
export function farOnMap(pos, i, j) {
  const n = pos.length / 2;
  const gap = squaredGap(pos, i, j);
  let closer = 0;
  for (let q = 0; q < n; q++) if (q !== i && squaredGap(pos, i, q) < gap) closer++;
  return closer > n / 10;
}

// The model's k closest answers from other students, for each answer:
// [[index]], closest first. Used when no neighbour lists exist yet (whole
// answers on the coding screen).
export function trueNearest(vectors, owners, k = 5) {
  return vectors.map((v, i) => {
    const top = [];
    vectors.forEach((w, j) => {
      if (owners[j] === owners[i]) return;
      const score = 1 - cosineDistance(v, w);
      if (top.length === k && score <= top[k - 1][1]) return;
      let at = top.length;
      while (at > 0 && top[at - 1][1] < score) at--;
      top.splice(at, 0, [j, score]);
      if (top.length > k) top.pop();
    });
    return top.map(([j]) => j);
  });
}

// How well the map keeps close neighbours (G6): of each answer's k truly
// closest answers from other students (trueNearest[i], from the model), the
// share that are also among its k closest dots from other students on the
// map. owners[i]: the student. Returns a number 0..1, or null with nothing
// to count.
export function keptShare(pos, trueNearest, owners, k = 5) {
  let hits = 0;
  let total = 0;
  trueNearest.forEach((nearest, i) => {
    const wanted = nearest.slice(0, k);
    if (!wanted.length) return;
    const onMap = new Set(mapNearest(pos, i, k, (j) => owners[j] === owners[i]));
    hits += wanted.filter((j) => onMap.has(j)).length;
    total += wanted.length;
  });
  return total ? hits / total : null;
}
