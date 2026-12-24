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
// - Routes version 9 (one model for themes, 6 Dec): Theme suggestions
//   open on the coding screen, so codebook and reliability thematic
//   analysis lose their "Similar answers while reading" step too.
// - Routes version 8 (design round 13, 6 Dec): Memos is a page in the
//   Project menu, not a step, so grounded theory and abductive analysis
//   lose their Memos step; a project on it reopens on the step before it.
//   Phenomenography (Marton) and abductive analysis get a Familiarisation
//   step after the preconceptions.
// - Routes version 7 (shape check, 6 Dec): "Similar answers while
//   reading" is no longer a step where the coding screen already shows
//   similar answers. A project on that step moves to the reading step
//   before it, which shows the same answers.
// - Routes version 13 (design round 53, 8 Dec): quantitative content
//   analysis gets a Hypotheses step before Code all answers.
// - Routes version 11 (design round 17, 6 Dec): a step that opened the
//   same screen as an earlier step of the same phase is gone (Charmaz's
//   Constant comparison, Graneheim and Lundman's Themes (latent), Mayring's
//   Revise after 10 to 50 %). A project on one moves to the step that
//   opens that screen.
// - Routes version 14 (design round 54, method review): each step opens
//   its own kind's tool (Gale's Interpreting the whole matrix,
//   phenomenography's and Fereday's tests the Reviewing columns, the
//   working framework and first template the categories), and steps that
//   shared one job are merged (template Themes, Fereday's Connect codes).
//   The routes before are the kinds' stepsBefore14.
// - Routes version 15 (design round 56): template analysis and both
//   directed kinds switch on Answers no code fits, and the directed kinds
//   Least typical answers, so their routes gain those steps.
// - Routes version 16 (method review, second pass): new defaults (no
//   Codebook step in Elo and Kyngäs or Graneheim and Lundman; agreement in
//   Mayring inductive; Relate in reflexive and template thematic analysis
//   and abductive analysis; Answers no code fits in Fereday's hybrid;
//   Compare groups one switch away in phenomenography), new steps (coding
//   reliability drafts codes from the data first; abductive analysis groups
//   and relates codes after the surprises), and Answers no code fits right
//   after the coding (Mayring deductive). The routes before are worked out
//   from a copy of the project with the old defaults and the kinds'
//   stepsBefore16.
// - Routes version 23 (plan 8, part 3): coding reliability settles its
//   themes, and Mayring's deductive route its main categories, before the
//   answers are coded; abductive analysis has Possible explanations where
//   Outliers and Negative cases were.
// - Routes version 22 (plan 8): coding reliability has no Theme suggestions
//   step after its agreement test.
// - Routes version 21 (plan 7): quantitative content analysis tests
//   agreement again after the main coding, on a step of its own.
// - Routes version 20 (plan 6, week 4): Mayring's inductive route has the
//   main categories before the second coder's check (Mayring 2014); the
//   check came right after the coding until then.
// - Routes version 19 (round 20 cause 3, 14 Dec): a priori quantitative
//   content analysis writes its hypotheses first, before the codebook
//   (Neuendorf 2017); they came just before Code all answers until then.
// - Routes version 18 (returning-user walk, 9 Dec, option A): Åkerlind's
//   whole accounts are sorted into categories of description on the
//   accounts board; Read and code whole answers and Draft categories left
//   the kind. A project on one moves on to Categories of description.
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
// Before version 8: Memos where the method named it; no Familiarisation
// step in Marton's phenomenography or abductive analysis.
// Memos came right after the first of these tools that is in the route.
const memosAfter = (...tools) => (now) => {
  const tool = tools.find((t) => now.includes(t));
  if (!tool) return null;
  const at = now.indexOf(tool);
  return [...now.slice(0, at + 1), 'memos', ...now.slice(at + 1)];
};
const withoutFamiliarisation = (now) => (now.includes('familiarisation') ? now.filter((t) => t !== 'familiarisation') : null);
const SIMILAR_UNTIL_VERSION_9 = ['ta/codebook', 'ta/reliability'];
const ROUTES_BEFORE_VERSION_8 = {
  'gt/constructivist': memosAfter('similar', 'categories'),
  'gt/straussian': memosAfter('categories'),
  'gt/classic': memosAfter('relate'),
  'phen/marton': withoutFamiliarisation,
  'abd/timmermans': (now) => memosAfter('outliers')(withoutFamiliarisation(now) ?? now),
};
// Before version 6: the route without the step added for a missing phase.
const without = (tool) => (now) => (now.includes(tool) ? now.filter((t) => t !== tool) : null);
const ROUTES_BEFORE_VERSION_6 = {
  'ta/reflexive': without('reviewThemes'),
  'ta/codebook': without('preliminaryCoding'),
  'fw/gale': without('preliminaryCoding'),
  'hyb/fereday': without('familiarisation'),
};
const ROUTES_BEFORE_VERSION_12 = ['gt/straussian'];
// Before version 13 (design round 53): no Hypotheses step in quantitative
// content analysis.
const ROUTES_BEFORE_VERSION_13 = { 'quant/krippendorff': without('hypotheses') };
// Before version 15 (design round 56): the tools switched on then, which
// every older route was without.
const NEW_IN_15 = { 'dca/hsiehShannon': ['negativeCases'], 'dca/mayringDeductive': ['noCodeFits', 'negativeCases'], 'ta/codebook': ['noCodeFits'] };
// Version 19 (round 20 cause 3): a priori coding had Hypotheses just
// before Code all answers.
const ROUTES_BEFORE_VERSION_19 = {
  'quant/krippendorff': (now) => {
    const rest = now.filter((tool) => tool !== 'hypotheses');
    const at = rest.indexOf('readCode');
    return now.includes('hypotheses') && at >= 0 ? [...rest.slice(0, at), 'hypotheses', ...rest.slice(at)] : null;
  },
};
// Version 23: categories came after the coding; abductive analysis judged codes.
const categoriesAfter = (anchor) => (now) => {
  const rest = now.filter((tool) => tool !== 'categories');
  const after = rest.indexOf(anchor);
  return now.includes('categories') && after >= 0 ? [...rest.slice(0, after + 1), 'categories', ...rest.slice(after + 1)] : null;
};
const beforeTheEnd = (now) => {
  const rest = now.filter((tool) => tool !== 'categories');
  const end = rest.findIndex((tool) => ['compare', 'report'].includes(tool));
  return now.includes('categories') && end >= 0 ? [...rest.slice(0, end), 'categories', ...rest.slice(end)] : null;
};
const JUDGED_CODES = ['outliers', 'negativeCases'];
const ROUTES_BEFORE_VERSION_23 = {
  'ta/reliability': categoriesAfter('readCode'),
  'dca/mayringDeductive': beforeTheEnd,
  'abd/timmermans': (now) => (now.includes('explanations') ? now.flatMap((tool) => (tool === 'explanations' ? JUDGED_CODES : [tool])) : null),
};
// The steps whose work moved to another tool in that version.
const MOVED_IN_23 = { 'abd/timmermans': { outliers: 'explanations', negativeCases: 'explanations' } };
const STEP_OF_TOOL = { outliers: 'Outliers', negativeCases: 'Negative cases' };

