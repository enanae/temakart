// Design round 32 (Ane, 7 Dec 2026): "what do the users need to keep in
// sight, and what is okay to be scrolling through?" Every step fits the
// window on a laptop: the step's title, Help, Overview and Next stay put,
// and only the step's body scrolls, inside itself, so nothing is cut off
// at the bottom of the window. Where two things must be seen together (a
// list and the card it opens, answers and their codes, a form and its
// picture), the screen marks a split view .bench and the parts that
// scroll .pane; then each pane scrolls on its own. The Project overview
// stays a page.
import { $ } from './dom.js';
import { offerCutText } from './cutText.js';

export const BENCH = '(min-width: 1024px) and (min-height: 560px)';
const GAP_BELOW = 16;
const FITTED = false;

// The panes' height: the window, less what sits above the step's body.
export function fitBench(container, key = '') {
  const work = $('.work', container);
  const body = $('#tabBody', container);
  if (!work || !body) return;
  markWideTables(container, body);
  // Off for now (Ane, 7 Dec 15:52 UTC: "i am trying to scroll but hardly
  // any of it works"): panes that scroll on their own left most of the
  // screen dead to the wheel. The page scrolls again until the redo.
  const on = FITTED && matchMedia(BENCH).matches && !work.classList.contains('atHome');
  work.classList.toggle('fit', on);
  work.classList.toggle('split', on && Boolean($('.bench', body)));
  document.body.classList.toggle('benchFit', on);
  if (!on) { body.style.removeProperty('--benchH'); body.style.marginRight = ''; return; }
  // Another step or view starts at its top, as a new page would.
  if (key && body.dataset.benchKey !== key) {
    body.dataset.benchKey = key;
    for (const part of [body, ...body.querySelectorAll('.pane')]) part.scrollTop = 0;
  }
  const top = body.getBoundingClientRect().top + window.scrollY;
  body.style.setProperty('--benchH', `${Math.max(320, Math.floor(window.innerHeight - top - GAP_BELOW))}px`);
  // A body that scrolls as one keeps its right edge under the header's:
  // the scrollbar sits in the margin, not over the content.
  body.style.marginRight = '';
  const bar = work.classList.contains('split') ? 0 : body.offsetWidth - body.clientWidth;
  body.style.setProperty('--sbw', `${bar}px`);
  body.style.marginRight = bar ? `${-bar}px` : '';
  requestAnimationFrame(() => scrollParts(body).forEach(markMore));
}

// A part that has more below its bottom edge fades out there, so a cut-off
// button reads as "scroll for more", not as missing.
const scrollParts = (body) => [body, ...body.querySelectorAll('.pane')];
function markMore(part) {
  const bounded = part.classList.contains('boundList') || part.matches('#tabBody, .pane');
  part.classList.toggle('moreBelow', bounded && part.scrollHeight - part.scrollTop - part.clientHeight > 4);
}
// Backlog 7.10 (real size): a table with more columns than its box (14
// programmes as groups) fades at its right edge, as a bounded list fades
// at its bottom, until its last column is in view.
function markMoreRight(wrap) {
  wrap.classList.toggle('moreRight', wrap.scrollWidth - wrap.scrollLeft - wrap.clientWidth > 4);
}
const sidewaysWatched = new WeakSet();
function markWideTables(container, body) {
  requestAnimationFrame(() => body.querySelectorAll('.gridWrap').forEach(markMoreRight));
  if (sidewaysWatched.has(container)) return;
  sidewaysWatched.add(container);
  container.addEventListener('scroll', (event) => {
    if (event.target.matches?.('.gridWrap')) markMoreRight(event.target);
  }, { capture: true, passive: true });
}
let scrollWatch = null;
function watchScroll(container) {
  if (scrollWatch) scrollWatch.container.removeEventListener('scroll', scrollWatch.mark, true);
  const mark = (event) => { if (event.target.matches?.('#tabBody, .pane')) markMore(event.target); };
  container.addEventListener('scroll', mark, { capture: true, passive: true });
  scrollWatch = { container, mark };
}

