// Design round 61 (8 Dec 2026): a search term as a dictionary entry in
// summative content analysis. A term has a name of its own and several
// words that count as one idea (samarbeid, team, sammen for "Cooperation";
// a dictionary category in Neuendorf 2017 and WordStat). Its count is
// checked on a blind, mixed sample: answers with a hit and answers to the
// same questions without one, read whole with nothing marked, each judged
// about the idea or not (Grimmer and Stewart 2013; Muddiman, McGregor and
// Stroud 2019). The marks are judgements in the shared store (design round
// 57): unit { answer }, label term:<word>, role fits or does not fit.
// Precision and the share missed are worked out, never stored.
import { ROLES } from './judgements.js';
import { hasWildcard, isForm } from './wordList.js';

export const CHECK_HALF = 10;

export const termLabel = (key) => `term:${key}`;

// The words a term counts, the term's own word first.
export const termWords = (project, key) => [key, ...project.formsOf(key)];

// The word of the term that a use belongs to: the word itself, a form
// with a wildcard that matches it, or (design round 63) the word the
// project's rule counts it under, so "samarbeidet" belongs to "samarbeid".
export function wordOfUse(words, match, head = null) {
  const use = match.toLocaleLowerCase('nb');
  const fits = (w) => isForm(w, use) || (head && !hasWildcard(w) && head(use) === head(w.toLocaleLowerCase('nb')));
  return words.find((w) => isForm(w, use)) ?? words.find(fits) ?? words[0];
}

// The first use of the term in a text, or null.
export function firstUse(words, text, head = null) {
  for (const match of text.matchAll(/\p{L}[\p{L}\p{N}-]*/gu)) {
    const use = match[0].toLocaleLowerCase('nb');
    if (words.some((w) => isForm(w, use) || (head && !hasWildcard(w) && head(use) === head(w.toLocaleLowerCase('nb'))))) return match[0];
  }
  return null;
}

// lines: a concordance's lines. Returns [{ word, uses }] in the term's
// order, and the answers each word was found in.
export function usesByWord(words, lines, answerOf, head = null) {
  const uses = new Map(words.map((w) => [w, 0]));
  const answers = new Map(words.map((w) => [w, new Set()]));
  for (const line of lines) {
    const word = wordOfUse(words, line.match, head);
    uses.set(word, uses.get(word) + 1);
    answers.get(word).add(answerOf(line));
  }
  return { list: words.map((word) => ({ word, uses: uses.get(word) })), answers };
}

// Design round 63: the written forms behind each word of a term that the
// counting rule joined to it (the dictionary's work, not the person's).
// Returns Map word -> [{ form, uses }], most uses first.
export function joinedFormsOf(words, lines, head = null) {
  const out = new Map(words.map((w) => [w, new Map()]));
  for (const line of lines) {
    const form = line.match.toLocaleLowerCase('nb');
    if (words.some((w) => isForm(w, form))) continue;
    const forms = out.get(wordOfUse(words, form, head));
    forms.set(form, (forms.get(form) ?? 0) + 1);
  }
  return new Map([...out].map(([w, forms]) => [w, [...forms].map(([form, uses]) => ({ form, uses })).sort((a, b) => b.uses - a.uses || a.form.localeCompare(b.form, 'nb'))]));
}

// Design round 63: compounds that end in a term's word (prosjektgruppa for
// gruppe), offered to the person and never counted until they add one.
// texts: [{ text }]. Returns [{ word, uses }] by the compound's own lemma.
export const MOST_COMPOUNDS = 8;
const MIN_FIRST_PART = 3;
export function compoundsEndingIn(words, texts, head) {
  if (!head) return [];
  const ends = words.filter((w) => !hasWildcard(w)).map((w) => head(w.toLocaleLowerCase('nb')));
  const counted = new Set(ends);
  const found = new Map();
  for (const { text } of texts) {
    for (const match of text.matchAll(/\p{L}[\p{L}\p{N}-]*/gu)) {
      const token = match[0].toLocaleLowerCase('nb');
      if (words.some((w) => isForm(w, token))) continue;
      const lemma = head(token);
      if (counted.has(lemma) || !ends.some((end) => lemma.length >= end.length + MIN_FIRST_PART && lemma.endsWith(end))) continue;
      found.set(lemma, (found.get(lemma) ?? 0) + 1);
    }
  }
  return [...found].map(([word, uses]) => ({ word, uses }))
    .sort((a, b) => b.uses - a.uses || a.word.localeCompare(b.word, 'nb')).slice(0, MOST_COMPOUNDS);
}

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// hits: ids of answers with a use; others: ids of answers to the same
// questions without one. Returns [{ id, hit }] in a mixed order, so the
// reader cannot tell which half an answer comes from.
export function drawTermSample(hits, others, random = Math.random, half = CHECK_HALF) {
  const picked = [
    ...shuffled(hits, random).slice(0, half).map((id) => ({ id, hit: true })),
    ...shuffled(others, random).slice(0, half).map((id) => ({ id, hit: false })),
  ];
  return shuffled(picked, random);
}

const sameWords = (a, b) => a.length === b.length && a.every((w, i) => w === b[i]);

// The check of a term as it stands: { sample, bar, words, stale, hits:
// { fits, no, of }, others: { fits, no, of }, decided, done }, or null.
// stale: the term's words changed after the sample was drawn.
export function termCheckOf(project, key) {
  const check = project.termChecks?.[key];
  if (!check) return null;
  const label = termLabel(key);
  const markOf = (id) => {
    if (project.judgements.find({ answer: id }, label, ROLES.FITS)) return true;
    if (project.judgements.find({ answer: id }, label, ROLES.DOES_NOT_FIT)) return false;
    return null;
  };
  const sample = check.sample.map((x) => ({ ...x, fits: markOf(x.id) }));
  const half = (hit) => {
    const part = sample.filter((x) => x.hit === hit);
    return { fits: part.filter((x) => x.fits === true).length, no: part.filter((x) => x.fits === false).length, of: part.length };
  };
  const decided = sample.filter((x) => x.fits !== null).length;
  return { sample, bar: check.bar ?? null, words: check.words, stale: !sameWords(check.words, termWords(project, key)), hits: half(true), others: half(false), decided, done: decided === sample.length };
}

// The check in one sentence, for the screen reader, the report and the
// methods draft.
export function termCheckSentence(name, words, check) {
  const { hits, others } = check;
  const bar = check.bar ? ` The threshold, set before the first answer, was ${check.bar} of ${hits.of} hits; the result is ${hits.fits >= check.bar ? 'at or above' : 'below'} it.` : '';
  return `The search term “${name}” (${words.join(', ')}) was checked on a blind random sample, read without the words marked: ${hits.fits} of ${hits.of} answers with a hit fit it, and so did ${others.fits} of ${others.of} answers without a hit.${bar}${others.fits ? ' [Answers without the word fit too: say which other words you looked for.]' : ''}`;
}
