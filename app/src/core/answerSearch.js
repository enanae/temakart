// Searching the answers with a sentence of the person's own (design round
// of 27 Dec 2026, option B). The sentence is embedded like any answer, and
// the most similar answers are listed. It is a ranking and no verdict: the
// same method finds the right theme for about half of the first 20 answers
// from a definition and for a quarter from a single word (closeToCode.js),
// so the list has an end, says what it can miss, and every answer is read.
import { dot } from './neighbours.js';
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

// The one of the ranges whose vector is most similar to the sentence, and
// how similar it is.
export function mostSimilarRange(ranges, vectors, sentence) {
  const scores = vectors.map((vector) => dot(vector, sentence));
  const similarity = Math.max(...scores);
  return { range: ranges[scores.indexOf(similarity)], similarity };
}

// Whether the found answers are so unlike the sentence that the answers may
// not mention it at all. similarities: of each found answer's most similar
// sentence. Measured on the made-up interviews (27 Dec 2026): the best was
// 0.45 to 0.79 for 26 sentences on what they talk about and 0.31 to 0.35 for
// 3 on something else. It says nothing about one answer: under the line, a
// third still fitted. The Norwegian model on the made-up survey: 0.49 to
// 0.95 for 12 sentences and 0.22 to 0.41 for 8 on something else.
// scale: the model's (closeness.js).
export const mayNotBeMentioned = (similarities, scale) => similarities.length > 0 && Math.max(...similarities) < scale.mentioned;