// A project that already judged codes on those steps keeps them.
export function keepJudgedCodes(project, routesVersion) {
  const { method } = project;
  if (routesVersion >= 23 || `${method?.id}/${method?.kind}` !== 'abd/timmermans') return;
  const open = routeOf(project)[project.step]?.tool;
  for (const tool of JUDGED_CODES) {
    if (project.workedSteps.has(STEP_OF_TOOL[tool]) && method.tools?.[tool] === undefined) method.tools = { ...method.tools, [tool]: true };
  }
  // The steps switched on move the ones after them along.
  if (open) project.step = Math.max(0, routeOf(project).findIndex((step) => step.tool === open));
}
// Version 22: Theme suggestions right after Code all answers.
const ROUTES_BEFORE_VERSION_22 = {
  'ta/reliability': (now) => {
    const at = now.indexOf('readCode');
    return at < 0 || now.includes('growTheme') ? null : [...now.slice(0, at + 1), 'growTheme', ...now.slice(at + 1)];
  },
};
// Version 21: no Final reliability step.
const ROUTES_BEFORE_VERSION_21 = { 'quant/krippendorff': without('finalReliability'), 'quant/emergent': without('finalReliability') };
// Version 20: the second coder's check right after the coding.
const ROUTES_BEFORE_VERSION_20 = {
  'qca/mayringInductive': (now) => {
    const rest = now.filter((tool) => tool !== 'intercoder');
    const after = rest.indexOf('readCode') + 1;
    return now.includes('intercoder') && after > 0 ? [...rest.slice(0, after), 'intercoder', ...rest.slice(after)] : null;
  },
};
// Version 17 (design round 60, H2): Fereday's test with a second coder.
const NEW_IN_17 = { 'hyb/fereday': ['intercoder'] };
// Version 18 (returning-user walk, option A): Åkerlind's accounts are
// sorted on the accounts board; reading and coding answers, and grouping
// codes, came before it until then.
const ROUTES_BEFORE_VERSION_18 = {
  'phen/akerlind': (now) => {
    const at = now.indexOf('reviewThemes');
    return at < 0 || now.includes('readCode') ? null : [...now.slice(0, at), 'readCode', 'categories', ...now.slice(at)];
  },
};
// Version 14: a step that kept its place under another name.
const SAME_STEP_14 = { 'phen/marton': { 'Negative cases': 'Test categories against the answers' } };
// Before version 16: the defaults that changed, as switches.
const OLD_DEFAULTS_16 = {
  'qca/eloKyngas': { codeCards: true },
  'qca/graneheim': { codeCards: true },
  'qca/mayringInductive': { intercoder: false },
  'ta/reflexive': { relate: false },
  'ta/codebook': { relate: false },
  'hyb/fereday': { noCodeFits: false },
  'phen/marton': { compare: true },
  'phen/akerlind': { compare: true },
  'abd/timmermans': { relate: false, explanations: false },
  // As with version 21 below: older routes had this step.
  'ta/reliability': { growTheme: true },
  // Version 21 came later; older routes are worked out without it here too.
  'quant/krippendorff': { finalReliability: false },
  'quant/emergent': { finalReliability: false },
};
// The project as the routes before version 16 saw it.
const before16 = (project, key) => Object.assign(Object.create(project), { method: { ...project.method, tools: { ...OLD_DEFAULTS_16[key] } } });
const ROUTES_BEFORE_VERSION_3 = { 'gt/straussian': withCodebook, 'gt/classic': withCodebook, 'gt/constructivist': categoriesFirst };

