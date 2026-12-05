// Epic H9: word pairs, scored with log-Dice (Rychlý 2008):
// 14 + log2(2 f(xy) / (f(x) + f(y))). The highest possible score is 14;
// it does not grow with the size of the corpus, so it can be compared
// between files.
//
//   collocations    two words within SPAN words of each other in a paragraph
//   co-occurrence   two words in the same text (answer or paragraph), the
//                   word co-occurrence network as a list: each word with its
//                   strongest partners
//
// Stop words and placeholders are left out. A pair must be seen MIN_PAIR
// times and used by at least two students, because 200 short answers give
// few reliable pairs, and one student repeating a phrase is not a pattern.
import { wordsOf } from './keyness.js';

export const SPAN = 3;
export const MIN_PAIR = 3;
const MIN_STUDENTS = 2;
export const PARTNERS = 5;

// A pair cannot be more common than its rarer word; windows that overlap
// could count it more often, so it is capped there.
const logDice = (pair, a, b) => 14 + Math.log2((2 * Math.min(pair, a, b)) / (a + b));
const key = (a, b) => (a < b ? `${a}\u0000${b}` : `${b}\u0000${a}`);

function score(pairs, single) {
  return [...pairs].filter(([, p]) => p.count >= MIN_PAIR && p.people.size >= MIN_STUDENTS).map(([k, p]) => {
    const [a, b] = k.split('\u0000');
    return { a, b, count: p.count, students: p.people.size, logDice: logDice(p.count, single.get(a), single.get(b)) };
  }).sort((x, y) => y.logDice - x.logDice || y.count - x.count || x.a.localeCompare(y.a, 'nb'));
}

const add = (pairs, k, personId) => {
  if (!pairs.has(k)) pairs.set(k, { count: 0, people: new Set() });
  const p = pairs.get(k);
  p.count++;
  p.people.add(personId);
};

// texts: [{ text, personId }] (paragraphs). Returns pairs, best first.
export function collocations(texts, stopWords = new Set()) {
  const single = new Map();
  const pairs = new Map();
  for (const { text, personId } of texts) {
    const words = wordsOf(text).filter((w) => w.length > 1 && !stopWords.has(w));
    words.forEach((w, i) => {
      single.set(w, (single.get(w) ?? 0) + 1);
      const partners = new Set(words.slice(i + 1, i + 1 + SPAN).filter((x) => x !== w));
      for (const x of partners) add(pairs, key(w, x), personId);
    });
  }
  return score(pairs, single);
}

// texts: [{ text, personId }] (answers or paragraphs). Counts texts, not
// uses. Returns { pairs, network: [{ word, partners: [{ word, logDice }] }] }.
export function coOccurrence(texts, stopWords = new Set()) {
  const single = new Map();
  const pairs = new Map();
  for (const { text, personId } of texts) {
    const words = [...new Set(wordsOf(text).filter((w) => w.length > 1 && !stopWords.has(w)))].sort();
    for (const w of words) single.set(w, (single.get(w) ?? 0) + 1);
    for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) add(pairs, key(words[i], words[j]), personId);
  }
  const scored = score(pairs, single);
  const byWord = new Map();
  for (const p of scored) {
    for (const [w, other] of [[p.a, p.b], [p.b, p.a]]) {
      if (!byWord.has(w)) byWord.set(w, []);
      if (byWord.get(w).length < PARTNERS) byWord.get(w).push({ word: other, logDice: p.logDice, count: p.count });
    }
  }
  const network = [...byWord].map(([word, partners]) => ({ word, partners, texts: single.get(word) }))
    .sort((x, y) => y.partners.length - x.partners.length || y.texts - x.texts || x.word.localeCompare(y.word, 'nb'));
  return { pairs: scored, network };
}
