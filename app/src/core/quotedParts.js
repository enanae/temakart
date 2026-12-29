// Which words of an answer a quote holds (29 Dec 2026). A person picks the
// sentence that says it, or a few of them: in three of three simulated
// sessions a quote could only be the whole answer, so the sentence was copied
// as plain text and nothing tied it to the student any more. A quote is one
// or more stretches of one answer, in the answer's own order; what lies
// between them is left out and marked (core/quotes.js).
import { sentenceRanges } from './closestSentence.js';

const overlap = (a, b) => a.from < b.to && b.from < a.to;

// The stretches a quote holds: [{ from, to }].
export function stretchesOf({ from, to, leftOut = [] }) {
  const ends = [...leftOut.map((gap) => gap.from), to];
  const starts = [from, ...leftOut.map((gap) => gap.to)];
  return starts.map((start, i) => ({ from: start, to: ends[i] }));
}

// Stretches as a quote's place { from, to, leftOut }. Stretches with only
// spaces between them are one.
export function placeOf(text, stretches) {
  const joined = [];
  for (const { from, to } of [...stretches].sort((a, b) => a.from - b.from)) {
    const last = joined.at(-1);
    if (last && !text.slice(last.to, from).trim()) last.to = Math.max(last.to, to);
    else joined.push({ from, to });
  }
  const leftOut = joined.slice(1).map((stretch, i) => ({ from: joined[i].to, to: stretch.from }));
  return { from: joined[0].from, to: joined.at(-1).to, leftOut };
}

// The answer's sentences within a stretch of it: [{ from, to }].
export function sentencesIn(text, within = { from: 0, to: text.length }) {
  return sentenceRanges(text)
    .map(({ start, end }) => ({ from: Math.max(start, within.from), to: Math.min(end, within.to) }))
    .filter(({ from, to }) => to > from);
}

export const holds = (stretches, sentence) => stretches.some((stretch) => overlap(stretch, sentence));

// The quote with this sentence added.
export const withSentence = (text, quote, sentence) => placeOf(text, [...stretchesOf(quote), sentence]);

// The quote without the words of this sentence, or null if none are left.
export function withoutSentence(text, quote, sentence) {
  const left = stretchesOf(quote).flatMap((stretch) => (overlap(stretch, sentence)
    ? [{ from: stretch.from, to: sentence.from }, { from: sentence.to, to: stretch.to }]
    : [stretch])).map((stretch) => trimmed(text, stretch)).filter(({ from, to }) => to > from);
  return left.length ? placeOf(text, left) : null;
}

function trimmed(text, { from, to }) {
  while (from < to && /\s/.test(text[from])) from += 1;
  while (to > from && /\s/.test(text[to - 1])) to -= 1;
  return { from, to };
}

const LETTER = /[\p{L}\p{N}-]/u;

// Selected words, without the spaces around them and with whole words at both
// ends. Null when nothing but spaces is selected.
export function wholeWords(text, selected) {
  const { from, to } = trimmed(text, selected);
  if (to <= from) return null;
  let [start, end] = [from, to];
  while (start > 0 && LETTER.test(text[start]) && LETTER.test(text[start - 1])) start -= 1;
  while (end < text.length && LETTER.test(text[end - 1]) && LETTER.test(text[end])) end += 1;
  return { from: start, to: end };
}
