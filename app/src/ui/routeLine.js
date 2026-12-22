// Design round 27 (7 Dec 2026): one picture of "your steps" in every place
// that tells it: the Method panel, the method page, "I'll choose the tools
// myself" and the project overview. The steps are numbered stops on a line;
// a tool that opens inside a step hangs under it; tools that are not in
// your steps wait in a tray below. It replaced a column of switches, two
// sentences, a column of tick boxes and a plain list (four forms of one
// fact). Every stop is a list item, so a screen reader hears an ordered
// list of steps and a second list of what can be added.
import { esc } from './dom.js';
import { addedMarkHtml } from './railHead.js';
import { routeOf, toolSwitches, corpusToolOn } from '../core/route.js';
import { toolById } from '../core/methods.js';

// Tools that live inside a step rather than being one, and the step they
// hang under: the first stop whose tool matches.
const CODING_TABS = new Set(['code']);
const isCodingStop = (step) => step.home?.screen && CODING_TABS.has(step.home.tab);
const HANGS_UNDER = {
  similar: isCodingStop,
  wholeMap: isCodingStop,
  wordCounts: (step) => step.tool === 'compare',
  keywords: (step) => step.tool === 'compare',
};

// The line for a project with a method: { stops: [{ step, tool, name,
// switchable, chips: [{ id, name, switchable }] }], before: [chips shown
// before step 1], tray: [{ id, name }] }. switchable: the person may take
// it out (the Method panel's switch, unchanged underneath).
export function lineOf(project) {
  const switches = toolSwitches(project);
  const byId = new Map(switches.map((s) => [s.id, s]));
  const steps = routeOf(project).filter((s) => s.number);
  const stops = steps.map((step) => ({ step, tool: step.tool, name: step.label, switchable: Boolean(byId.get(step.tool)?.on), chips: [] }));
  const before = [];
  const asStep = new Set(steps.map((s) => s.tool));
  const hang = (id, name, switchable) => {
    const under = HANGS_UNDER[id];
    const stop = under ? stops.find(({ step }) => under(step)) : null;
    (stop ? stop.chips : before).push({ id, name, switchable });
  };
  for (const s of switches) if (s.on && !asStep.has(s.id)) hang(s.id, s.name, true);
  // Word frequencies and keywords come with Compare groups (no switch).
  for (const id of ['wordCounts', 'keywords']) {
    if (!asStep.has(id) && corpusToolOn(project, id) && stops.some((s) => s.tool === 'compare')) hang(id, toolById(id).name, false);
  }
  // Round 11 walk (7 Dec): a tool the method's authors leave out, listed
  // with the others, read as "my method is wrong" (intercoder reliability
  // in reflexive thematic analysis). It stays one press away, under its
  // own heading with the reason.
  const tray = switches.filter((s) => !s.on).map(({ id, name, reason }) => ({ id, name, reason }));
  return { stops, before, tray };
}

// What the method page shows for a picked method: the same line with no
// tray and nothing to press.
export function readOnlyLine(project) {
  const { stops } = lineOf(project);
  return {
    stops: stops.map((s) => ({ ...s, switchable: false, chips: s.chips.map((c) => ({ ...c, switchable: false })) })),
    before: [], // the method page has its own preconceptions button
    tray: [],
  };
}

// The tool most recently moved, so the line can show where it landed.
let landed = null;
export function markLanded(id) { landed = id; }

// Week 6 (inspection cause 7): the × reads as deleting the work; it only
// takes the step off the route, and the tray brings it back.
const KEPT = 'Remove from your steps; what you made with it is kept';

function chipHtml({ id, name, switchable }) {
  const cls = `lineChip${landed === id ? ' landed' : ''}`;
  if (!switchable) return `<li><span class="${cls}">${esc(name)}</span></li>`;
  return `<li><button class="${cls} move" data-line-tool="${id}" data-on="false" data-focus="switch-${id}" aria-label="${esc(`Remove ${name} from your steps`)}" title="${KEPT}">${esc(name)}<span class="x" aria-hidden="true">×</span></button></li>`;
}

