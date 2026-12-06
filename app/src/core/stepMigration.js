// Saved work must survive app updates. A project keeps its step as a
// place in its route, so when a route changes, the same number can point
// at another step. This moves such a project back to the step it was on,
// by the tool that step opened. Two changes so far:
// - Round 5 (PR 90, live 2026-12-06 00:35:41 UTC) merged steps that had
//   shared a screen and took some tools out of the routes. Work saved
//   before then is known by its save time.
// - Routes version 2 (epic H12 follow-up): Åkerlind's phenomenography
//   reads and codes before drafting categories, where Read and code had
//   been added near the end. Work saved before then has no routes version.
// - Routes version 3 (round 1 design, focused coding): grounded theory no
//   longer switches the Codebook on, so the Straussian and Glaserian
//   routes lose the Codebook step they had after the first reading step.
//   Charmaz's Focused coding step gets its own tool and now comes before
//   Codes to categories.
// - Routes version 4 (method coverage check, 6 Dec): directed and
//   quantitative content analysis count codes, not words, so their Word
//   frequencies step is gone (the view stays in Compare groups).
// - Routes version 5 (design round 5): Glaser's Selective coding step has
//   its own tool, so Group codes into categories comes in as a step of
//   its own just before it, where the board used to open.
// - Routes version 7 (shape check, 6 Dec): "Similar answers while
//   reading" is no longer a step where the coding screen already shows
//   similar answers. A project on that step moves to the reading step
//   before it, which shows the same answers.
import { routeOf } from './route.js';

export const ROUND_5_ROUTES_LIVE = Date.UTC(2026, 11, 6, 0, 35, 41);

// The routes that changed, as each method's kind started them before
// round 5 (tools in step order).
const ROUTES_BEFORE_ROUND_5 = {
  'qca/eloKyngas': ['deidentify', 'familiarisation', 'readCode', 'growTheme', 'codeCards', 'categories', 'categories', 'compare', 'report'],
  'qca/graneheim': ['deidentify', 'familiarisation', 'readCode', 'growTheme', 'codeCards', 'compare', 'categories', 'separates', 'report'],
  'qca/mayringInductive': ['deidentify', 'codeCards', 'readCode', 'growTheme', 'compare', 'codeCards', 'categories', 'report'],
  // Charmaz's Focused coding step opened the Codebook until routes version
  // 3; it is the same step, so it is listed by today's tool.
  'gt/constructivist': ['deidentify', 'readCode', 'categories', 'focusedCoding', 'negativeCases', 'memos', 'relate', 'newCodesCurve', 'report'],
  'gt/straussian': ['deidentify', 'readCode', 'codeCards', 'negativeCases', 'relate', 'categories', 'memos', 'newCodesCurve', 'report'],
  'gt/classic': ['deidentify', 'readCode', 'codeCards', 'negativeCases', 'categories', 'relate', 'memos', 'newCodesCurve', 'report'],
  'phen/marton': ['deidentify', 'preconceptions', 'readCode', 'categories', 'separates', 'outcomeSpace', 'negativeCases', 'compare', 'report'],
  'phen/akerlind': ['deidentify', 'preconceptions', 'familiarisation', 'categories', 'negativeCases', 'outcomeSpace', 'compare', 'readCode', 'separates', 'report'],
};

// The Åkerlind route as round 5 left it (routes version 1).
const ROUTES_BEFORE_VERSION_2 = {
  'phen/akerlind': ['deidentify', 'preconceptions', 'familiarisation', 'categories', 'negativeCases', 'outcomeSpace', 'compare', 'readCode', 'report'],
};

