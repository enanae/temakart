// t-SNE, t-distributed stochastic neighbour embedding (van der Maaten and
// Hinton 2008): a flat picture that keeps each item near the items most
// similar to it. Started from the first two principal components (Kobak and
// Berens 2019) and with a step size that follows the number of items (Belkina
// et al. 2019), so it needs no random numbers and gives the same picture
// every time.
//
// Every pair of dots pushes apart, exactly and not approximated; only an
// item's nearest neighbours pull. No table of all pairs is kept, so memory
// grows with the number of items and not with its square: 5,000 answers fit
// on a weak laptop.
export const PERPLEXITY = 30; // about how many neighbours each item minds; the usual default

const NEIGHBOURS_PER_PERPLEXITY = 3; // further neighbours pull too weakly to matter
const EARLY_STEPS = 150; // neighbours pull harder at first, so that groups find each other
const EARLY_PULL = 12;
const EARLY_MOMENTUM = 0.5;
const MOMENTUM = 0.8;
const LEAST_RATE = 50;
const START_SIZE = 1e-4;
const REPORT_EVERY = 10;

// Fewer steps for big files: each one costs the square of their size.
const MANY = 2000;
export const stepsFor = (n) => (n > MANY ? 350 : 500);

const dot = (a, b) => {
  let sum = 0;
  for (let d = 0; d < a.length; d++) sum += a[d] * b[d];
  return sum;
};

// ---- where the dots start: the top two principal components ----

function centred(vectors) {
  const mean = new Float64Array(vectors[0].length);
  for (const v of vectors) v.forEach((x, d) => { mean[d] += x / vectors.length; });
  return vectors.map((v) => Float64Array.from(v, (x, d) => x - mean[d]));
}

// The direction the rows vary most along, leaving out the directions already
// found. Power iteration from a fixed start.
const POWER_STEPS = 60;

function mainDirection(rows, found) {
  let axis = Float64Array.from(rows[0], (_, d) => ((d * 7919 + found.length * 104729) % 97) / 97 - 0.5);
  for (let step = 0; step < POWER_STEPS; step++) {
    const next = new Float64Array(axis.length);
    for (const row of rows) {
      const along = dot(row, axis);
      for (let d = 0; d < next.length; d++) next[d] += along * row[d];
    }
    for (const other of found) {
      const along = dot(next, other);
      for (let d = 0; d < next.length; d++) next[d] -= along * other[d];
    }
    const length = Math.sqrt(dot(next, next)) || 1;
    axis = next.map((x) => x / length);
  }
  return axis;
}

function startPlaces(vectors) {
  const rows = centred(vectors);
  const first = mainDirection(rows, []);
  const second = mainDirection(rows, [first]);
  const x = Float64Array.from(rows, (row) => dot(row, first));
  const y = Float64Array.from(rows, (row) => dot(row, second));
  const size = Math.sqrt(dot(x, x) / x.length) || 1;
  const small = (value) => (value / size) * START_SIZE;
  return { x: x.map(small), y: y.map(small) };
}

// ---- how hard each pair of neighbours pulls ----

// The weights of an item's neighbours, falling with their gap (squared
// distance), so that they add up to 1 and spread over `perplexity`
// neighbours. gaps: nearest first.
const WIDTH_TRIES = 50;
const CLOSE_ENOUGH = 1e-5;

function neighbourWeights(gaps, perplexity) {
  const target = Math.log(perplexity);
  const nearest = gaps[0]; // taken from every gap, so exp() never underflows; it cancels out
  let [low, high, narrowness] = [0, Infinity, 1];
  let weights;
  let sum;
  for (let tries = 0; tries < WIDTH_TRIES; tries++) {
    weights = gaps.map((gap) => Math.exp(-(gap - nearest) * narrowness));
    sum = weights.reduce((s, w) => s + w, 0);
    const weighted = weights.reduce((s, w, k) => s + w * (gaps[k] - nearest), 0);
    const entropy = Math.log(sum) + (narrowness * weighted) / sum;
    if (Math.abs(entropy - target) < CLOSE_ENOUGH) break;
    if (entropy > target) low = narrowness; else high = narrowness;
    narrowness = high === Infinity ? narrowness * 2 : (low + high) / 2;
  }
  return weights.map((w) => w / sum);
}

// The `count` items with the smallest gaps, nearest first, without item i.
// Sorting the plain numbers first is several times faster than sorting all
// items by their gap.
function nearestOf(gaps, i, count) {
  const farthest = Float64Array.from(gaps).sort()[Math.min(count, gaps.length - 1)]; // item i is one of those before it
  const near = [];
  gaps.forEach((gap, j) => { if (j !== i && gap <= farthest) near.push(j); });
  return near.sort((a, b) => gaps[a] - gaps[b]).slice(0, count);
}

