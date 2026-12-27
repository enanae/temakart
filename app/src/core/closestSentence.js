// An answer's sentences and its content words, for showing which sentence of
// a similar answer matches (matchingSentences.js) and for coding a sentence.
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
