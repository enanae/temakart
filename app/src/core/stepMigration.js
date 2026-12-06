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

// The Åkerlind route as round 5 left it (routes version 1).
const ROUTES_BEFORE_VERSION_2 = {
  'phen/akerlind': ['deidentify', 'preconceptions', 'familiarisation', 'categories', 'negativeCases', 'outcomeSpace', 'compare', 'readCode', 'report'],
};

// Whether the person changed the route: tools switched on or off, or
// another method's steps added. Then the old route cannot be known.
const changedByPerson = (method) => Object.keys(method.tools ?? {}).length > 0 || (method.added ?? []).length > 0;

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

// Moves a saved project to the same step in today's route, through each
// route change made since it was saved, in order. savedAt: when it was
// saved; routesVersion: the routes version it was saved with, if any.
export function moveSavedStep(project, savedAt, routesVersion) {
  const { method } = project;
  if (!Number.isInteger(project.step) || !method || changedByPerson(method)) return;
  const key = `${method.id}/${method.kind}`;
  const changes = [
    savedAt < ROUND_5_ROUTES_LIVE && ROUTES_BEFORE_ROUND_5[key],
    !(routesVersion >= 2) && ROUTES_BEFORE_VERSION_2[key],
  ].filter(Boolean);
  const routes = [...changes, routeOf(project).map((step) => step.tool)];
  for (let i = 0; i < changes.length; i += 1) {
    if (project.step >= routes[i].length) return;
    project.step = matchingStep(routes[i], routes[i + 1], project.step);
  }
}
