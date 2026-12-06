// Saved work must survive app updates. Round 5 (PR 90, live
// 2026-12-06 00:35:41 UTC) merged steps that had shared a screen and
// took some tools out of the routes. A project saved before then keeps
// its step as a place in the OLD route, so the same number now points
// one step further on. This moves such a project back to the step it
// was on, by the tool that step opened.
import { routeOf } from './route.js';

export const ROUND_5_ROUTES_LIVE = Date.UTC(2026, 11, 6, 0, 35, 41);

// The routes that changed, as each method's kind started them before
// round 5 (tools in step order).
const ROUTES_BEFORE_ROUND_5 = {
  'qca/eloKyngas': ['deidentify', 'familiarisation', 'readCode', 'growTheme', 'codeCards', 'categories', 'categories', 'compare', 'report'],
  'qca/graneheim': ['deidentify', 'familiarisation', 'readCode', 'growTheme', 'codeCards', 'compare', 'categories', 'separates', 'report'],
  'qca/mayringInductive': ['deidentify', 'codeCards', 'readCode', 'growTheme', 'compare', 'codeCards', 'categories', 'report'],
  'gt/constructivist': ['deidentify', 'readCode', 'categories', 'codeCards', 'negativeCases', 'memos', 'relate', 'newCodesCurve', 'report'],
  'gt/straussian': ['deidentify', 'readCode', 'codeCards', 'negativeCases', 'relate', 'categories', 'memos', 'newCodesCurve', 'report'],
  'gt/classic': ['deidentify', 'readCode', 'codeCards', 'negativeCases', 'categories', 'relate', 'memos', 'newCodesCurve', 'report'],
  'phen/marton': ['deidentify', 'preconceptions', 'readCode', 'categories', 'separates', 'outcomeSpace', 'negativeCases', 'compare', 'report'],
  'phen/akerlind': ['deidentify', 'preconceptions', 'familiarisation', 'categories', 'negativeCases', 'outcomeSpace', 'compare', 'readCode', 'separates', 'report'],
};

// The old route, when it can be known: the kind as it started, with no
// tools switched on or off and no other method's steps added.
function routeBefore(method) {
  if (!method) return null;
  const changedByPerson = Object.keys(method.tools ?? {}).length > 0 || (method.added ?? []).length > 0;
  if (changedByPerson) return null;
  return ROUTES_BEFORE_ROUND_5[`${method.id}/${method.kind}`] ?? null;
}

// Which use of a tool a step is: the second Codebook step is use 1.
const useOf = (tools, index) => tools.slice(0, index).filter((tool) => tool === tools[index]).length;

// The step in `now` (tools in order) that matches step `index` of `before`.
// A tool that left the route moves the place to the next step that is
// still there, so no work is skipped.
export function matchingStep(before, now, index) {
  for (let i = index; i < before.length; i += 1) {
    const at = now.reduce((found, tool, j) => (tool === before[i] ? [...found, j] : found), []);
    if (at.length) return at[Math.min(useOf(before, i), at.length - 1)];
  }
  return now.length - 1;
}

// Moves a project saved before round 5 to the same step in its new route.
export function moveStepAfterRound5(project, savedAt) {
  if (!Number.isInteger(project.step) || !(savedAt < ROUND_5_ROUTES_LIVE)) return;
  const before = routeBefore(project.method);
  if (!before || project.step >= before.length) return;
  const now = routeOf(project).map((step) => step.tool);
  project.step = matchingStep(before, now, project.step);
}
