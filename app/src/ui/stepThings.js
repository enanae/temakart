// Guidelines round of 8 Dec 2026 (double diamond, round 2 lock, direction 1;
// ecological interface design: the structure of the work in view). The
// current step in the list of steps lists the things the step works on,
// such as its themes, each with how far it is, the one that needs you most
// first. The first one not finished is the step's main move; pressing any
// one takes you to it. A step with no things of its own shows none.
import { $, esc } from './dom.js';
import { hlName } from './highlight.js';
import { rulerHtml } from './ruler.js';
import { reviewThings, pickReviewThing } from './coding/reviewTab.js';

const KINDS = {
  review: { label: 'Themes', things: reviewThings, pick: pickReviewThing },
};

export function stepThingsOf(ws) {
  const kind = KINDS[ws.tab];
  if (!kind || !ws.answers) return null;
  let things = [];
  try { things = kind.things(ws); } catch { return null; }
  return things.length ? { ...kind, things } : null;
}

export function railThingsHtml({ label, things }) {
  const next = things.find((t) => t.left > 0);
  return `<ol class="railThings" aria-label="${esc(label)}">${things.map((t) => `<li><button class="railThing${t === next ? ' btn small go' : ''}" data-thing="${esc(t.id)}" data-focus="thing-${esc(t.id)}"${t === next ? ' data-next' : ''}>
    <span class="railThingName">${hlName(t.category)}</span>
    <span class="railThingCount"><span>${t.checked} of ${t.total}</span>${rulerHtml(t.checked, t.total || 1, t.category.colour)}</span></button></li>`).join('')}</ol>`;
}

// Draws the list under the current step's row, or takes it away.
export function markThings(container, ws, row) {
  for (const old of container.querySelectorAll('.railThings')) if (old.parentElement !== row) old.remove();
  const shown = row && stepThingsOf(ws);
  const list = row && $('.railThings', row);
  if (!shown) { list?.remove(); return false; }
  const html = railThingsHtml(shown);
  if (list) list.outerHTML = html; else row.insertAdjacentHTML('beforeend', html);
  for (const button of row.querySelectorAll('[data-thing]')) button.onclick = () => shown.pick(ws, button.dataset.thing, container);
  return true;
}
