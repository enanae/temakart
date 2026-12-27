// The sentence of a similar answer that has the most words in common with
// the answer being coded. Shown in the coding step, so a similar answer
// can be cut to one line of sight without losing the whole answer
// (coding screen walk, 2026-12-06). Plain word overlap, not the model:
// people can check it by eye, and it costs nothing on a weak laptop.
import { STOP_WORDS } from './stopWords.js';

const STOP = new Set(STOP_WORDS);
const MIN_LETTERS = 3;

// Lower-case words of three letters or more that are not stop words.
export function contentWords(text) {
  const words = text.toLocaleLowerCase('nb').match(/\p{L}+/gu) ?? [];
  return new Set(words.filter((w) => w.length >= MIN_LETTERS && !STOP.has(w)));
}

// Sentences as [start, end) ranges in text: a sentence ends after . ! ? or
// … followed by white space, or at a line break.
export function sentenceRanges(text) {
  const ranges = [];
  const ends = /[.!?…]+(?=\s)|\n+/g;
  let start = 0;
  for (let m = ends.exec(text); m; m = ends.exec(text)) {
    const end = m[0].startsWith('\n') ? m.index : m.index + m[0].length;
    if (text.slice(start, end).trim()) ranges.push(trimmed(text, start, end));
    start = m.index + m[0].length;
  }
  if (text.slice(start).trim()) ranges.push(trimmed(text, start, text.length));
  return ranges;
}

function trimmed(text, start, end) {
  while (start < end && /\s/.test(text[start])) start++;
  while (end > start && /\s/.test(text[end - 1])) end--;
  return { start, end };
}

// { start, end, shared }: the range in `text` of the sentence sharing the
// most content words with `other`, the first one on a tie. shared is that
// count, or the sum of what each word weighs (weigh: SharedWords.weight,
// so that filler many answers have does not count); 0 means no sentence
// shares a word that counts, and the first one is given.
export function closestSentence(text, other, weigh = () => 1) {
  const theirs = contentWords(other);
  let best = null;
  for (const range of sentenceRanges(text)) {
    let shared = 0;
    for (const word of contentWords(text.slice(range.start, range.end))) if (theirs.has(word)) shared += weigh(word);
    if (!best || shared > best.shared) best = { ...range, shared };
  }
  return best ?? { start: 0, end: text.length, shared: 0 };
}