export function nameHtml(stop) {
  if (!stop.switchable) return `<span class="stopName">${esc(stop.name)}${addedMarkHtml(stop.step ?? {})}</span>`;
  return `<button class="stopName move${landed === stop.tool ? ' landed' : ''}" data-line-tool="${stop.tool}" data-on="false" data-focus="switch-${stop.tool}" aria-label="${esc(`Remove ${stop.name} from your steps`)}" title="${KEPT}">${esc(stop.name)}<span class="x" aria-hidden="true">×</span></button>`;
}

// inner(stop, i): extra content after the name of each stop (the
// overview's count and bar); here(i): the stop to mark as where you are.
export function routeLineHtml({ stops, before }, { label = 'Your steps', inner = null, here = -1, name = nameHtml } = {}) {
  const chips = (list) => (list.length ? `<ul class="lineChips">${list.map(chipHtml).join('')}</ul>` : '');
  const first = before.length ? `<div class="lineBefore"><span class="small">Before step 1</span>${chips(before)}</div>` : '';
  const items = stops.map((stop, i) => `<li class="stop${i === here ? ' here' : ''}" data-n="${stop.step?.number ?? i + 1}">
      <div class="stopHead">${name(stop, i)}${inner ? inner(stop, i) : ''}</div>${chips(stop.chips)}</li>`).join('');
  return `${first}<ol class="routeLine" aria-label="${esc(label)}">${items}</ol>`;
}

// Backlog 1.6 (method choice for own tools: 18 tools were 18 Tab stops):
// the tools to add are one arrow-key group, as code lists are.
const addHtml = ({ id, name }) => `<li data-arrow-item><button class="lineChip add" data-line-tool="${id}" data-on="true" data-focus="switch-${id}" aria-label="${esc(`Add ${name} to your steps`)}"><span aria-hidden="true">+</span> ${esc(name)}</button></li>`;

export function trayHtml(tray, { title = 'Not in your steps' } = {}) {
  const open = tray.filter((t) => !t.reason);
  const out = tray.filter((t) => t.reason);
  if (!tray.length) return '';
  const leftOut = out.length ? `<details class="leftOutTools"><summary>Left out by this method (${out.length})</summary>
    <ul class="leftOutList">${out.map((t) => `<li><p class="small">${esc(t.reason)}</p><ul class="lineChips">${addHtml(t)}</ul></li>`).join('')}</ul></details>` : '';
  return `<div class="routeTray">${open.length ? `<h3 class="small">${esc(title)}</h3><ul class="lineChips" data-arrows aria-label="${esc(title)}">${open.map(addHtml).join('')}</ul>` : ''}${leftOut}</div>`;
}

// onMove(id, on): the caller changes the project; the line is drawn again.
// Laptop review 5 (9 Dec): a method with many steps (codebook TA, 10) makes
// the step line on the method page scroll sideways, with nothing in it to
// Tab to, so keys could not reach the last steps (axe
// scrollable-region-focusable, WCAG 2.1.1). A line that scrolls is one Tab
// stop; the arrow keys scroll it. One that fits is not.
export function reachLineByKeys(box) {
  for (const line of box.querySelectorAll('.routeLine.across')) {
    const scrolls = line.scrollWidth > line.clientWidth + 1 && !line.querySelector('button, a[href], input, select, textarea');
    if (scrolls) line.tabIndex = 0; else line.removeAttribute('tabindex');
  }
}

export function wireRouteLine(box, onMove) {
  reachLineByKeys(box);
  for (const button of box.querySelectorAll('[data-line-tool]')) {
    button.onclick = () => {
      const on = button.dataset.on === 'true';
      landed = on ? button.dataset.lineTool : null;
      onMove(button.dataset.lineTool, on);
    };
  }
}
