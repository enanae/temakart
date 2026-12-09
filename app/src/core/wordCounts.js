// Epic C3: word frequencies, per group and per student. Each word shows
// its uses and the number of students who used it, side by side, since a
// word one student repeats is not a word many students share. Placeholders
// from de-identification are never counted; stop words are left out. It
// needs no embedding model.
import { wordsOf, wordPairsOf } from './keyness.js';
import { STOP_WORDS, SPOKEN_FILLERS } from './stopWords.js';

// The stop words in use: the shipped list with the person's own changes.
// changes: { added: [word], removed: [word] }.
// fillers: also leave out the spoken fillers (round 4, R18). The person's
// own changes win over both lists.
export function stopWordsOf(changes = {}, { fillers = false } = {}) {
  const words = new Set(fillers ? [...STOP_WORDS, ...SPOKEN_FILLERS] : STOP_WORDS);
  for (const w of changes.removed ?? []) words.delete(w);
  for (const w of changes.added ?? []) words.add(w);
  return words;
}

// Round 16 cause B2: words that carry meaning in a text, leaving out stop
// words and spoken fillers ("Hmm, nei, tror ikke det" has one). The
// computer's lists of the least typical answers and outliers skip answers
// with fewer than MEANING_FLOOR, which are far from the rest only because
// they say almost nothing.
export const MEANING_FLOOR = 3;
const NOT_MEANING = stopWordsOf({}, { fillers: true });
export function meaningWordCount(text) {
  return wordsOf(text).filter((w) => !NOT_MEANING.has(w)).length;
}
export const saysEnough = (text) => meaningWordCount(text) >= MEANING_FLOOR;

// texts: [{ text, personId }], as they show. groupOf(personId) gives the
// group's key, or null to count without groups. Returns words, most used
// first: [{ word, uses, students, forms: [{ form, uses }], byGroup: { key:
// { uses, students } } }],
// and the number of words counted.
export function wordFrequencies(texts, { stopWords = new Set(), groupOf = () => null, head = null } = {}) {
  const found = new Map();
  let counted = 0;
  for (const { text, personId } of texts) {
    const group = groupOf(personId);
    for (const { word: written, head: word } of wordPairsOf(text, head, stopWords)) {
      if (stopWords.has(word)) continue;
      counted += 1;
      if (!found.has(word)) found.set(word, { word, uses: 0, people: new Set(), byGroup: new Map(), forms: new Map() });
      const row = found.get(word);
      row.uses += 1;
      row.forms.set(written, (row.forms.get(written) ?? 0) + 1);
      row.people.add(personId);
      if (group !== null) {
        if (!row.byGroup.has(group)) row.byGroup.set(group, { uses: 0, people: new Set() });
        const cell = row.byGroup.get(group);
        cell.uses += 1;
        cell.people.add(personId);
      }
    }
  }
  const words = [...found.values()].map(({ word, uses, people, byGroup, forms }) => ({
    word,
    uses,
    students: people.size,
    // Design round 63: the forms counted in this row, most used first.
    forms: [...forms].map(([form, n]) => ({ form, uses: n })).sort((a, b) => b.uses - a.uses || a.form.localeCompare(b.form, 'nb')),
    byGroup: Object.fromEntries([...byGroup].map(([key, cell]) => [key, { uses: cell.uses, students: cell.people.size }])),
  })).sort((a, b) => b.uses - a.uses || b.students - a.students || a.word.localeCompare(b.word, 'nb'));
  return { words, counted };
}

// One student's words, most used first: [{ word, uses }].
export function wordsOfStudent(texts, personId, stopWords = new Set(), head = null) {
  const counts = new Map();
  for (const t of texts) {
    if (t.personId !== personId) continue;
    for (const word of wordsOf(t.text, head, stopWords)) if (!stopWords.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts].map(([word, uses]) => ({ word, uses })).sort((a, b) => b.uses - a.uses || a.word.localeCompare(b.word, 'nb'));
}
