// Epic H8: the typical words of each cluster, as evidence beside it, never
// as its name. Class-based TF-IDF as in BERTopic (Grootendorst 2022): a
// word's share of the cluster's words, weighted by how rare it is across
// all clusters. Stop words and de-identification placeholders are left
// out, and a word must be used by at least two students in the cluster.
import { wordsOf } from './keyness.js';

export const TYPICAL_WORDS = 8;
const MIN_STUDENTS = 2;

// items: [{ text, personId }] as they show; groups: [{ indexes }].
// Returns one list of words per group, most typical first.
export function typicalWordsOf(items, groups, { stopWords = new Set(), top = TYPICAL_WORDS } = {}) {
  const perGroup = groups.map(({ indexes }) => {
    const counts = new Map();
    const people = new Map();
    let total = 0;
    for (const i of indexes) {
      for (const word of wordsOf(items[i].text)) {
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
  const average = perGroup.reduce((s, g) => s + g.total, 0) / Math.max(1, perGroup.length);
  return perGroup.map(({ counts, people, total }) => [...counts]
    .filter(([w]) => people.get(w).size >= MIN_STUDENTS)
    .map(([w, c]) => ({ word: w, score: (c / (total || 1)) * Math.log(1 + average / overall.get(w)) }))
    .sort((a, b) => b.score - a.score || a.word.localeCompare(b.word, 'nb'))
    .slice(0, top)
    .map((x) => x.word));
}