// Whether the person changed the route: tools switched on or off, or
// another method's steps added. Then the old route cannot be known.
const changedByPerson = (method) => Object.keys(method.tools ?? {}).length > 0 || (method.added ?? []).length > 0;

// Which use of a tool a step is: the second Codebook step is use 1.
const useOf = (tools, index) => tools.slice(0, index).filter((tool) => tool === tools[index]).length;

// The step in `now` (tools in order) that matches step `index` of `before`.
// A tool that left the route moves the place to the next step that is
// still there, so no work is skipped.
// Steps that left the route because their work is done elsewhere: a
// project on one goes back to the step before it, not on to the next.
// Similar answers are on the reading step's screen (version 7); memos are
// a page in the Project menu (version 8).
const GO_BACK = { similar: (before, index) => before.slice(0, index).lastIndexOf('readCode'), memos: (before, index) => index - 1 };

export function matchingStep(before, now, index) {
  const back = GO_BACK[before[index]];
  if (back && !now.includes(before[index])) {
    let to = back(before, index);
    while (to >= 0 && !now.includes(before[to])) to -= 1;
    if (to >= 0) return matchingStep(before, now, to);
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
  // Version 23, the newest.
  const before23 = ROUTES_BEFORE_VERSION_23[key]?.(later);
  if (before23) {
    if (!(routesVersion >= 23)) worked.unshift(before23);
    later = before23;
  }
  // Version 22: no Theme suggestions after the agreement test.
  const before22 = ROUTES_BEFORE_VERSION_22[key]?.(later);
  if (before22) {
    if (!(routesVersion >= 22)) worked.unshift(before22);
    later = before22;
  }
  // Version 21: the final reliability test.
  const before21 = ROUTES_BEFORE_VERSION_21[key]?.(later);
  if (before21) {
    if (!(routesVersion >= 21)) worked.unshift(before21);
    later = before21;
  }
  // Version 20: Mayring's main categories before the check.
  const before20 = ROUTES_BEFORE_VERSION_20[key]?.(later);
  if (before20) {
    if (!(routesVersion >= 20)) worked.unshift(before20);
    later = before20;
  }
  // Version 19: a priori coding's hypotheses first.
  const before19 = ROUTES_BEFORE_VERSION_19[key]?.(later);
  if (before19) {
    if (!(routesVersion >= 19)) worked.unshift(before19);
    later = before19;
  }
  // Version 18: Åkerlind without the coding steps.
  const before18 = ROUTES_BEFORE_VERSION_18[key]?.(later);
  if (before18) {
    if (!(routesVersion >= 18)) worked.unshift(before18);
    later = before18;
  }
  // Version 17 (design round 60): the second coder's step.
  const added17 = NEW_IN_17[key] ?? [];
  const before17 = later.filter((tool) => !added17.includes(tool));
  if (before17.join() !== later.join()) {
    if (!(routesVersion >= 17)) worked.unshift(before17);
    later = before17;
  }
  // Version 16 (method review): new defaults and steps. Every
  // older route is worked out from the project as it was then.
  const was = before16(project, key);
  const route16 = routeOf(was, { before16: true }).map((step) => step.tool);
  if (route16.join() !== later.join()) {
    if (!(routesVersion >= 16)) worked.unshift(route16);
    later = route16;
  }
  // Version 15 (design round 56): steps for tools switched on
  // by default (answers no code fits, least typical answers).
  const added15 = NEW_IN_15[key] ?? [];
  // Every older route is without them, so they are left out of each.
  const toolsBefore15 = (options) => routeOf(was, options).map((step) => step.tool).filter((tool) => !added15.includes(tool));
  const before15 = later.filter((tool) => !added15.includes(tool));
  if (before15.join() !== later.join()) {
    if (!(routesVersion >= 15)) worked.unshift(before15);
    later = before15;
  }
  // Version 14 (design round 54). Some steps kept their name and place but
  // open another tool now, so a step is matched to today's by its name
  // first (bridge), and by its tool before that.
  const steps14 = routeOf(was, { before14: true }).filter((step) => !added15.includes(step.tool));
  const before14 = steps14.map((step) => step.tool);
  const today = routeOf(was, { before16: true }).filter((step) => !added15.includes(step.tool));
  const renamed = SAME_STEP_14[key] ?? {};
  const bridge = steps14.map(({ label, tool }) => today.find((step) => step.label === (renamed[label] ?? label))?.tool ?? tool);
  if (before14.join() !== later.join()) {
    if (!(routesVersion >= 14)) worked.unshift(before14);
    later = before14;
  }
  // Version 13, the newest (design round 53): the Hypotheses step.
  const before13 = ROUTES_BEFORE_VERSION_13[key]?.(later);
  if (before13) {
    if (!(routesVersion >= 13)) worked.unshift(before13);
    later = before13;
  }
  // Version 12 (design round 36): the Straussian route makes categories
  // before axial coding and gains Selective coding. Its route before that
  // is the one version 11 kept (stepsBefore11).
  if (ROUTES_BEFORE_VERSION_12.includes(key)) {
    const before12 = toolsBefore15({ before11: true });
    if (before12.join() !== later.join()) {
      if (!(routesVersion >= 12)) worked.unshift(before12);
      later = before12;
    }
  }
  // Version 11: the kinds' steps before design round 17. Every
  // older route is worked out from these.
  const old = toolsBefore15({ before11: true });
  if (old.join() !== later.join()) {
    if (!(routesVersion >= 11)) worked.unshift(old);
    later = old;
  }
  // Version 10: Compare groups, where the method does not place it, came
  // right after the coding step until then.
  const early = toolsBefore15({ compareEarly: true, before11: true });
  if (early.join() !== later.join()) {
    if (!(routesVersion >= 10)) worked.unshift(early);
    later = early;
  }
  // Version 9: thematic analysis with Theme suggestions had the similar
  // step until then.
  const withSimilar = toolsBefore15({ withSimilarStep: true, compareEarly: true, before11: true });
  if (SIMILAR_UNTIL_VERSION_9.includes(key) && withSimilar.join() !== later.join()) {
    if (!(routesVersion >= 9)) worked.unshift(withSimilar);
    later = withSimilar;
  }
  // Version 8 from that route; version 7 from the route with the similar
  // step (routeOf), as version 8 changed it.
  const toVersion7 = ROUTES_BEFORE_VERSION_8[key];
  const before8 = toVersion7?.(later);
  if (before8) {
    if (!(routesVersion >= 8)) worked.unshift(before8);
    later = before8;
  }
  const before7 = (toVersion7 && toVersion7(withSimilar)) || withSimilar;
  if (before7.join() !== later.join()) {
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
    const from = routes[i] === before14 ? bridge : routes[i] === before23 ? routes[i].map((tool) => MOVED_IN_23[key]?.[tool] ?? tool) : routes[i];
    project.step = matchingStep(from, routes[i + 1], project.step);
  }
}
