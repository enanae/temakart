// Answers close to a code (design round 14, option A): the semantic search
// the first vision asked for, "search the space for your own themes". The
// search is the code's own codebook entry: its definition, read by the
// embedding model like any answer, together with the answers that already
// have the code. Measured on the synthetic set with its answer key
// (6 Dec 2026, MiniLM): of the 20 closest answers, 53% carry the theme from
// a definition alone and 64% from a definition and three coded answers,
// against 7% by chance; a single word finds only 27%, so a code with only a
// name is not searched.
import { dot } from './neighbours.js';

function normalised(vector) {
  const length = Math.sqrt(dot(vector, vector)) || 1;
  return vector.map((v) => v / length);
}

function mean(vectors) {
  const sum = new Float32Array(vectors[0].length);
  for (const vector of vectors) vector.forEach((v, d) => { sum[d] += v; });
  return sum;
}

// The search vector: the definition and the coded answers count equally,
// however many answers there are. definition: a vector or null; coded:
// the vectors of the answers with the code. Null when there is neither.
export function searchVector(definition, coded) {
  const parts = [];
  if (definition) parts.push(normalised(definition));
  if (coded.length) parts.push(normalised(mean(coded)));
  return parts.length ? normalised(mean(parts)) : null;
}

// Every answer not in skip, closest to the search first:
// [{ index, closeness }]. A ranking, not a verdict: a definition is never
// as close to an answer as two answers are to each other, so there is no
// cut-off.
export function closestAnswers(vectors, search, skip = new Set()) {
  const found = [];
  vectors.forEach((vector, index) => { if (!skip.has(index)) found.push({ index, closeness: dot(vector, search) }); });
  return found.sort((a, b) => b.closeness - a.closeness);
}

// indexes: some answers, in the order they stand. The examples first, then the
// others by how similar they are to the examples.
export function similarFirst(vectors, indexes, examples) {
  const search = searchVector(null, examples.map((i) => vectors[i]));
  if (!search) return indexes;
  const isExample = new Set(examples);
  const others = indexes.filter((i) => !isExample.has(i)).map((i) => [i, dot(vectors[i], search)]).sort((a, b) => b[1] - a[1]);
  return [...indexes.filter((i) => isExample.has(i)), ...others.map(([i]) => i)];
}

// The same for answers compared sentence by sentence: each answer stands where
// its most similar sentence puts it. partsOf(i): the embeddings of its
// sentences. Returns the order, and for every answer that is no example its
// most similar sentence: index -> { sentence, similarity }.
export function similarSentenceFirst(indexes, partsOf, search, examples) {
  const nearest = new Map();
  for (const i of indexes) {
    if (examples.has(i)) continue;
    const scores = partsOf(i).map((part) => dot(part, search));
    const similarity = Math.max(...scores);
    nearest.set(i, { sentence: scores.indexOf(similarity), similarity });
  }
  const others = [...nearest.keys()].sort((a, b) => nearest.get(b).similarity - nearest.get(a).similarity);
  return { order: [...indexes.filter((i) => examples.has(i)), ...others], nearest };
}

// The same order, with what nearly repeats something higher up moved to the end,
// so that the first ones differ. vectorOf(x): the embedding x is compared by.
export const NEARLY_SAME = 0.85;
const MOST_VARIED = 30; // more than a list shows
export function variedFirst(order, vectorOf) {
  const varied = [];
  const repeats = [];
  for (const x of order) {
    const isRepeat = varied.length < MOST_VARIED && varied.some((kept) => dot(vectorOf(kept), vectorOf(x)) >= NEARLY_SAME);
    (isRepeat ? repeats : varied).push(x);
  }
  return [...varied, ...repeats];
}

// What such a list holds, in words: not the most similar answers, since those
// that say nearly the same are left for last.
export const similarThatDiffer = (n) => (n === 1 ? '1 similar answer' : `${n} similar answers that differ from each other`);

// The part most like the others where every example holds several, such as the
// sentence each coded answer most likely has its code for. partsOf(i): the
// embeddings of an example's parts. Starts from what the examples share as
// wholes and settles in a few rounds.
const ROUNDS = 3;
export function sharedPart(examples, partsOf, whole) {
  let shared = whole;
  for (let round = 0; round < ROUNDS; round += 1) {
    shared = searchVector(null, examples.map((i) => partsOf(i).reduce((best, part) => (dot(part, shared) > dot(best, shared) ? part : best))));
  }
  return shared;
}

// What the search was made from, in words, for the panel and the audit trail.
export function searchedWith(hasDefinition, codedCount) {
  const parts = [];
  if (hasDefinition) parts.push('its definition');
  if (codedCount) parts.push(`the ${codedCount === 1 ? 'answer' : `${codedCount} answers`} that ${codedCount === 1 ? 'has' : 'have'} it`);
  return parts.join(' and ');
}
