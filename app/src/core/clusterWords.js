// Epic H8: the typical words of each cluster, as evidence beside it, never
// as its name. Class-based TF-IDF as in BERTopic (Grootendorst 2022): a
// word's share of the cluster's words, weighted by how rare it is across
// all clusters. Stop words and de-identification placeholders are left
// out, and a word must be used by at least two students in the cluster.
// Round 5, S11: a word must also be clearly more common in the cluster
// than in all the items (lift of at least 1.5), so words spread evenly
// over every cluster (fikk, helt, ganske, godt) are not called typical.
import { wordsOf } from './keyness.js';

export const TYPICAL_WORDS = 8;
const MIN_STUDENTS = 2;
export const MIN_LIFT = 1.5;

// items: [{ text, personId }] as they show; groups: [{ indexes }].
// Returns one list of words per group, most typical first.
export function typicalWordsOf(items, groups, { stopWords = new Set(), top = TYPICAL_WORDS, head = null } = {}) {
  const perGroup = groups.map(({ indexes }) => {
    const counts = new Map();
    const people = new Map();
    let total = 0;
    for (const i of indexes) {
      for (const word of wordsOf(items[i].text, head, stopWords)) {
        if (stopWords.has(word) || word.length < 2) continue;
        counts.set(word, (counts.get(word) ?? 0) + 1);
        if (!people.has(word)) people.set(word, new Set());
        people.get(word).add(items[i].personId);
        total += 1;
      }
    }
    return { counts, people, total };
  });
  const overall = new Map();
  for (const g of perGroup) for (const [w, c] of g.counts) overall.set(w, (overall.get(w) ?? 0) + c);
  const grand = perGroup.reduce((s, g) => s + g.total, 0);
  const average = grand / Math.max(1, perGroup.length);
  const lift = (w, c, total) => (c / (total || 1)) / (overall.get(w) / (grand || 1));
  return perGroup.map(({ counts, people, total }) => [...counts]
    .filter(([w, c]) => people.get(w).size >= MIN_STUDENTS && lift(w, c, total) >= MIN_LIFT)
    .map(([w, c]) => ({ word: w, score: (c / (total || 1)) * Math.log(1 + average / overall.get(w)) }))
    .sort((a, b) => b.score - a.score || a.word.localeCompare(b.word, 'nb'))
    .slice(0, top)
    .map((x) => x.word));
}

// Expert review F3 (Nelson 2020: a pattern found by reading is confirmed
// with a second, computational test, such as counting its words on all the
// data). The pattern's typical words against the other answers to the same
// questions, each counted as answers that use it inside and outside.
// items: [{ text, personId }]; inside, outside: indexes into items.
// Returns [{ word, inside: { uses, of }, outside: { uses, of } }].
export function wordTest(items, inside, outside, { stopWords = new Set(), top = 5, head = null } = {}) {
  const [words = []] = typicalWordsOf(items, [{ indexes: inside }, { indexes: outside }], { stopWords, top, head });
  const sets = new Map();
  const wordsIn = (i) => { if (!sets.has(i)) sets.set(i, new Set(wordsOf(items[i].text, head))); return sets.get(i); };
  const count = (indexes, word) => ({ uses: indexes.filter((i) => wordsIn(i).has(word)).length, of: indexes.length });
  return words.map((word) => ({ word, inside: count(inside, word), outside: count(outside, word) }));
}
