// Epic C1: keyword in context (a concordance). Every use of a word with
// the words around it. A word matches at the start of a longer word, so
// "tverrfag" also finds "tverrfaglig" and "tverrfaglighet" (agreed 3 Dec);
// the person can add forms of their own, such as nynorsk "tverrfagleg".
//
// It reads the text as it shows in the project, so placeholders from
// de-identification stand in for the words they hide, and a hidden word is
// never found. It needs no embedding model.

import { formSource, isForm } from './wordList.js';

const CONTEXT = 60;

// The search pattern for a word and the person's added forms. Each matches
// at the start of a word and runs to the end of that word. Design round
// 59: a "*" anywhere stands for any letters, so "*arbeid" finds
// "gruppearbeid" (wordList.js).
export function patternFor(word, forms = []) {
  const starts = [word, ...forms].map((w) => w.trim()).filter(Boolean).map(formSource);
  if (!starts.length) return null;
  return new RegExp(`(?<![\\p{L}\\p{N}])(?:${starts.join('|')})[\\p{L}\\p{N}-]*`, 'giu');
}

// texts: [{ text, personId, id }], already as they show (with
// placeholders). Returns { lines, uses, students }, where each line is
// { i, id, at, end, before, match, after }: i indexes texts; at and end
// are where the use starts and ends in its text.
export function keywordInContext(texts, word, forms = []) {
  const pattern = patternFor(word, forms);
  if (!pattern) return { lines: [], uses: 0, students: 0 };
  const lines = [];
  const people = new Set();
  texts.forEach(({ text, personId, id }, i) => {
    for (const match of text.matchAll(pattern)) {
      const start = match.index;
      const end = start + match[0].length;
      lines.push({
        i,
        id,
        at: start,
        end,
        before: (start > CONTEXT ? '…' : '') + text.slice(Math.max(0, start - CONTEXT), start),
        match: match[0],
        personId,
        after: text.slice(end, end + CONTEXT) + (end + CONTEXT < text.length ? '…' : ''),
      });
      people.add(personId);
    }
  });
  return { lines, uses: lines.length, students: people.size };
}

// The orders a person can sort lines by. The words nearest the match
// decide, as in any concordance: the last word before, or the first after.
export const ORDERS = Object.freeze({ FILE: 'file', BEFORE: 'before', AFTER: 'after' });

const nearestBefore = (line) => line.before.replace(/[…\s\p{P}]+$/u, '').split(/\s+/u).reverse().join(' ').toLocaleLowerCase('nb');
const nearestAfter = (line) => line.after.replace(/^[\s\p{P}]+/u, '').toLocaleLowerCase('nb');

export function sortLines(lines, order) {
  if (order === ORDERS.FILE) return [...lines];
  const keyOf = order === ORDERS.BEFORE ? nearestBefore : nearestAfter;
  return [...lines].sort((a, b) => keyOf(a).localeCompare(keyOf(b), 'nb') || a.i - b.i);
}

// Design round 2 (6 December 2026): the counts in the word list are of the
// word as written, while the concordance also finds longer words. So the
// concordance says both, and the first number matches the list. Returns
// { written: { uses, students }, longer: [{ form, uses }], longerUses }:
// written counts uses that are exactly the word or one of the person's
// forms; longer lists the other forms found, most used first.
export function splitUses(found, word, forms = []) {
  const written = writtenTest(word, forms);
  const people = new Set();
  const longer = new Map();
  let uses = 0;
  for (const line of found.lines) {
    const form = line.match.toLocaleLowerCase('nb');
    if (written(form)) {
      uses += 1;
      people.add(line.personId);
    } else {
      longer.set(form, (longer.get(form) ?? 0) + 1);
    }
  }
  const list = [...longer].map(([form, n]) => ({ form, uses: n })).sort((a, b) => b.uses - a.uses || a.form.localeCompare(b.form, 'nb'));
  return { written: { uses, students: people.size }, longer: list, longerUses: found.uses - uses };
}

// Only the uses that are the word as written (or one of the person's forms).
export function writtenOnly(found, word, forms = []) {
  const written = writtenTest(word, forms);
  const lines = found.lines.filter((l) => written(l.match));
  return { lines, uses: lines.length, students: new Set(lines.map((l) => l.personId)).size };
}

// True for a use that is the word as written or one of the forms; a form
// with a wildcard counts every word it matches whole.
function writtenTest(word, forms) {
  const list = [word, ...forms].map((w) => w.trim()).filter(Boolean);
  return (use) => list.some((form) => isForm(form, use));
}
