// Your categories beside the partner's, read from their coding file, and
// one record per difference (design round 60, side by side, no score).
// Split from coders.js on code-health day (plan 2, Lane B); coders.js
// re-exports everything here.
import { sameName } from './names.js';
import { groupWords } from './methods.js';
import { listed, side } from './coders.js';

// The partner's categories from their file's Category column:
// [{ name, codes }], in the file's order.
export function groupsOf(book) {
  const groups = new Map();
  for (const row of book?.rows ?? []) if (row.category) groups.set(row.category, [...(groups.get(row.category) ?? []), row.name]);
  return [...groups].map(([name, codes]) => ({ name, codes }));
}

// Round 16 (design round 60, side by side, no score): each of the
// partner's categories beside the one of mine that shares most codes with
// it. Rows: [{ mine: category or null, theirs: { name, codes } or null,
// shared: [code], same }], partner's order first, then my categories that
// share no code with any of theirs.
export function sideBySide(project) {
  const partner = project.coders.partner;
  if (!partner?.groups?.length || partner.self) return [];
  const book = project.categories;
  const has = (codes, code) => codes.some((c) => sameName(c, code));
  const used = new Set();
  const rows = partner.groups.map((theirs) => {
    const scored = book.ordered().map((c) => ({ c, shared: c.codes.filter((code) => has(theirs.codes, code)) }))
      .filter((x) => x.shared.length)
      .sort((a, b) => b.shared.length - a.shared.length);
    const best = scored[0] ?? null;
    if (best) used.add(best.c.id);
    const mine = best?.c ?? null;
    const same = Boolean(mine) && mine.codes.length === theirs.codes.length && theirs.codes.every((code) => has(mine.codes, code));
    return { mine, theirs, shared: best?.shared ?? [], same };
  });
  for (const c of book.ordered()) if (!used.has(c.id) && c.codes.length) rows.push({ mine: c, theirs: null, shared: [], same: false });
  return rows;
}

export const GROUPING = Object.freeze({ KEPT: 'kept', CHANGED: 'changed', STANDS: 'stands' });
const GROUPING_WORDS = { kept: 'kept as I had grouped it', changed: 'changed after discussion', stands: 'discussed; the disagreement stands' };

// One record per difference in grouping, named by the partner's category
// (or, for one of mine they have no match for, by mine), with a reason.
export function recordGrouping(project, row, { choice, reason = '' }) {
  if (!GROUPING_WORDS[choice]) throw new Error(`There is no choice “${choice}”.`);
  const key = groupingKey(row);
  project.coders.groupings = { ...project.coders.groupings, [key]: { choice, reason: reason.trim(), at: Date.now() } };
  const name = project.coders.partner?.name || 'the partner';
  const words = groupWords(project.method);
  const theirs = row.theirs ? `${name} had “${row.theirs.name}”: ${listed(row.theirs.codes)}` : `${name} had no ${words.one} with these codes`;
  const mine = row.mine ? `I had “${row.mine.name}”: ${listed(row.mine.codes)}` : `I had no ${words.one} with these codes`;
  project.history.add(`Side by side, ${words.many}: ${GROUPING_WORDS[choice]}. ${mine}; ${theirs}`, { note: reason.trim() });
}

export const groupingKey = (row) => (row.theirs ? `theirs:${row.theirs.name}` : `mine:${row.mine.id}`);
