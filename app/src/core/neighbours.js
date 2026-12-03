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

// Works through all units in slices, so the page stays responsive.
// Returns, for each unit, its k nearest [index, similarity] pairs.
export async function findAllNeighbours(vectors, owners, k, onProgress = () => {}) {
  const all = new Array(vectors.length);
  const SLICE = 64;
  for (let start = 0; start < vectors.length; start += SLICE) {
    const end = Math.min(start + SLICE, vectors.length);
    for (let i = start; i < end; i++) all[i] = nearestOf(i, vectors, owners, k);
    onProgress(end, vectors.length);
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return all;
}
