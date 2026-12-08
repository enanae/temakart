// Design round 31 (7 Dec 2026): what travels along Nelson's computational
// grounded theory route. In Pattern detection the person reads a cluster
// or topic and may give it a name: that makes it a pattern. In Pattern
// refinement the pattern is a reading list, most typical answer first
// (Nelson 2020: guided deep reading). The first code the person adds while
// reading a pattern makes a category with the pattern's name; the category
// holds only codes the person applied, so the computer still codes nothing
// (Carlsen and Ralund 2022). A name is provisional: it can be changed or
// cleared, and codes can be moved to other categories later.
//
// Kept with the project's computational tool settings, with answer ids
// only (no answer text):
//   { id, name, k, runAt, answerIds: [most typical first], categoryId,
//     checked: { answerId: fits } (design round 42) }
import { sameName } from './names.js';

// The reading scope for "the answers in no named pattern".
export const UNNAMED = 'unnamed';

const clean = (p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim()
  && Number.isInteger(p.k) && Array.isArray(p.answerIds);

export function patternsOf(json) {
  if (!Array.isArray(json)) return [];
  return json.filter(clean).map((p) => ({
    id: p.id, name: p.name.trim(), k: p.k, runAt: p.runAt ?? null,
    answerIds: p.answerIds.filter((x) => typeof x === 'string'), categoryId: p.categoryId ?? null,
    checked: checkedOf(p.checked),
  }));
}

// Design round 42: Pattern confirmation's blind check of the name, kept per
// answer id: true fits the name, false does not.
function checkedOf(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return {};
  return Object.fromEntries(Object.entries(json).filter(([, v]) => typeof v === 'boolean'));
}

export const patternOf = (patterns, run, k) => patterns.find((p) => p.runAt === run.at && p.k === k) ?? null;
export const patternById = (patterns, id) => patterns.find((p) => p.id === id) ?? null;
export const patternsOfRun = (patterns, run) => (run ? patterns.filter((p) => p.runAt === run.at) : []);

function nextId(patterns) {
  const n = patterns.reduce((most, p) => Math.max(most, Number(p.id.slice(1)) || 0), 0);
  return `p${n + 1}`;
}

// Names, renames or (with an empty name) unnames cluster k of the run.
// answerIds: the cluster's answers, most typical first. categories: the
// project's CategoryBook, so a pattern's category is renamed with it.
// Returns the pattern, or null when it was unnamed. Throws with a message
// for the person when the name is taken by another pattern or category.
export function namePattern({ patterns, categories, history }, { run, k, name, answerIds, noun = 'cluster', shownNumber = k + 1 }) {
  const typed = name.trim();
  const was = patternOf(patterns, run, k);
  const category = was?.categoryId ? categories.byId(was.categoryId) : null;
  if (!typed) {
    if (!was) return null;
    patterns.splice(patterns.indexOf(was), 1);
    history.add(`Removed the name “${was.name}” from ${noun} ${shownNumber}${category ? `; the category “${category.name}” and its codes stay` : ''}`);
    return null;
  }
  if (patterns.some((p) => p !== was && sameName(p.name, typed))) throw new Error(`There is already a pattern called “${typed}”.`);
  if (!was) {
    const pattern = { id: nextId(patterns), name: typed, k, runAt: run.at ?? null, answerIds: [...answerIds], categoryId: null, checked: {} };
    patterns.push(pattern);
    history.add(`Named ${noun} ${shownNumber} “${typed}” (${answerIds.length} ${answerIds.length === 1 ? 'answer' : 'answers'}), a pattern to read`);
    return pattern;
  }
  if (was.name === typed) return was;
  if (category) categories.rename(category, typed);
  history.add(`Renamed the pattern “${was.name}” “${typed}”${category ? ', and its category with it' : ''}`);
  was.name = typed;
  was.checked = {}; // design round 42: a check was of the old name
  return was;
}

// The category of a pattern, made when the first code is added while
// reading it. Returns { category, made }.
export function categoryForPattern({ categories, history }, pattern) {
  const kept = pattern.categoryId ? categories.byId(pattern.categoryId) : null;
  if (kept) return { category: kept, made: false };
  const same = categories.categories.find((c) => sameName(c.name, pattern.name));
  if (same) { pattern.categoryId = same.id; return { category: same, made: false }; }
  const category = categories.create(pattern.name);
  pattern.categoryId = category.id;
  history.add(`Made the category “${category.name}” for the codes found while reading the pattern “${pattern.name}”`);
  return { category, made: true };
}

// The answer ids a reading scope covers, in reading order, or null for a
// scope that is not a pattern. runAnswerIds: every answer id in the run
// shown (for the unnamed clusters).
export function scopeAnswerIds(patterns, scope, runAnswerIds = []) {
  if (scope === UNNAMED) {
    const named = new Set(patterns.flatMap((p) => p.answerIds));
    return runAnswerIds.filter((id) => !named.has(id));
  }
  return patternById(patterns, scope)?.answerIds ?? null;
}

// A name carries to a cluster of a new run when they share at least half
// of their answers (Jaccard index), so a rerun does not take names off
// (Ane, 7 Dec: Rerun hid every name).
export const CARRY_OVERLAP = 0.5;

const jaccard = (a, b) => {
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both || 1);
};

// After a rerun: moves each named pattern of an earlier run to the new
// cluster it overlaps most, if that is at least CARRY_OVERLAP and no other
// name took it first (largest overlap first). A pattern keeps the answers it
// was named with. clusters: [{ k, answerIds, shownNumber }].
// Returns { carried: [{ pattern, k, overlap }], left: [pattern] }.
export function carryPatterns({ patterns, history }, run, clusters, noun = 'cluster') {
  const earlier = patterns.filter((p) => p.runAt !== run.at);
  const sets = clusters.map((c) => ({ ...c, ids: new Set(c.answerIds) }));
  const pairs = [];
  for (const p of earlier) {
    const mine = new Set(p.answerIds);
    for (const c of sets) pairs.push({ p, c, overlap: jaccard(mine, c.ids) });
  }
  pairs.sort((x, y) => y.overlap - x.overlap);
  const usedP = new Set();
  const usedK = new Set(patterns.filter((p) => p.runAt === run.at).map((p) => p.k));
  const carried = [];
  for (const { p, c, overlap } of pairs) {
    if (overlap < CARRY_OVERLAP || usedP.has(p) || usedK.has(c.k)) continue;
    usedP.add(p);
    usedK.add(c.k);
    p.runAt = run.at;
    p.k = c.k;
    carried.push({ pattern: p, k: c.k, overlap });
    history.add(`Carried the name “${p.name}” to ${noun} ${c.shownNumber} of the new run (${Math.round(overlap * 100)} % of the answers shared)`);
  }
  return { carried, left: earlier.filter((p) => !usedP.has(p)) };
}
