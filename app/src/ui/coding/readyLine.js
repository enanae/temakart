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
// options.first: it waits only for the first sample's embeddings.
// Backlog 1.11 (round 17 cause 5; design round "Done enough to move on",
// G): a step whose list waits for the similar answers shows pale rows the
// shape of that list under the waiting line, so the page is not empty and
// says what will come (skeleton; the same pale lines as the empty
// concordance, A6).
export const pendingRowsHtml = (n = 5) => `<div class="pendingRows" aria-hidden="true">${'<span></span>'.repeat(n)}</div>`;

export function readyLineHtml(ws, text, options = {}) {
  if (options.waiting) {
    return `<div class="readyLine">${text ? `<p>${esc(text)}</p>` : ''}${ws.meaningStatus.slot('', options)}</div>${options.rows ? pendingRowsHtml(options.rows) : ''}`;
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
