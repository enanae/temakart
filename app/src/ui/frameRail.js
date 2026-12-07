// Design round 29 (7 Dec 2026, round 11 problems 1 and 6; Ane's brief:
// trust the path without text in front of you, and respect people who
// know their method). On a laptop the row of steps becomes a lasting list
// at the left of every step: the method and its source at the top, a tick
// on each step you have been to, how far the current step is, and the
// project's Memos, Method and Audit trail at its foot. Every row stays
// pressable, in any order. On the Project overview the list is not shown:
// the overview's own picture of the steps is the large version of it.
import { $, $$, esc } from './dom.js';
import { methodById, kindOf } from '../core/methods.js';
import { stepStatus } from './stepStatus.js';

export const WIDE = '(min-width: 1024px)';

// The top of the list: the method, and whose method it is.
export function railHeadHtml(project) {
  const method = project.method && methodById(project.method.id);
  if (!method) return '';
  const kind = kindOf(method, project.method.kind);
  return `<p class="railMethod"><b>${esc(method.name)}</b>${kind?.cite ? `<span class="small">${esc(kind.cite)}</span>` : ''}</p>`;
}

// Each draw: ticks on the steps you have been to, the current step's
// measure, and where the project's buttons sit.
export function markRail(container, ws) {
  const { steps, current } = ws.routeNav;
  const visited = ws.project.visitedSteps;
  for (const button of $$('.routeStep', container)) {
    const i = Number(button.dataset.step);
    const step = steps[i];
    const been = i !== current && visited.has(step.label);
    button.classList.toggle('visited', been);
    const tick = $('.railTick', button);
    if (tick) tick.hidden = !been;
    const measure = button.parentElement.querySelector('.stepMeasure');
    if (!measure) continue;
    const text = i === current ? measureOf(ws, step) : '';
    measure.textContent = text;
    measure.hidden = !text;
  }
  placeProjectButtons(container);
}

// The coding screen knows its counts; the other screen has none to give.
function measureOf(ws, step) {
  if (!ws.answers) return '';
  try { return stepStatus(ws, step); } catch { return ''; }
}

// Memos, Method and Audit trail: at the foot of the list on a laptop,
// in the overview's group of buttons everywhere else.
function placeProjectButtons(container) {
  const box = $('#projectBox', container);
  const work = $('.work', container);
  if (!box || !work) return;
  const inRail = matchMedia(WIDE).matches && !work.classList.contains('atHome');
  const target = inRail ? $('#routeList', container) : $('#stepHead .stepMoves', container);
  if (target && box.parentElement !== target) target.append(box);
}

// The list follows the window when it is made narrower or wider.
let watching = null;
export function watchWidth(redraw) {
  if (watching) watching.onchange = null;
  watching = matchMedia(WIDE);
  watching.onchange = redraw;
}