// Fits again when the window changes or anything above the body grows
// (Help opened, a panel shown).
let watched = null;
export function watchBench(container) {
  if (watched) { watched.observer.disconnect(); window.removeEventListener('resize', watched.fit); }
  const fit = () => fitBench(container);
  const observer = new ResizeObserver(fit);
  for (const part of container.querySelectorAll('#stepHead, .workInfo, .projectPanels')) observer.observe(part);
  window.addEventListener('resize', fit);
  watchScroll(container);
  watched = { observer, fit };
}

// Keeps an element in view in the pane that holds it, or in the window.
export function keepInView(element, block = 'center') {
  const pane = element.closest('.work.fit .pane') ?? element.closest('.work.fit:not(.split) #tabBody');
  const frame = pane ? pane.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, height: window.innerHeight };
  const box = element.getBoundingClientRect();
  if (box.top < frame.top || box.bottom > frame.bottom) element.scrollIntoView({ block: box.height > frame.height ? 'start' : block });
}

// Ane, 7 Dec 16:25 UTC: long lists ran far below the window ("a lot of
// overflow"), pushing what you work with out of sight. On a laptop a long
// list gets a height that ends at the bottom of the window, with room for
// what follows it in its column (a "Next cluster" button), and scrolls
// inside. The page still scrolls as one, and a list hands the wheel back to
// the page at its ends, so no part of the screen is dead to the wheel (the
// trap of PR 219).
const LONG_LIST_SELECTORS = ['.codingForm', '.categoryBeside', '.codeRows:not(.codingForm .codeRows)', '.focusAnswers', '.foundAnswers', '.deidGroups', '.ctAnswers', '.byQuestion .famAnswers', '.famInterview:not(.byQuestion)', '.loose .codes', '.boardWrap > .cats', '.wholeCategory', '.bookList', '.book .codeCard', '.underAnswers', '.focusList', '.recodeButtons', '.relateList', '.chartRows', '.reviewCol .reviewList', '.reviewPanel .reviewList'];
export const LONG_LISTS = LONG_LIST_SELECTORS.join(', ');
const MIN_ROOM = 160; // px: a bounded list never shrinks below about four rows
const MOST_ROOM_BELOW = 200; // px: what follows a list in its column ("Next cluster") gets at most this
const WINDOW_MARGIN = 24; // px: between the list's end and the window's bottom
const SLACK = 8; // px: content this little taller than the room is not worth a scrollbar
const kept = new Map(); // where each list was scrolled to, so a redraw keeps the place
const seen = new WeakSet();
// The same list drawn again (same step, same first row) keeps its place; another group of answers starts at its top.
// A list whose first row changes as it is worked on names itself (data-list-key).
const keyOf = (list) => `${location.hash}|${LONG_LIST_SELECTORS.find((s) => list.matches(s))}|${list.dataset.listKey ?? (list.firstElementChild?.textContent ?? '').slice(0, 60)}`;

// Only what sits under the list in its column needs room; a sibling
// beside it (the codebook's entry next to its list) does not (round 13).
function heightBelow(list) {
  const bottom = list.getBoundingClientRect().bottom;
  let below = 0;
  for (let next = list.nextElementSibling; next; next = next.nextElementSibling) {
    const box = next.getBoundingClientRect();
    if (box.top >= bottom - 1) below += box.height;
  }
  return below;
}

// The height from the list's top to the window's bottom, less what follows it.
function roomFor(list) {
  const top = list.getBoundingClientRect().top + window.scrollY;
  const least = Number(list.dataset.leastRoom ?? MIN_ROOM); // a list under a form asks for more, so whole answers show once scrolled to
  return Math.max(least, Math.floor(window.innerHeight - top - Math.min(heightBelow(list), MOST_ROOM_BELOW) - WINDOW_MARGIN));
}

// Bounds a list taller than its room; returns whether it is bounded.
function bound(list, room) {
  const long = list.scrollHeight > room + SLACK; // the content's height, bounded or not
  list.style.maxHeight = long ? `${room}px` : '';
  list.classList.toggle('boundList', long);
  return long;
}

function unbound(list) {
  list.style.maxHeight = '';
  list.classList.remove('boundList');
}

