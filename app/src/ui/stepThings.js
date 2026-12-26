// Guidelines round of 8 Dec 2026 (double diamond, round 2 lock, direction 1;
// ecological interface design: the structure of the work in view). The
// current step in the list of steps lists the things the step works on,
// such as its themes, each with how far it is, the one that needs you most
// first. The first one with work left is the step's main move; pressing any
// one takes you to it. A step with no things of its own shows none.
//
// A thing's name is the person's own (codes, categories, themes, students),
// so the word count leaves it out (data-own), unless own is false.
// A thing: { id, nameHtml, count (text), share: [value, max] or null,
// colour, left (a number, or null when the step cannot say), current }.
// Round 16 cause A (one count, one place): every listed thing that has an
// end shows how far it is with the step's own ring, beside at most one
// number in the unit its step's screen uses; nothing is said in words
// ("Not started") that the ring already shows.
import { isDescribed } from '../core/themeTexts.js';
import { $, esc } from './dom.js';
import { ringSvg } from './stepProgress.js';
import { reviewThings, pickReviewThing } from './coding/reviewTab.js';
import { flagThings, pickFlagThing } from './coding/flaggedTab.js';
import { clusterThings, pickCluster } from './computerTools/groupsPart.js';
import { hlName } from './highlight.js';

// Defining and naming (the Grouping step's Names and definitions view):
// each theme, those not defined yet first. A mark says defined or not
// (design-guidelines rule 0: show, don't tell). Pressing one puts the
// cursor in its definition.
function defineThings(ws) {
  if (ws.categoryView !== 'define') return [];
  return ws.project.categories.ordered().map((c) => {
    const done = isDescribed(ws.project.method, c);
    return { id: c.id, nameHtml: hlName(c), count: '', spoken: done ? 'written' : 'not written yet', share: [done ? 1 : 0, 1], colour: c.colour, left: done ? 0 : 1, current: false };
  }).sort((a, b) => b.left - a.left);
}

function pickDefine(ws, id, container) {
  const field = container.querySelector(`[data-definition="${CSS.escape(id)}"], [data-diff="${CSS.escape(id)}"]`);
  field?.scrollIntoView({ block: 'nearest' });
  field?.focus({ preventScroll: true });
}
// Design round A4 (Lane A, 9 Dec): in Mayring's inductive kind, once the
// first sample is coded, the step that holds the selection criterion lists
// it as the one thing to revise, so the step list shows the method's own
// revision point (Mayring 2014). Pressing it puts the cursor in the field.
function selectionThings(ws) {
  if (ws.project.selectionState !== 'revise') return [];
  return [{ id: 'selection', nameHtml: 'Selection criterion and level of abstraction', own: false, count: '', spoken: 'to revise', share: [0, 1], colour: null, left: 1, current: false }];
}

function pickSelection(ws, id, container) {
  const field = container.querySelector('#selCriterion');
  field?.scrollIntoView({ block: 'nearest' });
  field?.focus({ preventScroll: true });
}
import { writingThings, pickWritingThing } from './reportWriting.js';
import { changeThings, pickChange } from './coding/changeBar.js';
import { recodedThings, pickRecoded } from './coding/matrixTab.js';
import { compareThings, pickVariable } from './coding/compareTab.js';

const SHOWN = 10; // design round 24: a look-up list shows its first ten

const KINDS = {
  review: { label: 'Themes', things: reviewThings, pick: pickReviewThing },
  challenge: { label: 'Patterns and codes to check', things: flagThings, pick: pickFlagThing },
  patterns: { label: 'Clusters', things: clusterThings, pick: pickCluster },
  categories: { label: 'Names and definitions', things: defineThings, pick: pickDefine },
  report: { label: 'Analyses', things: writingThings, pick: pickWritingThing },
  code: { label: 'To look at again', things: changeThings, pick: pickChange }, // design round 58
  words: { label: 'To look at again', things: changeThings, pick: pickChange }, // story B1: a search term changed
  matrix: { label: 'To look at again', things: recodedThings, pick: pickRecoded }, // story B1: cells charted before a recode
  codebook: { label: 'To revise', things: selectionThings, pick: pickSelection }, // design round A4
  compare: { label: 'Variables', things: compareThings, pick: pickVariable }, // design round 9 Dec: Counts per code per group
};

// Layout stability (8 Dec): the list keeps the order it had when the step
// was opened, so a decision does not re-sort it under the person's eyes
// (a theme just worked on would jump to the foot of the list). A thing
// that is new on this visit goes at the end; the next visit sorts afresh.
function keepOrder(ws, things) {
  const visit = `${ws.tab}|${ws.routeNav?.current ?? ''}`;
  if (ws.thingsOrder?.visit !== visit) ws.thingsOrder = { visit, ids: things.map((t) => t.id) };
  const at = new Map(ws.thingsOrder.ids.map((id, k) => [id, k]));
  for (const t of things) if (!at.has(t.id)) { at.set(t.id, at.size); ws.thingsOrder.ids.push(t.id); }
  return [...things].sort((a, b) => at.get(a.id) - at.get(b.id));
}

export function stepThingsOf(ws) {
  // Opening any other step ends the visit, so coming back sorts afresh.
  if (ws.thingsOrder && ws.thingsOrder.visit !== `${ws.tab}|${ws.routeNav?.current ?? ''}`) ws.thingsOrder = null;
  const kind = KINDS[ws.tab];
  if (!kind || !ws.answers) return null;
  let things = [];
  try { things = kind.things(ws) ?? []; } catch { return null; }
  return things.length ? { ...kind, things: keepOrder(ws, things) } : null;
}

