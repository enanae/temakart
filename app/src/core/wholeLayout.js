// Epic G1: one flat map of every answer. t-SNE (core/tsne.js) places each
// answer so that answers the embedding model finds similar sit close
// together. A flat map cannot keep every distance of the model's hundreds of
// dimensions, so it keeps close neighbours roughly and says how well
// (alikeShare). Distances between far-apart parts and the size of a clump
// mean little (G6).
//
// Until 28 Dec 2026 the map was laid out with UMAP. Measured then, on the
// made-up files, how many of a dot's 5 nearest dots are also among its 5 most
// similar answers: survey 25% with UMAP, 43% with t-SNE; interviews 47% and
// 64%. t-SNE was also as fast, spreads the dots evenly, so none has to be
// pulled in from far outside, and starts from no random numbers, so the same
// answers and model give the same picture (two coders see the same map).
// Runs in the map worker, never on the page itself.
import { spreadDots } from './spreadDots.js';
import { PERPLEXITY, stepsFor, tsne } from './tsne.js';

// Bump version when anything here or in tsne.js or spreadDots.js changes the picture: kept
// layouts made with another version are not used.
export const LAYOUT = Object.freeze({ version: 2, method: 't-SNE' });

// The map's own settings, in plain words for the audit trail.
export function settingsLine(n) {
  return `${LAYOUT.method}, perplexity ${PERPLEXITY}, ${stepsFor(n)} steps, started from the first two principal components, cosine distance; overlapping dots moved apart`;
}

// Vectors come normalised from the model, so the dot product is the cosine.
function cosine(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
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

// Too few answers for a map: put them on a line, in order.
const FEWEST = 4;
const onALine = (n) => Array.from({ length: n }, (_, i) => [i, 0]);

// A long, narrow map leaves half the picture empty and its dots crowded, so
// it is widened until one side is at most this many times the other. The
// directions of a t-SNE map mean nothing, and neighbours stay neighbours
// (kept share within 0.015 on both made-up files).
const LONGEST_SIDE = 1.3;

function widened(points) {
  const extent = (axis) => Math.max(...points.map((p) => p[axis])) - Math.min(...points.map((p) => p[axis])) || 1;
  const ratio = extent(0) / extent(1);
  const across = Math.max(1, 1 / (ratio * LONGEST_SIDE));
  const down = Math.max(1, ratio / LONGEST_SIDE);
  return points.map(([x, y]) => [x * across, y * down]);
}

// How far apart two dots are kept, as a share of the map's side: about a
// dot's width on a laptop, less in a larger file. Any wider, and dots pushed
// out of a dense clump end up beside answers they are not similar to
// (measured on 1,195 answers).
const DOT_GAP = 0.0145;
const FULL_MAP = 0.3;
const gapFor = (n) => Math.min(DOT_GAP, FULL_MAP / Math.sqrt(n));

// vectors: one array of numbers per answer. onProgress(done, total) is
// called on the way. Returns positions as fitSquare does.
export function layOut(vectors, { onProgress = () => {} } = {}) {
  const n = vectors.length;
  if (n < FEWEST) return fitSquare(onALine(n));
  const spread = spreadDots(fitSquare(widened(tsne(vectors, { onProgress }))), gapFor(n));
  return fitSquare(Array.from({ length: n }, (_, i) => [spread[2 * i], spread[2 * i + 1]]));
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

// The model's k closest answers from other students, for each answer:
// [[index]], closest first. Used when no neighbour lists exist yet (whole
// answers on the coding screen).
export function trueNearest(vectors, owners, k = 5) {
  return vectors.map((v, i) => {
    const top = [];
    vectors.forEach((w, j) => {
      if (owners[j] === owners[i]) return;
      const score = cosine(v, w);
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

// How often two dots that lie side by side are similar answers: of each
// dot's k nearest dots from other students, the share whose similarity is
// `similar` or more (the model's own limit, core/closeness.js). It answers
// what a person asks of the map, "are these two alike?"; keptShare answers
// the reverse. Returns a number 0..1, or null with nothing to count.
export const SIDE_BY_SIDE = 10;

export function alikeShare(pos, vectors, owners, similar, k = SIDE_BY_SIDE) {
  let alike = 0;
  let total = 0;
  vectors.forEach((vector, i) => {
    for (const j of mapNearest(pos, i, k, (other) => owners[other] === owners[i])) {
      total++;
      if (cosine(vector, vectors[j]) >= similar) alike++;
    }
  });
  return total ? alike / total : null;
}