// The Straussian and Glaserian routes before version 3, worked out from
// today's: the Codebook step sat right after the first reading steps
// (after Constant comparison when it is on, else after Open coding).
const withCodebook = (now) => {
  const after = now.includes('similar') ? now.indexOf('similar') : now.indexOf('readCode');
  return after < 0 ? null : [...now.slice(0, after + 1), 'codeCards', ...now.slice(after + 1)];
};
// Charmaz's route had Codes to categories before Focused coding.
const categoriesFirst = (now) => {
  const focused = now.indexOf('focusedCoding');
  const categories = now.indexOf('categories');
  if (focused < 0 || categories !== focused + 1) return null;
  const before = [...now];
  [before[focused], before[categories]] = ['categories', 'focusedCoding'];
  return before;
};
// Before version 4: Word frequencies sat just before the step named here.
const wordCountsBefore = (tool) => (now) => {
  const at = now.indexOf(tool);
  return at < 0 ? null : [...now.slice(0, at), 'wordCounts', ...now.slice(at)];
};
const ROUTES_BEFORE_VERSION_4 = {
  'dca/hsiehShannon': wordCountsBefore('compare'),
  'dca/mayringDeductive': wordCountsBefore('report'),
  'quant/krippendorff': wordCountsBefore('compare'),
};
// Before version 5: no Selective coding tool; its place opened the board.
const withoutSelective = (now) => (now.includes('selectiveCoding') ? now.filter((tool) => tool !== 'selectiveCoding') : null);
const ROUTES_BEFORE_VERSION_5 = { 'gt/classic': withoutSelective };
// Before version 6: the route without the step added for a missing phase.
const without = (tool) => (now) => (now.includes(tool) ? now.filter((t) => t !== tool) : null);
const ROUTES_BEFORE_VERSION_6 = {
  'ta/reflexive': without('reviewThemes'),
  'ta/codebook': without('preliminaryCoding'),
  'fw/gale': without('preliminaryCoding'),
  'hyb/fereday': without('familiarisation'),
};
const ROUTES_BEFORE_VERSION_3 = { 'gt/straussian': withCodebook, 'gt/classic': withCodebook, 'gt/constructivist': categoriesFirst };

// Whether the person changed the route: tools switched on or off, or
// another method's steps added. Then the old route cannot be known.
const changedByPerson = (method) => Object.keys(method.tools ?? {}).length > 0 || (method.added ?? []).length > 0;

// Which use of a tool a step is: the second Codebook step is use 1.
const useOf = (tools, index) => tools.slice(0, index).filter((tool) => tool === tools[index]).length;

// The step in `now` (tools in order) that matches step `index` of `before`.
// A tool that left the route moves the place to the next step that is
// still there, so no work is skipped.
export function matchingStep(before, now, index) {
  // A similar step that left the route (version 7) goes back to the
  // reading step before it, whose screen shows the same similar answers.
  if (before[index] === 'similar' && !now.includes('similar')) {
    const reading = before.slice(0, index).lastIndexOf('readCode');
    if (reading >= 0) return matchingStep(before, now, reading);
  }
  for (let i = index; i < before.length; i += 1) {
    const at = now.reduce((found, tool, j) => (tool === before[i] ? [...found, j] : found), []);
    if (at.length) return at[Math.min(useOf(before, i), at.length - 1)];
  }
  return now.length - 1;
}

// Moves a saved project to the same step in today's route, through each
// route change made since it was saved, in order. savedAt: when it was
// saved; routesVersion: the routes version it was saved with, if any.
export function moveSavedStep(project, savedAt, routesVersion) {
  const { method } = project;
  if (!Number.isInteger(project.step) || !method || changedByPerson(method)) return;
  const key = `${method.id}/${method.kind}`;
  const now = routeOf(project).map((step) => step.tool);
  // Routes worked out from today's are worked out newest first, each from
  // the route that followed it, then used oldest first.
  const worked = [];
  let later = now;
  // Version 7, the newest: the route with the similar step, from routeOf.
  const before7 = routeOf(project, { withSimilarStep: true }).map((step) => step.tool);
  if (before7.join() !== now.join()) {
    if (!(routesVersion >= 7)) worked.unshift(before7);
    later = before7;
  }
  for (const [version, table] of [[6, ROUTES_BEFORE_VERSION_6], [5, ROUTES_BEFORE_VERSION_5], [4, ROUTES_BEFORE_VERSION_4], [3, ROUTES_BEFORE_VERSION_3]]) {
    const before = table[key]?.(later);
    if (!before) continue;
    if (!(routesVersion >= version)) worked.unshift(before);
    later = before;
  }
  const changes = [
    savedAt < ROUND_5_ROUTES_LIVE && ROUTES_BEFORE_ROUND_5[key],
    !(routesVersion >= 2) && ROUTES_BEFORE_VERSION_2[key],
    ...worked,
  ].filter(Boolean);
  const routes = [...changes, now];
  for (let i = 0; i < changes.length; i += 1) {
    if (project.step >= routes[i].length) return;
    project.step = matchingStep(routes[i], routes[i + 1], project.step);
  }
}
