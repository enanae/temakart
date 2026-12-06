// Design round 24: a step that works on categories (or themes) can open
// before there are any, since any step opens at any time. It then says
// what it needs and what you have, and offers the step that makes them,
// instead of opening on empty pickers or an empty table (fresh-eyes
// review, 6 Dec: both readers gave up on such screens).
import { $, esc } from '../dom.js';

// The route step that groups codes into categories or themes, if any.
function groupingStep(ws) {
  const at = ws.routeNav.steps.findIndex((s) => s.tool === 'categories' && s.home);
  return at < 0 ? null : { at, step: ws.routeNav.steps[at] };
}

// text: what the step needs and what you have, in one or two sentences.
export function readyLineHtml(ws, text) {
  const grouping = groupingStep(ws);
  const open = grouping
    ? `<button class="btn small" data-ready-step="${grouping.at}" data-focus="readyStep">Open ${grouping.step.number ? `step ${grouping.step.number}, ` : ''}${esc(grouping.step.label)}</button>`
    : '';
  return `<div class="readyLine"><p>${esc(text)}</p>${open}</div>`;
}

export function wireReadyLine(body, ws) {
  const button = $('[data-ready-step]', body);
  if (button) button.onclick = () => ws.routeNav.open(Number(button.dataset.readyStep), ws);
}
