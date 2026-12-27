// Challenge a code: once a researcher has coded on her own, the computer
// points at answers she may have missed (close in meaning to the coded
// ones, but not coded) and coded answers that may not fit (unlike the rest
// of the code). It never gives an agreement score: it points, she decides.
import { dot } from './neighbours.js';
const MIN_CODED = 3; // "unlike the others" needs others to compare with
const UNLIKE_MARGIN = 0.1; // this far below the code's typical closeness

// vectors: one unit-length vector per answer. coded: indexes of answers
// with the code. similar: the similarity from which two answers look alike
// (closeness.js). skip: indexes already decided ("Not this").
// Returns [{ index, nearest, similarity }] best first, where nearest is the
// closest coded answer, for the shared-word evidence.
export function closeButNotCoded(vectors, coded, similar, skip = new Set()) {
  const codedSet = new Set(coded);
  const found = [];
  for (let i = 0; i < vectors.length; i++) {
    if (codedSet.has(i) || skip.has(i)) continue;
    let best = null;
    for (const j of coded) {
      const similarity = dot(vectors[i], vectors[j]);
      if (!best || similarity > best.similarity) best = { nearest: j, similarity };
    }
    if (best && best.similarity >= similar) found.push({ index: i, ...best });
  }
  return found.sort((a, b) => b.similarity - a.similarity);
}

// Coded answers that sit far from the rest of the code: their mean
// closeness to the other coded answers is well below the code's median.
// kept: indexes already kept. Short answers are flagged like any other
// (design round "Short answers and non-answers", 9 Dec: on a survey most
// short answers are real ones, such as "Uenighet", and they are not
// flagged more often than long ones). Non-answers are left out before.
// Returns [{ index, closeness }] furthest first.
export function codedButUnlike(vectors, coded, kept = new Set()) {
  const spread = closenessWithin(vectors, coded);
  if (!spread) return [];
  return spread.all
    .filter((c) => c.closeness < spread.cut && !kept.has(c.index))
    .sort((a, b) => a.closeness - b.closeness);
}

// How close each coded answer is to the rest of its code, and the line
// below which an answer counts as unlike the rest (design round 51: the
// "Why this one" strip draws exactly what the computer measured).
// Returns { all: [{ index, closeness }], cut } or null with too few answers.
export function closenessWithin(vectors, coded) {
  if (coded.length < MIN_CODED) return null;
  const all = coded.map((i) => {
    const others = coded.filter((j) => j !== i);
    return { index: i, closeness: others.reduce((sum, j) => sum + dot(vectors[i], vectors[j]), 0) / others.length };
  });
  const sorted = all.map((c) => c.closeness).sort((a, b) => a - b);
  return { all, cut: sorted[Math.floor(sorted.length / 2)] - UNLIKE_MARGIN };
}

// The other code whose answers sit closest to one answer, as a "maybe".
// codeIndexes: Map(code -> [answer indexes]). similar: as above.
export function closestOtherCode(vectors, index, codeIndexes, except, similar) {
  let best = null;
  for (const [code, indexes] of codeIndexes) {
    if (code === except || !indexes.length || indexes.includes(index)) continue;
    const mean = indexes.reduce((sum, j) => sum + dot(vectors[index], vectors[j]), 0) / indexes.length;
    if (!best || mean > best.mean) best = { code, mean };
  }
  return best && best.mean >= similar ? best.code : null;
}

// Codes from a KODER column belong to a whole student, so they sit on all
// of that student's answers. To challenge such a code fairly, each student
// counts with one answer: the one that fits the code best.
// groups: arrays of answer indexes, one array per student who has the code
// (one index for an answer coded by hand). Answers coded by hand are fixed.
// A student's answer is chosen by how close it comes to the best-fitting
// answer of every other student, repeated until the choice settles.
// Returns one index per group, in order.
export function pickAnswers(vectors, groups, rounds = 4) {
  const fit = (i, others) => others.reduce((sum, g) => sum + Math.max(...g.map((j) => dot(vectors[i], vectors[j]))), 0) / others.length;
  let picks = groups.map((g) => g[0]);
  for (let round = 0; round < rounds; round++) {
    const next = groups.map((group, k) => {
      if (group.length === 1) return group[0];
      // First round: every answer of the other students; then their picks.
      const others = groups.filter((_, m) => m !== k).map((g, m) => (round === 0 || g.length === 1 ? g : [picks[m < k ? m : m + 1]]));
      if (!others.length) return group[0];
      return group.reduce((best, i) => (fit(i, others) > fit(best, others) ? i : best), group[0]);
    });
    if (next.every((v, k) => v === picks[k])) break;
    picks = next;
  }
  return picks;
}

// The same words, whatever their capitals, spaces or end stop.
export const sameText = (text) => text.toLocaleLowerCase().replace(/\s+/g, ' ').replace(/[\s.!?…]+$/, '').trim();

// Answers in a challenge list with exactly the same text are one decision.
// list: [{ index, ... }] best first. Returns the same items, each first
// answer of its text with `same`: every index with that text, in order.
export function groupSameText(list, texts) {
  const byText = new Map();
  const out = [];
  for (const item of list) {
    const key = sameText(texts[item.index]);
    const first = byText.get(key);
    if (first) { first.same.push(item.index); continue; }
    const grouped = { ...item, same: [item.index] };
    byText.set(key, grouped);
    out.push(grouped);
  }
  return out;
}
