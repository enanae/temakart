// Guidelines round of 8 Dec 2026 (double diamond, round 2 lock, direction 1;
// ecological interface design: the structure of the work in view). The
// current step in the list of steps lists the things the step works on,
// such as its themes, each with how far it is, the one that needs you most
// first. The first one with work left is the step's main move; pressing any
// one takes you to it. A step with no things of its own shows none.
//
// A thing: { id, nameHtml, count (text), share: [value, max] or null,
// colour, left (a number, or null when the step cannot say), current }.
import { $, esc } from './dom.js';
import { rulerHtml } from './ruler.js';
import { reviewThings, pickReviewThing } from './coding/reviewTab.js';
import { flagThings, pickFlagThing } from './coding/flaggedTab.js';
import { clusterThings, pickCluster } from './computerTools/groupsPart.js';
import { writingThings, pickWritingThing } from './reportWriting.js';
import { changeThings, pickChange } from './coding/changeBar.js';

const SHOWN = 10; // design round 24: a look-up list shows its first ten

const KINDS = {
  review: { label: 'Themes', things: reviewThings, pick: pickReviewThing },
  challenge: { label: 'Patterns and codes to check', things: flagThings, pick: pickFlagThing },
  patterns: { label: 'Clusters', things: clusterThings, pick: pickCluster },
  report: { label: 'Analyses', things: writingThings, pick: pickWritingThing },
  code: { label: 'To look at again', things: changeThings, pick: pickChange }, // design round 58
};

export function stepThingsOf(ws) {
  const kind = KINDS[ws.tab];
  if (!kind || !ws.answers) return null;
  let things = [];
  try { things = kind.things(ws) ?? []; } catch { return null; }
  return things.length ? { ...kind, things } : null;
}

export function railThingsHtml({ label, things }, all = false) {
  const next = things.find((t) => t.left > 0);
  const shown = all ? things : things.slice(0, SHOWN);
  const more = things.length > SHOWN ? `<li><button class="btn small railThingsMore" data-things-all data-focus="thingsAll" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${things.length}`}</button></li>` : '';
  return `<ol class="railThings" aria-label="${esc(label)}">${shown.map((t) => `<li><button class="railThing" data-thing="${esc(t.id)}" data-focus="thing-${esc(t.id)}"${t === next ? ' data-next' : ''}${t.current ? ' aria-current="true"' : ''}>
    <span class="railThingName">${t.nameHtml}</span>
    <span class="railThingCount${t.share ? '' : ' plain'}"><span>${esc(t.count)}</span>${t.share ? rulerHtml(t.share[0], t.share[1] || 1, t.colour) : ''}</span></button></li>`).join('')}${more}</ol>`;
}

// Draws the list under the current step's row, or takes it away.
export function markThings(container, ws, row) {
  for (const old of container.querySelectorAll('.railThings')) if (old.parentElement !== row) old.remove();
  const shown = row && stepThingsOf(ws);
  const list = row && $('.railThings', row);
  if (!shown) { list?.remove(); return false; }
  const html = railThingsHtml(shown, ws.railThingsAll === ws.tab);
  if (list) list.outerHTML = html; else row.insertAdjacentHTML('beforeend', html);
  for (const button of row.querySelectorAll('[data-thing]')) button.onclick = () => shown.pick(ws, button.dataset.thing, container);
  const all = $('[data-things-all]', row);
  if (all) all.onclick = () => { ws.railThingsAll = ws.railThingsAll === ws.tab ? null : ws.tab; markThings(container, ws, row); $('[data-things-all]', row)?.focus(); };
  return true;
}
