// Epic H8: two more map layouts for the Computer tools screen, beside UMAP
// (core/wholeLayout.js, epic G). Both are deterministic, so they need no
// seed:
//
//   classical scaling  classical (Torgerson) multidimensional scaling. For
//                      unit-length embeddings and straight-line distances it
//                      is the same as principal component analysis: the two
//                      directions along which the embeddings vary most.
//   t-SNE              t-distributed stochastic neighbour embedding (van der
//                      Maaten and Hinton 2008), exact gradients, perplexity
//                      30, started from the classical scaling picture.
//
// Both return positions as wholeLayout's fitSquare does.
import { fitSquare } from './wholeLayout.js';

export const MAX_TSNE = 3000; // exact t-SNE grows with n squared per step
const TSNE_STEPS = 500;
const PERPLEXITY = 30;

const dot = (a, b) => {
  let s = 0;
  for (let d = 0; d < a.length; d++) s += a[d] * b[d];
  return s;
};

// The top two principal components, by power iteration with deflation.
function principalPlane(vectors) {
  const n = vectors.length;
  const dim = vectors[0].length;
  const mean = new Float64Array(dim);
  for (const v of vectors) for (let d = 0; d < dim; d++) mean[d] += v[d] / n;
  const centred = vectors.map((v) => Float64Array.from(v, (x, d) => x - mean[d]));
  const axes = [];
  for (let a = 0; a < 2; a++) {
    let axis = Float64Array.from({ length: dim }, (_, d) => ((d * 7919 + a * 104729) % 97) / 97 - 0.5); // fixed start
    for (let step = 0; step < 100; step++) {
      const next = new Float64Array(dim);
      for (const row of centred) {
        const s = dot(row, axis);
        for (let d = 0; d < dim; d++) next[d] += s * row[d];
      }
      for (const done of axes) { const s = dot(next, done); for (let d = 0; d < dim; d++) next[d] -= s * done[d]; }
      const length = Math.sqrt(dot(next, next)) || 1;
      axis = next.map((x) => x / length);
    }
    axes.push(axis);
  }
  return centred.map((row) => [dot(row, axes[0]), dot(row, axes[1])]);
}

export function classicalScaling(vectors) {
  if (vectors.length < 3) return fitSquare(vectors.map((_, i) => [i, 0]));
  return fitSquare(principalPlane(vectors));
}

// Gaussian neighbourhoods with the perplexity reached by binary search.
function affinities(vectors) {
  const n = vectors.length;
  const p = new Float64Array(n * n);
  const target = Math.log(Math.min(PERPLEXITY, (n - 1) / 3));
  const gaps = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    // Squared distances, less the smallest, so exp() never underflows where
    // all distances are alike (high dimensions); it cancels out below.
    let least = Infinity;
    for (let j = 0; j < n; j++) { gaps[j] = j === i ? 0 : 2 - 2 * dot(vectors[i], vectors[j]); if (j !== i) least = Math.min(least, gaps[j]); }
    for (let j = 0; j < n; j++) gaps[j] -= least;
    let lo = 0;
    let hi = Infinity;
    let beta = 1;
    for (let tries = 0; tries < 50; tries++) {
      let sum = 0;
      let weighted = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const w = Math.exp(-gaps[j] * beta);
        sum += w;
        weighted += gaps[j] * w;
      }
      const entropy = Math.log(sum || 1e-12) + (beta * weighted) / (sum || 1e-12);
      if (Math.abs(entropy - target) < 1e-5) break;
      if (entropy > target) { lo = beta; beta = hi === Infinity ? beta * 2 : (beta + hi) / 2; } else { hi = beta; beta = (beta + lo) / 2; }
    }
    let sum = 0;
    for (let j = 0; j < n; j++) if (j !== i) { p[i * n + j] = Math.exp(-gaps[j] * beta); sum += p[i * n + j]; }
    for (let j = 0; j < n; j++) p[i * n + j] /= sum || 1;
  }
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const s = (p[i * n + j] + p[j * n + i]) / (2 * n); p[i * n + j] = s; p[j * n + i] = s; }
  return p;
}

export function tsne(vectors, { onProgress = () => {} } = {}) {
  const n = vectors.length;
  if (n > MAX_TSNE) throw new Error(`t-SNE is offered for up to ${MAX_TSNE.toLocaleString('en-GB')} items; this unit has ${n.toLocaleString('en-GB')}. Choose UMAP or classical scaling.`);
  if (n < 5) return classicalScaling(vectors);
  const p = affinities(vectors);
  const start = principalPlane(vectors);
  const spread = Math.sqrt(start.reduce((s, [x, y]) => s + x * x + y * y, 0) / n) || 1;
  const y = new Float64Array(2 * n);
  start.forEach(([a, b], i) => { y[2 * i] = (a / spread) * 1e-4; y[2 * i + 1] = (b / spread) * 1e-4; });
  const step = new Float64Array(2 * n);
  const gains = new Float64Array(2 * n).fill(1);
  const q = new Float64Array(n * n);
  const grad = new Float64Array(2 * n);
  const rate = Math.max(n / 12, 200);
  for (let t = 0; t < TSNE_STEPS; t++) {
    const exaggerate = t < 100 ? 12 : 1;
    const momentum = t < 100 ? 0.5 : 0.8;
    let total = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const w = 1 / (1 + (y[2 * i] - y[2 * j]) ** 2 + (y[2 * i + 1] - y[2 * j + 1]) ** 2);
      q[i * n + j] = w; q[j * n + i] = w; total += 2 * w;
    }
    // All gradients first, from the same positions, then every move.
    for (let i = 0; i < n; i++) {
      let gx = 0;
      let gy = 0;
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const w = q[i * n + j];
        const pull = (exaggerate * p[i * n + j] - w / total) * w;
        gx += pull * (y[2 * i] - y[2 * j]);
        gy += pull * (y[2 * i + 1] - y[2 * j + 1]);
      }
      grad[2 * i] = 4 * gx;
      grad[2 * i + 1] = 4 * gy;
    }
    for (let d = 0; d < 2 * n; d++) {
      const g = grad[d];
      gains[d] = Math.sign(g) !== Math.sign(step[d]) ? gains[d] + 0.2 : Math.max(0.01, gains[d] * 0.8);
      step[d] = momentum * step[d] - rate * gains[d] * g;
      y[d] += step[d];
    }
    if (t % 10 === 0) onProgress(t, TSNE_STEPS);
  }
  onProgress(TSNE_STEPS, TSNE_STEPS);
  return fitSquare(Array.from({ length: n }, (_, i) => [y[2 * i], y[2 * i + 1]]));
}
