// Challenge a code: once a researcher has coded on her own, the computer
// points at answers she may have missed (close in meaning to the coded
// ones, but not coded) and coded answers that may not fit (unlike the rest
// of the code). It never gives an agreement score: it points, she decides.
import { dot } from './neighbours.js';
import { SIMILAR } from './closeness.js';
import { wordCount } from './units.js';

const MIN_WORDS = 5; // shorter answers carry too little meaning to call "unlike"
const MIN_CODED = 3; // "unlike the others" needs others to compare with
const UNLIKE_MARGIN = 0.1; // this far below the code's typical closeness

// vectors: one unit-length vector per answer. coded: indexes of answers
// with the code. skip: indexes already decided ("Not this").
// Returns [{ index, nearest, similarity }] best first, where nearest is the
// closest coded answer, for the shared-word evidence.
export function closeButNotCoded(vectors, coded, skip = new Set()) {
  const codedSet = new Set(coded);
  const found = [];
  for (let i = 0; i < vectors.length; i++) {
    if (codedSet.has(i) || skip.has(i)) continue;
    let best = null;
    for (const j of coded) {
      const similarity = dot(vectors[i], vectors[j]);
      if (!best || similarity > best.similarity) best = { nearest: j, similarity };
    }
    if (best && best.similarity >= SIMILAR) found.push({ index: i, ...best });
  }
  return found.sort((a, b) => b.similarity - a.similarity);
}

// Coded answers that sit far from the rest of the code: their mean
// closeness to the other coded answers is well below the code's median.
// Very short answers are never flagged. kept: indexes already kept.
// Returns [{ index, closeness }] furthest first.
export function codedButUnlike(vectors, coded, texts, kept = new Set()) {
  if (coded.length < MIN_CODED) return [];
  const closeness = coded.map((i) => {
    const others = coded.filter((j) => j !== i);
    return { index: i, closeness: others.reduce((sum, j) => sum + dot(vectors[i], vectors[j]), 0) / others.length };
  });
  const sorted = closeness.map((c) => c.closeness).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  return closeness
    .filter((c) => c.closeness < median - UNLIKE_MARGIN && wordCount(texts[c.index]) >= MIN_WORDS && !kept.has(c.index))
    .sort((a, b) => a.closeness - b.closeness);
}

// The other code whose answers sit closest to one answer, as a "maybe".
// codeIndexes: Map(code -> [answer indexes]).
export function closestOtherCode(vectors, index, codeIndexes, except) {
  let best = null;
  for (const [code, indexes] of codeIndexes) {
    if (code === except || !indexes.length || indexes.includes(index)) continue;
    const mean = indexes.reduce((sum, j) => sum + dot(vectors[index], vectors[j]), 0) / indexes.length;
    if (!best || mean > best.mean) best = { code, mean };
  }
  return best && best.mean >= SIMILAR ? best.code : null;
}