// The first time a list is seen: back to its kept place, and remember the place as it scrolls.
function rememberPlace(list, long) {
  if (seen.has(list)) return;
  seen.add(list);
  const key = keyOf(list);
  if (long && kept.has(key)) list.scrollTop = kept.get(key);
  list.addEventListener('scroll', () => { kept.set(key, list.scrollTop); markMore(list); }, { passive: true });
}

export function fitLists(container) {
  offerCutText(container); // first: it changes how high the lists are
  markBoxes(container);
  const on = matchMedia(BENCH).matches;
  for (const list of container.querySelectorAll(LONG_LISTS)) {
    if (!on || !list.getClientRects().length) { unbound(list); continue; }
    const long = bound(list, roomFor(list));
    reachByKeys(list, long);
    rememberPlace(list, long);
    keepFocusInView(list, long); // after the kept place is put back
    markMore(list);
  }
}
// Two codes compared in boxes of a set height: that there is more to read
// shows at the edge, as in the lists above. One answer in view looked like
// all there was (walk of 28 Dec 2026).
const BOXES = '.pairList';
function markBoxes(container) {
  for (const box of container.querySelectorAll(BOXES)) {
    box.classList.add('boundList');
    if (!seen.has(box)) {
      seen.add(box);
      box.addEventListener('scroll', () => markMore(box), { passive: true });
    }
    reachByKeys(box, box.scrollHeight > box.clientHeight + SLACK);
    markMore(box);
  }
}
// Laptop review 4 (9 Dec): a bounded list that holds nothing to Tab to
// (answers to read, as in the Thematic map's "Both" column) could not be
// scrolled with the keyboard (WCAG 2.1.1; axe scrollable-region-focusable).
// Such a list becomes one Tab stop, so the arrow keys scroll it. Only the
// tabindex set here is taken away again.
const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]';
function reachByKeys(list, long) {
  const reach = long && !list.querySelector(FOCUSABLE);
  if (reach && !list.hasAttribute('tabindex')) { list.tabIndex = 0; list.dataset.reach = ''; }
  else if (!reach && 'reach' in list.dataset) { list.removeAttribute('tabindex'); delete list.dataset.reach; }
}

// Laptop review 5 (9 Dec): a part drawn again puts focus back on its row
// before the list is bounded (layout stability cause 8), so the browser
// scrolled for an unbounded list and, once bounded, the focused row sat
// below the list's edge (Focused coding: a code 234 px under the window).
// Once the list has its height, its own scroll brings the focused row in.
const lastFocus = new Map(); // list's key -> the part (data-focus) that had focus when it was last fitted
const FADE_ROOM = 20; // px: the lists' scroll-padding-bottom in styles.css, above the fade
// Focus on a part of a list that is in view already: the list stays where it is.
export function focusInPlace(element) {
  element.focus({ preventScroll: true });
  const list = element.closest(LONG_LISTS);
  if (list) lastFocus.set(keyOf(list), element.dataset.focus ?? element);
}

function keepFocusInView(list, long) {
  const focused = document.activeElement;
  // Only for a focus that is new since the last fit: a row the person has
  // since scrolled away from with the wheel stays where they put it, also
  // when the same list is drawn again (28 Dec 2026: it sprang back to the
  // ticked answer when the computer was done, and a press hit another one).
  const key = keyOf(list);
  const part = focused?.dataset?.focus ?? focused;
  if (lastFocus.get(key) === part) return;
  lastFocus.set(key, part);
  if (!long || !focused || focused === list || !list.contains(focused)) return;
  const row = focused.getBoundingClientRect();
  const box = list.getBoundingClientRect();
  if (row.bottom > box.bottom) list.scrollTop += row.bottom - box.bottom + FADE_ROOM;
  else if (row.top < box.top) list.scrollTop -= box.top - row.top;
}

// Fits again after any redraw (a step drawing only its own part, too) and
// when the window changes.
let listWatch = null;
export function watchLists(container) {
  if (listWatch) { window.removeEventListener('resize', listWatch.fit); listWatch.observer.disconnect(); }
  let queued = false;
  const fit = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; fitLists(container); }); };
  const observer = new MutationObserver(fit);
  observer.observe(container, { childList: true, subtree: true });
  window.addEventListener('resize', fit);
  listWatch = { fit, observer };
  fit();
}
