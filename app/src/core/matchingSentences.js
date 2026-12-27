// Which sentence of one answer matches which sentence of another (design
// round of 27 Dec 2026, "Help people judge similar answers"). A similar
// answer is seldom alike as a whole: on the made-up interviews an answer of
// four to six sentences matches its five similar answers in two or more
// different sentences 85 times in 100. So the two that match are shown
// together, as constant comparison sets incident beside incident (Glaser
// and Strauss 1967) and structure mapping aligns before it compares
// (Gentner and Markman 1997).
//
// Plain spelling, not the model: people can check it by eye, and it costs
// nothing on a weak laptop. First the two sentences that share the most
// unusual words, at least two: with one in common they said the same in
// 77 % of cases, with two in 92 %, with three in 98 %. Failing that, two
// that are spelled almost the same, which finds short sentences and the
// same sentence in Bokmål and Nynorsk: misses fell from 192 to 109 of 2,248
// with no more wrong ones.
import { contentWords, sentenceRanges } from './closestSentence.js';

const LEAST_SHARED = 2;
const SPELLED_ALIKE = 0.65; // 0.55 to 0.7 gave nearly the same result

const partsOf = (text) => sentenceRanges(text).map((range) => {
  const sentence = text.slice(range.start, range.end);
  return { range, words: contentWords(sentence), pairs: letterPairs(sentence) };
});

// How often each pair of neighbouring letters occurs, without punctuation.
function letterPairs(sentence) {
  const letters = (sentence.toLocaleLowerCase('nb').match(/\p{L}+/gu) ?? []).join(' ');
  const counts = new Map();
  for (let i = 0; i < letters.length - 1; i++) {
    const pair = letters.slice(i, i + 2);
    counts.set(pair, (counts.get(pair) ?? 0) + 1);
  }
  return { counts, total: Math.max(0, letters.length - 1) };
}

// Dice's coefficient on letter pairs: 1 for the same spelling, 0 for none
// in common.
function spellingAlike(a, b) {
  const total = a.total + b.total;
  if (!total) return 0;
  let shared = 0;
  for (const [pair, count] of a.counts) shared += Math.min(count, b.counts.get(pair) ?? 0);
  return (2 * shared) / total;
}

function sharedWeight(mine, theirs, weigh) {
  const weights = [...mine.words].filter((word) => theirs.words.has(word)).map(weigh).filter((weight) => weight > 0);
  return weights.length < LEAST_SHARED ? 0 : weights.reduce((sum, weight) => sum + weight, 0);
}

const highest = (candidates, score) => candidates.reduce((best, one) => (score(one) > (best ? score(best) : 0) ? one : best), null);

// { here, there }: the ranges in `text` and in `other` of the two sentences
// that match, or null when no two do. weigh(word): how unusual a word is, 0
// for one that is too common to count (SharedWords.weight).
export function matchingSentences(text, other, weigh) {
  const others = partsOf(other);
  const candidates = partsOf(text).flatMap((mine) => others.map((theirs) => ({
    here: mine.range,
    there: theirs.range,
    weight: sharedWeight(mine, theirs, weigh),
    alike: spellingAlike(mine.pairs, theirs.pairs),
  })));
  const best = highest(candidates, ({ weight }) => weight)
    ?? highest(candidates.filter(({ alike }) => alike >= SPELLED_ALIKE), ({ alike }) => alike);
  return best && { here: best.here, there: best.there };
}

// The matches, those with the same sentence of the open answer together, in
// the order their first one came; the ones without a match last. entries:
// [{ match }], most similar first.
export function bySentence(entries) {
  const groups = new Map();
  for (const entry of entries) {
    const at = entry.match?.here.start ?? null;
    groups.set(at, [...(groups.get(at) ?? []), entry]);
  }
  const unmatched = groups.get(null) ?? [];
  groups.delete(null);
  return [...groups.values()].flat().concat(unmatched);
}

// Whether most similar answers match a sentence, so that the sentences can
// order the list.
export const mostMatch = (entries) => entries.filter(({ match }) => match).length > entries.length / 2;
