// Places a few answers around the one being read, for the small map.
// Distance from the middle is the true difference (1 - similarity).
// Direction comes from classical multidimensional scaling of the group, so
// neighbours that are similar to each other also sit on the same side.

import { dot } from './neighbours.js';

const ITERATIONS = 60;

function doubleCentred(distances) {
  const n = distances.length;
  const sq = distances.map((row) => row.map((d) => d * d));
  const rowMean = sq.map((row) => row.reduce((a, b) => a + b, 0) / n);
  const allMean = rowMean.reduce((a, b) => a + b, 0) / n;
  return sq.map((row, i) => row.map((d, j) => -0.5 * (d - rowMean[i] - rowMean[j] + allMean)));
}

function multiply(matrix, v) {
  return matrix.map((row) => row.reduce((sum, x, j) => sum + x * v[j], 0));
}

function normalise(v) {
  const length = Math.hypot(...v) || 1;
  return v.map((x) => x / length);
}

// Top eigenvector by power iteration, made orthogonal to the ones found before.
function topEigenvector(matrix, previous) {
  let v = normalise(matrix.map((_, i) => Math.sin(i + 1 + previous.length)));
  for (let it = 0; it < ITERATIONS; it++) {
    v = multiply(matrix, v);
    for (const p of previous) {
      const overlap = v.reduce((s, x, i) => s + x * p[i], 0);
      v = v.map((x, i) => x - overlap * p[i]);
    }
    v = normalise(v);
  }
  return v;
}

// vectors[0] is the answer being read; the rest are its neighbours.
// Returns { angle, distance } for each neighbour.
export function localLayout(vectors) {
  const distances = vectors.map((a) => vectors.map((b) => 1 - Math.max(-1, Math.min(1, dot(a, b)))));
  const centred = doubleCentred(distances);
  const first = topEigenvector(centred, []);
  const second = topEigenvector(centred, [first]);
  return vectors.slice(1).map((_, k) => {
    const i = k + 1;
    return {
      angle: Math.atan2(second[i] - second[0], first[i] - first[0]),
      distance: distances[0][i],
    };
  });
}
