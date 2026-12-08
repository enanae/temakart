// Design round 24: a step that works on categories (or themes) can open
// before there are any, since any step opens at any time. It then says
// what it needs and what you have, and offers the step that makes them,
// instead of opening on empty pickers or an empty table (fresh-eyes
// review, 6 Dec: both readers gave up on such screens).
//
// Design round 25 makes this the one way a step says "not yet": every
// step that can't work yet uses it, the steps that wait for the similar
// answers too. Its button is the step's filled button, so the step's
// Next is drawn in outline (codingWorkspace.render): the screen no longer
// pushes on to the next empty step.
import { $, esc } from '../dom.js';

// The first route step that opens a tab (on its main view), if the route
// has one: categories for grouping, code for reading and coding.
function stepWith(ws, tab) {
  const at = ws.routeNav.steps.findIndex((s) => s.home?.tab === tab && (!s.home.view || s.home.view === 'board'));
  return at < 0 ? null : { at, step: ws.routeNav.steps[at] };
}

function stepButton(target) {
  const { at, step } = target;
  return `<button class="btn small go" data-ready-step="${at}" data-focus="readyStep">Open ${step.number ? `step ${step.number}, ` : ''}${esc(step.label)}</button>`;
}

// text: what the step needs and what you have, in one or two sentences.
// options.tab: the tab of the step that makes what is missing
// (categories by default; 'code' for quotes and codes).
// options.button: a button of the step's own, in place of the route step
// (a view of the same step, for example).
// options.waiting: the step waits for the similar answers; the line shows
// how far the computer is, and has no button. text then says only what
// the tool does, or is empty (design round 40: one waiting line).
export function readyLineHtml(ws, text, options = {}) {
  if (options.waiting) {
    return `<div class="readyLine">${text ? `<p>${esc(text)}</p>` : ''}${ws.meaningStatus.slot()}</div>`;
  }
  const target = stepWith(ws, options.tab ?? 'categories');
  const own = options.button ?? '';
  const open = own || (target && target.at !== ws.routeNav.current ? stepButton(target) : '');
  return `<div class="readyLine${open ? ' withMove' : ''}"><p>${esc(text)}</p>${open}</div>`;
}

export function wireReadyLine(body, ws) {
  const button = $('[data-ready-step]', body);
  if (button) button.onclick = () => ws.routeNav.open(Number(button.dataset.readyStep), ws);
}
