// Finds each unit's most similar units by cosine similarity. Vectors come
// normalised from the model, so the dot product is the cosine.
// Units from the same person are skipped: an answer's nearest neighbours
// should show what other people said.

export function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

// Keeps the k best [index, score] pairs, best first, in a small sorted list.
function insertTop(top, index, score, k) {
  if (top.length === k && score <= top[k - 1][1]) return;
  let at = top.length;
  while (at > 0 && top[at - 1][1] < score) at--;
  top.splice(at, 0, [index, score]);
  if (top.length > k) top.pop();
}

export function nearestOf(i, vectors, owners, k) {
  const top = [];
  for (let j = 0; j < vectors.length; j++) {
    if (owners[j] === owners[i]) continue;
    insertTop(top, j, dot(vectors[i], vectors[j]), k);
  }
  return top;
}

// Works through all units, each pair once, in slices, so the page stays
// responsive. Returns, for each unit, its k nearest [index, similarity]
// pairs, best first. Each pair's similarity serves both units, and the
// vectors sit in one packed array, which together makes it about twice as
// fast as one search per unit (6 Dec 2026: 10,000 paragraphs in 23 s
// instead of 44 s on 2 cores), for long interview transcripts.
const SLICE_MS = 40;
const TILE = 32;

export async function findAllNeighbours(vectors, owners, k, onProgress = () => {}) {
  const n = vectors.length;
  if (!n) return [];
  const d = vectors[0].length;
  const packed = new Float32Array(n * d);
  vectors.forEach((v, i) => packed.set(v, i * d));
  const ownerIds = new Map();
  const owner = Int32Array.from(owners, (o) => { if (!ownerIds.has(o)) ownerIds.set(o, ownerIds.size); return ownerIds.get(o); });
  const best = new Int32Array(n * k).fill(-1);
  const score = new Float32Array(n * k).fill(-Infinity);
  const keep = (i, j, s) => {
    const base = i * k;
    if (s <= score[base + k - 1]) return;
    let at = k - 1;
    while (at > 0 && score[base + at - 1] < s) { score[base + at] = score[base + at - 1]; best[base + at] = best[base + at - 1]; at--; }
    score[base + at] = s;
    best[base + at] = j;
  };
  // Tiles of TILE units against TILE units keep both sets of vectors in
  // the processor's cache.
  const pairs = (n * (n - 1)) / 2;
  let done = 0;
  let sliceStart = Date.now();
  for (let bi = 0; bi < n; bi += TILE) {
    const ei = Math.min(n, bi + TILE);
    for (let bj = bi; bj < n; bj += TILE) {
      const ej = Math.min(n, bj + TILE);
      for (let i = bi; i < ei; i++) {
        const a = i * d;
        const own = owner[i];
        for (let j = bj === bi ? i + 1 : bj; j < ej; j++) {
          if (owner[j] === own) continue;
          const b = j * d;
          // Four sums side by side let the processor work on them at once.
          let s0 = 0; let s1 = 0; let s2 = 0; let s3 = 0;
          let t = 0;
          for (; t + 3 < d; t += 4) {
            s0 += packed[a + t] * packed[b + t];
            s1 += packed[a + t + 1] * packed[b + t + 1];
            s2 += packed[a + t + 2] * packed[b + t + 2];
            s3 += packed[a + t + 3] * packed[b + t + 3];
          }
          for (; t < d; t++) s0 += packed[a + t] * packed[b + t];
          const s = s0 + s1 + s2 + s3;
          keep(i, j, s);
          keep(j, i, s);
        }
      }
    }
    for (let i = bi; i < ei; i++) done += n - 1 - i;
    if (Date.now() - sliceStart > SLICE_MS) {
      onProgress(Math.round((done / pairs) * n), n);
      await new Promise((resolve) => setTimeout(resolve, 0));
      sliceStart = Date.now();
    }
  }
  onProgress(n, n);
  return Array.from({ length: n }, (_, i) => {
    const list = [];
    for (let r = 0; r < k && best[i * k + r] >= 0; r++) list.push([best[i * k + r], score[i * k + r]]);
    return list;
  });
}

// The others most similar to item i, best first: [[index, similarity]].
// vectorOf(j): its embedding; allowed(j): whether it counts.
export function mostSimilar(i, count, vectorOf, allowed) {
  const vector = vectorOf(i);
  const ranked = [];
  for (let j = 0; j < count; j++) if (j !== i && allowed(j)) ranked.push([j, dot(vector, vectorOf(j))]);
  return ranked.sort((a, b) => b[1] - a[1]);
}
