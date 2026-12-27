// Searching the answers with a sentence of the person's own (design round
// of 27 Dec 2026, option B). The sentence is embedded like any answer, and
// the most similar answers are listed. It is a ranking and no verdict: the
// same method finds the right theme for about half of the first 20 answers
// from a definition and for a quarter from a single word (closeToCode.js),
// so the list has an end, says what it can miss, and every answer is read.
import { closestAnswers, searchVector } from './closeToCode.js';

const MOST_FOUND = 20;
const SHARE_FOUND = 0.1;
const FEW_WORDS = 2;

// How many answers a search lists: 20, or a tenth of a small file, so that
// a search never returns most of the answers.
export const searchSize = (count) => Math.min(MOST_FOUND, Math.ceil(count * SHARE_FOUND));

// A word or two finds clearly fewer answers that fit than a sentence does.
export const isFewWords = (text) => text.trim().split(/\s+/).length <= FEW_WORDS;

// The indexes of the answers most similar to the sentence, most similar
// first. mayFind(i): whether an answer is searched at all (a first sample,
// answers set aside as non-answers).
export function searchAnswers(vectors, sentence, mayFind = () => true) {
  const skip = new Set(vectors.map((_, i) => i).filter((i) => !mayFind(i)));
  const searched = vectors.length - skip.size;
  return closestAnswers(vectors, searchVector(sentence, []), skip).slice(0, searchSize(searched)).map(({ index }) => index);
}
