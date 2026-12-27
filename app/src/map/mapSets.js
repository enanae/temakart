// A set of answers shown on the map (design round of 27 Dec 2026): the
// answers of one of the person's own themes or codes (option A), or the
// answers a search found (option B). One set at a time, so that a colour
// always means one thing. ws.mapSet remembers the choice:
//   { kind: 'category', id, code }  code: only this code of it, or null
//   { kind: 'code', name }
//   { kind: 'search', … }  the search itself, ws.search (ui/coding/answerSearch.js)
import { sameName } from '../core/names.js';

const SEARCH_COLOUR = '--lblue';
const NO_THEME_COLOUR = '--yellow';

// The answers of a category or theme, as indexes into ws.answers.
export function categoryIndexes(ws, category) {
  return indexesOfCodes(ws, ws.project.categories.allCodes(category));
}

function indexesOfCodes(ws, codes) {
  return [...new Set(codes.flatMap((code) => ws.indexesWith(code)))].sort((a, b) => a - b);
}

const colourOfCode = (ws, code) => ws.project.categories.categoryOf(code)?.colour ?? NO_THEME_COLOUR;

const setMakers = {
  category(ws, { id, code }) {
    const category = ws.project.categories.ordered().find((c) => c.id === id);
    if (!category) return null;
    const codes = ws.project.categories.allCodes(category).filter((name) => ws.indexesWith(name).length);
    const only = codes.find((name) => code && sameName(name, code)) ?? null;
    return { name: only ?? category.name, category, codes, only, colour: category.colour, indexes: indexesOfCodes(ws, only ? [only] : codes) };
  },
  code(ws, { name }) {
    const code = ws.project.findCode(name);
    return code ? { name: code, colour: colourOfCode(ws, code), indexes: indexesOfCodes(ws, [code]) } : null;
  },
  search: (ws, { text, state, found, error, code }) => ({ name: text, state, error, code, colour: SEARCH_COLOUR, indexes: found, searched: ws.project.activeSample ? (i) => ws.inSample(ws.answers[i].personId) : null }),
};

// For a search in a first sample, searched(i) is whether answer i was
// among those searched; null when all were.
// The chosen set with its answers, or null: none chosen, or its theme or
// code has been removed since.
export function shownSet(ws) {
  if (!ws.mapSet) return null;
  const set = setMakers[ws.mapSet.kind](ws, ws.mapSet);
  return set && { kind: ws.mapSet.kind, ...set, has: new Set(set.indexes) };
}

// What the person can choose from: the themes that hold coded answers, and
// the codes in none of them, each with its number of answers.
export function setChoices(ws) {
  const book = ws.project.categories;
  const themes = book.ordered()
    .map((category) => ({ category, count: categoryIndexes(ws, category).length }))
    .filter(({ count }) => count);
  const loose = book.loose(ws.project.codeNames())
    .map((name) => ({ name, count: ws.indexesWith(name).length }))
    .filter(({ count }) => count);
  return { themes, loose };
}
