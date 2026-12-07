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
//   { id, name, k, runAt, answerIds: [most typical first], categoryId }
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
  }));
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
    const pattern = { id: nextId(patterns), name: typed, k, runAt: run.at ?? null, answerIds: [...answerIds], categoryId: null };
    patterns.push(pattern);
    history.add(`Named ${noun} ${shownNumber} “${typed}” (${answerIds.length} ${answerIds.length === 1 ? 'answer' : 'answers'}), a pattern to read`);
    return pattern;
  }
  if (was.name === typed) return was;
  if (category) categories.rename(category, typed);
  history.add(`Renamed the pattern “${was.name}” “${typed}”${category ? ', and its category with it' : ''}`);
  was.name = typed;
  return was;
}

// The category of a pattern, made when the first code is added while
// reading it. Returns { category, made }. Throws with the category book's
// message when it cannot be made (six at the top level).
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
