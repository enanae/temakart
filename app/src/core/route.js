// Epic H4: the route. The method's steps, in their own order and names,
// replace the tabs. Each step opens one tool; this file says where each
// built tool lives. Today two screens hold the tools: "coding" (read and
// code, codebook, categories, negative cases, compare groups) and "reading"
// (paragraphs with similar ones beside, grow a theme, outliers). The route
// moves between them, so the person sees one row of steps.
import { presetFor, TOOLS, TOOL_STATE } from './methods.js';
import { HELP } from './project.js';

export const SCREENS = Object.freeze({ CODING: 'coding', READING: 'reading' });

// tool id -> where its step opens: { screen, tab, view } for a tab on one
// screen, { page } for a page either screen can show, { panel } for a
// panel of the top bar. A tool that is not here is not built, so its step
// opens a short "comes in a later update" page.
const HOMES = {
  preconceptions: { page: 'preconceptions' },
  memos: { panel: 'memos' },
  readCode: { screen: SCREENS.CODING, tab: 'code' },
  codeCards: { screen: SCREENS.CODING, tab: 'codebook' },
  categories: { screen: SCREENS.CODING, tab: 'categories', view: 'board' },
  separates: { screen: SCREENS.CODING, tab: 'categories', view: 'space' },
  outcomeSpace: { screen: SCREENS.CODING, tab: 'categories', view: 'space' },
  negativeCases: { screen: SCREENS.CODING, tab: 'challenge' },
  compare: { screen: SCREENS.CODING, tab: 'compare' },
  growTheme: { screen: SCREENS.READING, tab: 'grow' },
  outliers: { screen: SCREENS.READING, tab: 'unusual' },
  // Paragraphs with the similar ones beside them, while the computer helps
  // as you read.
  similar: { screen: SCREENS.READING, tab: 'read' },
  // Only in the route of a project from before methods.
  readParagraphs: { screen: SCREENS.READING, tab: 'read' },
};

// A project from before methods keeps the tabs it had.
const LEGACY = {
  [HELP.WHILE]: [['Read', 'readParagraphs'], ['Grow a theme', 'growTheme'], ['Outliers', 'outliers']],
  [HELP.AFTER]: [['Read and code', 'readCode'], ['Codebook', 'codeCards'], ['Codes to categories', 'categories'], ['Negative cases', 'negativeCases'], ['Compare groups', 'compare']],
};

export const HOME_TOOLS = Object.keys(HOMES);
export const homeOf = (tool) => HOMES[tool] ?? null;

// A tool the method has on at the start but names in no step gets a step
// of its own, before the last one (the report). Similar answers while
// reading go with how the computer helps.
function withToolsSwitchedOn(steps, preset, help) {
  const named = new Set(steps.map(([, tool]) => tool));
  const on = (id) => (id === 'similar' ? help === HELP.WHILE : preset.tools[id].state === TOOL_STATE.ON);
  const extra = TOOLS.filter(({ id }) => !named.has(id) && homeOf(id)?.screen && on(id)).map(({ id, name }) => [name, id]);
  return [...steps.slice(0, -1), ...extra, ...steps.slice(-1)];
}

// The steps for a project: [{ label, tool, home }]. home is null for a
// step whose tool is not built yet.
export function routeOf(project) {
  let steps = LEGACY[project.help];
  if (project.method) {
    const preset = presetFor(project.method.id, project.method.kind);
    steps = withToolsSwitchedOn(preset.steps, preset, project.help);
  }
  return steps.map(([label, tool]) => ({ label, tool, home: homeOf(tool) }));
}

// The step to show for a saved place: a step number within the route, or
// the first step that opens a screen (preconceptions were just written on
// the method screen, so the route starts with the reading).
export function startStep(steps, saved) {
  if (Number.isInteger(saved) && saved >= 0 && saved < steps.length) return saved;
  const first = steps.findIndex((s) => s.home?.screen);
  return first < 0 ? 0 : first;
}

// After a tab change inside a screen (such as "Go to Read and code"): the
// step that opens that tab, the current one if it does, or else the
// current one is kept.
export function stepForTab(steps, current, screen, tab) {
  const opens = (s) => s.home?.page === tab || (s.home?.screen === screen && s.home.tab === tab);
  if (steps[current] && opens(steps[current])) return current;
  const found = steps.findIndex(opens);
  return found < 0 ? current : found;
}
