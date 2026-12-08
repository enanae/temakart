// Design round 30: where the answers on the Suggestions tab come from.
// - With a definition, the search reads it with the embedding model, with
//   the answers that have the code (design round 14, closeToCode.js): the
//   closest answers without the code, a ranking with no cut-off, so only
//   the first SEARCH_SHOWN are offered.
// - Without one, the answers close to a coded answer (challenge.js).
// - In Nelson's Pattern confirmation, a random sample of the answers
//   without the code (Nelson 2020: confirm on data the patterns were not
//   found in). The computer's view is hidden until the person decides, and
//   at the end the sample says how often the two agreed.
import { dot } from './neighbours.js';
import { SIMILAR } from './closeness.js';
import { randomPick } from './groupRuns.js';

export const SEARCH_SHOWN = 30;
export const SAMPLE_SIZE = 20;

// The coded answer closest to index: { nearest, similarity }, or nulls
// when nothing is coded yet.
export function nearestCoded(vectors, index, coded) {
  let best = { nearest: null, similarity: null };
  for (const j of coded) {
    if (j === index) continue;
    const similarity = dot(vectors[index], vectors[j]);
    if (best.similarity === null || similarity > best.similarity) best = { nearest: j, similarity };
  }
  return best;
}

// Search hits ([{ index, closeness }], closest first) as suggestions.
export function fromSearch(vectors, hits, coded, skip, shown = SEARCH_SHOWN) {
  return hits
    .filter(({ index }) => !skip.has(index))
    .slice(0, shown)
    .map(({ index, closeness }) => ({ index, closeness, same: [index], ...nearestCoded(vectors, index, coded) }));
}

// A fixed random sample of the answers without the code, by the seed.
export function sampleOf(uncoded, seed, size = SAMPLE_SIZE) {
  return randomPick(uncoded, [], size, seed);
}

// Whether the computer would have suggested the answer: as close to a
// coded answer as the Suggestions tab asks for.
export const wouldSuggest = (item) => item.similarity !== null && item.similarity >= SIMILAR;

// log: [{ added, suggested }], one per decision in the sample.
export function agreement(log) {
  const added = log.filter((d) => d.added).length;
  const suggested = log.filter((d) => d.suggested).length;
  const agreed = log.filter((d) => d.added === d.suggested).length;
  return { decided: log.length, added, suggested, agreed };
}

// Design round 42 (round 14 cause 6): a pattern's name is checked on a
// blind, mixed sample: half from the pattern's answers, half from the
// other answers to the same question, in an order set by the seed. The
// person says whether each fits the name before seeing whether it is in
// the cluster. inside, outside: answer indexes. [{ index, inside }].
export const PATTERN_HALF = 10;
export function patternSample(inside, outside, seed, half = PATTERN_HALF) {
  const picked = [
    ...randomPick(inside, [], half, seed).map((index) => ({ index, inside: true })),
    ...randomPick(outside, [], half, seed + 2).map((index) => ({ index, inside: false })),
  ];
  const order = randomPick(picked.map((_, n) => n), [], picked.length, seed + 4);
  return order.map((n) => picked[n]);
}

// decided: [{ inside, fits }]. How many fit the name, inside and outside.
export function patternFit(decided) {
  const part = (inside) => { const d = decided.filter((x) => x.inside === inside); return { fits: d.filter((x) => x.fits).length, of: d.length }; };
  return { inside: part(true), outside: part(false) };
}

// What the result means, in one line. Most inside fit and few outside:
// the name describes the cluster. Few inside: rename or read again. Many
// outside: the name is wider than the cluster. "Most" and "few" are
// halves, said as halves, so the line never claims more than it counts.
export function patternFitReading({ inside, outside }) {
  if (!inside.of) return '';
  const most = inside.fits * 2 > inside.of;
  const wide = outside.of > 0 && outside.fits * 2 >= outside.of;
  if (most && !wide) return 'More than half the answers from the cluster fit the name, and fewer than half from outside: the name describes the cluster.';
  if (most && wide) return 'The name fits the cluster, but also half or more of the answers outside it: the name is wider than the cluster. Narrow it, or read what the outside answers share.';
  return 'Half or fewer of the answers from the cluster fit the name: rename it, or read the cluster again before you rely on it.';
}

// A small number from a code's name, so each code gets its own sample.
export function seedFor(seed, code) {
  let h = seed >>> 0;
  for (const ch of code.toLocaleLowerCase()) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0;
  return h;
}