// Every pair in which one is among the other's neighbours, once:
// { from, to, pull }, three lists of the same length.
function pullingPairs(vectors) {
  const n = vectors.length;
  const perplexity = Math.min(PERPLEXITY, (n - 1) / NEIGHBOURS_PER_PERPLEXITY);
  const count = Math.min(n - 1, Math.ceil(NEIGHBOURS_PER_PERPLEXITY * perplexity));
  const pulls = new Map(); // from * n + to -> pull
  const gaps = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) gaps[j] = 2 - 2 * dot(vectors[i], vectors[j]);
    const nearest = nearestOf(gaps, i, count);
    const weights = neighbourWeights(nearest.map((j) => gaps[j]), perplexity);
    nearest.forEach((j, k) => {
      const pair = Math.min(i, j) * n + Math.max(i, j);
      pulls.set(pair, (pulls.get(pair) ?? 0) + weights[k] / (2 * n));
    });
  }
  const pairs = [...pulls.keys()];
  return {
    from: Int32Array.from(pairs, (pair) => Math.floor(pair / n)),
    to: Int32Array.from(pairs, (pair) => pair % n),
    pull: Float64Array.from(pulls.values()),
  };
}

// ---- moving the dots ----

// Every dot is pushed away from every other one. Fills slope with it.
function push({ x, y }, slope) {
  const n = x.length;
  slope.x.fill(0);
  slope.y.fill(0);
  let total = 0;
  for (let i = 0; i < n; i++) {
    let [sumX, sumY] = [0, 0];
    for (let j = i + 1; j < n; j++) {
      const dx = x[i] - x[j];
      const dy = y[i] - y[j];
      const near = 1 / (1 + dx * dx + dy * dy);
      total += 2 * near;
      const strength = near * near;
      sumX += strength * dx;
      sumY += strength * dy;
      slope.x[j] -= strength * dx;
      slope.y[j] -= strength * dy;
    }
    slope.x[i] += sumX;
    slope.y[i] += sumY;
  }
  for (let i = 0; i < n; i++) { slope.x[i] /= -total; slope.y[i] /= -total; }
}

// Neighbours are pulled together. Adds to slope.
function pull({ x, y }, pairs, harder, slope) {
  for (let k = 0; k < pairs.from.length; k++) {
    const i = pairs.from[k];
    const j = pairs.to[k];
    const dx = x[i] - x[j];
    const dy = y[i] - y[j];
    const strength = (harder * pairs.pull[k]) / (1 + dx * dx + dy * dy);
    slope.x[i] += strength * dx;
    slope.y[i] += strength * dy;
    slope.x[j] -= strength * dx;
    slope.y[j] -= strength * dy;
  }
}

// One move along the slope. A dot that keeps its direction moves faster, one
// that turns moves slower (Jacobs 1988, as in the t-SNE paper).
function move(places, slope, { step, gain }, momentum, rate) {
  for (let i = 0; i < places.length; i++) {
    const down = 4 * slope[i];
    gain[i] = Math.sign(down) === Math.sign(step[i]) ? Math.max(0.01, gain[i] * 0.8) : gain[i] + 0.2;
    step[i] = momentum * step[i] - rate * gain[i] * down;
    places[i] += step[i];
  }
}

const atRest = (n) => ({ step: new Float64Array(n), gain: new Float64Array(n).fill(1) });

// vectors: one unit-length array of numbers per item, four or more.
// onProgress(done, total) on the way. Returns [[x, y]], one per item.
export function tsne(vectors, { onProgress = () => {} } = {}) {
  const n = vectors.length;
  const steps = stepsFor(n);
  const pairs = pullingPairs(vectors);
  const places = startPlaces(vectors);
  const slope = { x: new Float64Array(n), y: new Float64Array(n) };
  const pace = { x: atRest(n), y: atRest(n) };
  const rate = Math.max(n / EARLY_PULL, LEAST_RATE);
  for (let t = 0; t < steps; t++) {
    const early = t < EARLY_STEPS;
    push(places, slope);
    pull(places, pairs, early ? EARLY_PULL : 1, slope);
    for (const axis of ['x', 'y']) move(places[axis], slope[axis], pace[axis], early ? EARLY_MOMENTUM : MOMENTUM, rate);
    if (t % REPORT_EVERY === 0) onProgress(t, steps);
  }
  onProgress(steps, steps);
  return Array.from(places.x, (x, i) => [x, places.y[i]]);
}