const ringOf = (share) => `<span class="thingRing">${ringSvg({ share: share[1] ? share[0] / share[1] : 0 }, '')}</span>`;

// Cause D (keys walk, 8 Dec): the list is one Tab stop with the arrow keys
// inside (arrowGroups.js); Show all stays a Tab stop of its own. The
// step's next move is said, not only shown.
export function railThingsHtml({ label, things }, all = false) {
  // Backlog 7.3: the thing you are on is not your next move; the full fill
  // goes to the first unfinished thing after it (button rule, round 37).
  const next = things.find((t) => t.left > 0 && !t.current);
  const shown = all ? things : things.slice(0, SHOWN);
  const more = things.length > SHOWN ? `<li><button class="btn small show railThingsMore" data-things-all data-focus="thingsAll" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${things.length}`}</button></li>` : '';
  const spoken = (t) => [t.spoken, t === next ? 'next' : ''].filter(Boolean).join(', ');
  return `<ol class="railThings" data-arrows aria-label="${esc(label)}">${shown.map((t) => `<li data-arrow-item><button class="railThing" data-thing="${esc(t.id)}" data-focus="thing-${esc(t.id)}"${t === next ? ' data-next' : ''}${t.current ? ' aria-current="true"' : ''}>
<span class="railThingName"${t.own === false ? '' : ' data-own'}>${t.nameHtml}</span>${t.count || t.share ? `<span class="railThingCount"><span>${esc(t.count)}</span>${t.share ? ringOf(t.share) : ''}</span>` : ''}${spoken(t) ? `<span class="srOnly">, ${esc(spoken(t))}</span>` : ''}</button></li>`).join('')}${more}</ol>`;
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
  // Work typed into the step (a definition, a name) shows in the list
  // once the field is left, without drawing the step again.
  if (!container.dataset.thingsWatch) {
    container.dataset.thingsWatch = '1';
    container.addEventListener('change', (event) => {
      const at = event.target instanceof Element && event.target.closest('#tabBody') && container.querySelector('.railThings')?.parentElement;
      if (at) refreshInPlace(at, ws);
    });
  }
  const all = $('[data-things-all]', row);
  if (all) all.onclick = () => { ws.railThingsAll = ws.railThingsAll === ws.tab ? null : ws.tab; markThings(container, ws, row); $('[data-things-all]', row)?.focus(); };
  fitRailThings(container);
  return true;
}

// Journey walk (8 Dec, cause 2): the list of things must never push the
// later steps and the project's buttons (Method, Memos, Draft) out of the
// window. The list takes the height the rest of the side list leaves,
// measured from where the list starts on the page, and scrolls inside
// itself. When it must scroll, it ends partway through a thing, so the cut
// shows there is more; it keeps at least one thing and the top of the next.
const ROOM_BELOW = 12;
const PEEK = 12;

export function fitRailThings(container) {
  const list = container.querySelector('.route .railThings');
  if (!list || !list.offsetParent) return;
  const route = list.closest('.route');
  const parts = [...route.children].filter((el) => el.offsetParent);
  if (!parts.length) return;
  list.style.maxHeight = '';
  const top = route.getBoundingClientRect().top;
  const pageTop = Math.max(top, (route.parentElement?.getBoundingClientRect().top ?? top) + window.scrollY);
  const height = Math.max(...parts.map((el) => el.getBoundingClientRect().bottom)) - top;
  const room = window.innerHeight - pageTop - (height - list.offsetHeight) - ROOM_BELOW;
  if (room < list.scrollHeight) list.style.maxHeight = `${cutHeight([...list.children].map((li) => li.offsetHeight + 2), room)}px`;
  if (!container.dataset.thingsFit) {
    container.dataset.thingsFit = '1';
    window.addEventListener('resize', () => fitRailThings(container));
  }
}

// The height that shows whole things and then half of the next, within
// room, given each thing's height; never less than one thing and the top
// of the next.
export function cutHeight(heights, room) {
  let whole = 0;
  if (heights.length < 2) return Math.round(heights[0] ?? 0);
  let best = heights[0] + Math.min(PEEK, heights[1] / 2);
  for (let i = 0; i + 1 < heights.length; i += 1) {
    whole += heights[i];
    const cut = whole + heights[i + 1] / 2;
    if (cut > room) break;
    best = cut;
  }
  return Math.round(best);
}

// After typing, each listed thing shows its new state where it is. Only
// its words and mark change: a press already under way on the list (the
// field is left by pressing the next thing) must keep its target.
function refreshInPlace(row, ws) {
  const shown = stepThingsOf(ws);
  if (!shown) return;
  const byId = new Map(shown.things.map((t) => [t.id, t]));
  for (const button of row.querySelectorAll('[data-thing]')) {
    const t = byId.get(button.dataset.thing);
    if (!t) continue;
    const count = button.querySelector('.railThingCount > span');
    if (count && count.textContent !== t.count) count.textContent = t.count;
    const ring = button.querySelector('.thingRing');
    if (ring && t.share) ring.outerHTML = ringOf(t.share);
  }
  // The move goes to the first one, in the list's order, with work left.
  const next = [...row.querySelectorAll('[data-thing]')].find((b) => byId.get(b.dataset.thing)?.left > 0);
  for (const button of row.querySelectorAll('[data-thing]')) {
    button.toggleAttribute('data-next', button === next);
    const words = [byId.get(button.dataset.thing)?.spoken, button === next ? 'next' : ''].filter(Boolean).join(', ');
    const spoken = button.querySelector('.srOnly');
    if (spoken) spoken.textContent = words ? `, ${words}` : '';
  }
}
