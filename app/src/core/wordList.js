// Design round 59 (8 Dec 2026, short Norwegian survey answers): one word
// list that every word tool reads. A word the person studies keeps the
// forms they add to it (project.wordForms), and a form may hold a wildcard
// anywhere: "samarbeid*" (samarbeidet, samarbeidspartner), "*arbeid"
// (gruppearbeid, tverrfaglig arbeid as one compound) or "team*". Norwegian
// writes compounds as one word, so a prefix alone misses most of them.
// The concordance, the term check, word frequencies, keywords (keyness),
// typical words of clusters and topic models all count a form under its
// head word.

import { lemmaRule } from './lemmas.js';

const LETTERS = '[\\p{L}\\p{N}-]*';
const escapeRegExp = (text) => text.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

export const hasWildcard = (form) => String(form).includes('*');

// The regular-expression source of one word or form: a "*" stands for any
// letters, and the rest is taken as written.
export const formSource = (form) => escapeRegExp(String(form).trim().toLocaleLowerCase('nb')).replace(/\*/g, LETTERS);

// True when a word as written is this form: the same word, or a match of
// the whole word when the form has a wildcard.
export function isForm(form, word) {
  const f = String(form).trim().toLocaleLowerCase('nb');
  const w = String(word).toLocaleLowerCase('nb');
  if (!hasWildcard(f)) return f === w;
  return new RegExp(`^${formSource(f)}$`, 'u').test(w);
}

// wordForms: { head: [forms] }. Returns head(word): the head word a word
// is counted under, or the word itself. Exact forms are looked up; forms
// with a wildcard are tried in turn, the longest first.
export function headOf(wordForms = {}) {
  const exact = new Map();
  const globs = [];
  for (const [head, forms] of Object.entries(wordForms)) {
    for (const form of [head, ...(forms ?? [])]) {
      const f = String(form).trim().toLocaleLowerCase('nb');
      if (!f || (f === head && !hasWildcard(f))) continue;
      if (hasWildcard(f)) globs.push({ head, pattern: new RegExp(`^${formSource(f)}$`, 'u'), length: f.length });
      else if (!exact.has(f)) exact.set(f, head);
    }
  }
  if (!exact.size && !globs.length) return (word) => word;
  globs.sort((a, b) => b.length - a.length);
  const known = new Map();
  return (word) => {
    if (exact.has(word)) return exact.get(word);
    if (!globs.length) return word;
    if (!known.has(word)) known.set(word, globs.find((g) => g.pattern.test(word))?.head ?? word);
    return known.get(word);
  };
}

// Design round 63 (9 Dec 2026, decided A2): one setting, "Count words as",
// that every word tool, topic models and the report read. All forms of a
// word count together (lemmatisation, lemmas.js), unless the person counts
// words as written. The person's own forms come first; a form they
// separated stays as written; a reading they picked wins.
export const COUNT_AS = Object.freeze({ FORMS: 'forms', LEMMAS: 'lemmas' });

// The rule for a project: head(word, before). lexicon: lemmas.js's
// parseLexicon result, or null while it loads (words count as written
// until then). asWritten: a look at one table as written, not saved.
export function wordRule(project, lexicon, { asWritten = false } = {}) {
  const own = headOf(project.wordForms);
  if (asWritten || project.countWordsAs !== COUNT_AS.LEMMAS || !lexicon) return own;
  const rule = lemmaRule(lexicon, { separated: new Set(project.separatedForms), picked: project.pickedReadings });
  const head = (word, before) => {
    const mine = own(word);
    return mine !== word ? mine : rule.head(word, before);
  };
  head.why = rule.why;
  // The dictionary's word for a form the person counts on its own, so a
  // search term can offer it back.
  let plain = null;
  head.dictionary = (word) => (plain ??= lemmaRule(lexicon, { picked: project.pickedReadings })).head(word);
  return head;
}
