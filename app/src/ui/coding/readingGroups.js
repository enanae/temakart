// Familiarisation by question: the answers in groups, one group open with
// its whole list, the others boxes above it (overview first, Shneiderman
// 1996). An answer counts as shown when it has been on the screen, not when a
// button was pressed.
//
// 28 Dec 2026, the whole app walked with short survey answers: "Next answers"
// stood under four visible answers of twenty and marked all twenty as read,
// and the finished groups piled up above the open one until no answer was in
// view. Of four ways to read (18 simulated users), 13 chose this one: Next
// always brings the next answers not shown yet, first further down in the
// group, then in the next group. Nothing is held back; the line beside the
// button says what has not been shown.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { matches } from '../media.js';
import { wordHeadOf } from '../lexicon.js';
import { markRail } from '../frameRail.js';
import { showHowItReads } from './howItReads.js';
import { runsOf, nextToRead, ORDERS } from '../../core/familiarisation.js';
import { typicalWordsOf } from '../../core/clusterWords.js';
import { stopWordsOf } from '../../core/wordCounts.js';

const TYPICAL_WORDS = 5;
const WORDS_IN_BOX = 3;
const EDGE = 4; // px: an answer this close to the edge of its list is in view
const SAVE_AFTER = 400; // ms: scrolling is saved once it rests

// ---- the groups ----

// Clusters as groups: [{ name, short, words, items, size, ids }]. short: on
// the group's box; a run says its first answer, as the boxes of a long list do
// (partStrip.js), so that sixteen of them stay one line.
// once(answers): the same text from many students shown once, as items.
export function clusterGroups(ws, answers, clusters, once) {
  const texts = answers.map((a) => ({ text: ws.project.deid.shown(a.text, a.personId), personId: a.personId }));
  const words = typicalWordsOf(texts, clusters, { stopWords: stopWordsOf(ws.project.stopWordChanges), top: TYPICAL_WORDS, head: wordHeadOf(ws) });
  return clusters.map(({ indexes }, n) => {
    const items = once(indexes.map((i) => answers[i]));
    return { ...groupOf(items), name: `Cluster ${n + 1}`, short: `Cluster ${n + 1}`, words: (words[n] ?? []).map((w) => w.word ?? w) };
  });
}

// Runs of answers in the chosen order as groups.
export function runGroups(items) {
  let first = 1;
  return runsOf(items.length).map(({ indexes }) => {
    const group = groupOf(indexes.map((i) => items[i]));
    const from = first;
    first += group.size;
    return { ...group, name: `Answers ${from}–${first - 1}`, short: String(from), words: [] };
  });
}

function groupOf(items) {
  const ids = items.flatMap((item) => item.ids);
  return { items, ids, size: ids.length };
}

// ---- which group is open ----
// The one opened on this visit, else the first with answers not shown yet.
const openedNow = (ws) => (ws.famOpenGroup ??= new Map());
const placeKey = ({ question, order }) => `${order}|${question}`;

export function openGroupOf(ws, reading) {
  const { groups } = reading;
  const opened = openedNow(ws).get(placeKey(reading));
  if (opened < groups.length) return opened;
  return nextToRead(groups, ws.project.familiarisation.seen, 0)?.group ?? 0;
}

// ---- how far ----

const shownIn = (ids, seen) => ids.filter((id) => seen.has(id)).length;
const allIds = (groups) => groups.flatMap((g) => g.ids);

function countHtml(groups, at, seen) {
  const ids = allIds(groups);
  const open = groups.length > 1 ? `<b>${esc(groups[at].name)}</b> · ` : '';
  return `${open}${shownIn(ids, seen)} of ${plural(ids.length, 'answer')} shown`;
}

// What Next brings, said beside it.
function nextWords({ groups }, at, seen, isAbove) {
  const next = nextToRead(groups, seen, at);
  if (!next) return 'All the answers to this question have been shown.';
  const { size, ids } = groups[at];
  if (next.group !== at) return `${size === 1 ? 'This answer has been shown.' : `All ${size} of these have been shown.`} Next: ${groups[next.group].name}`;
  return `${size - shownIn(ids, seen)} of these ${size} not shown yet${isAbove(next.id) ? ', further up' : ''}`;
}

// ---- the screen ----

function boxHtml(group, n, at, seen) {
  const shown = shownIn(group.ids, seen);
  const words = group.words.slice(0, WORDS_IN_BOX).map(esc).join(', ');
  return `<button class="partBox famBox${shown === group.size ? ' allShown' : ''}" title="${esc(group.name)}" data-fam-group="${n}" data-focus="famGroup${n}"${n === at ? ' aria-current="true"' : ''} aria-label="${esc(boxName(group, shown))}">
    <span class="famBoxName">${esc(group.short)}</span>${words ? `<span class="famBoxWords">${words}</span>` : ''}
    <span class="famFill" style="width:${share(shown, group.size)}"></span></button>`;
}

const boxName = (group, shown) => `${group.name}, ${shown} of ${group.size} shown`;
const share = (part, whole) => `${Math.round((100 * part) / whole)}%`;

// reading: { question, order, groups }; itemHtml(item): what one answer shows.
export function groupsHtml(ws, reading, itemHtml) {
  const { groups, order } = reading;
  const { seen } = ws.project.familiarisation;
  const at = openGroupOf(ws, reading);
  const clustered = order === ORDERS.SIMILAR;
  const how = clustered ? '<button class="btn small show" id="famHow" data-focus="famHow">How similar answers are found</button>' : '';
  const boxes = groups.length > 1 ? `<div class="partBoxes ranges famBoxes${clustered ? ' withWords' : ''}" role="group" data-arrows aria-label="${clustered ? 'Clusters' : 'Groups of answers'}">${groups.map((g, n) => boxHtml(g, n, at, seen)).join('')}</div>` : '';
  const items = groups[at].items.map((item, k) => `<li data-item="${k}">${itemHtml(item)}</li>`).join('');
  return `<p class="small partLine"><span id="famShown">${countHtml(groups, at, seen)}</span>${how}</p>${boxes}
    <ol class="famAnswers" id="famList" data-own data-list-key="${esc(`${placeKey(reading)}|${at}`)}">${items}</ol>
    <div class="partFoot famFoot"><button class="btn small go" id="famMore" data-focus="famMore">Next answers</button><span class="small partLeft" id="famLeft"></span></div>`;
}

// ---- reading on ----

// The part of the list that can be seen: inside the list, where it scrolls,
// inside the window, and above the bar that covers its foot on a phone.
function frameOf(list) {
  const box = list.getBoundingClientRect();
  const bar = $('.famBar .moveBar');
  const covered = bar && getComputedStyle(bar).position === 'fixed' ? bar.getBoundingClientRect().top : window.innerHeight;
  return { top: Math.max(box.top, 0) - EDGE, bottom: Math.min(box.bottom, covered) + EDGE };
}

// Whether an answer can be read whole; of one taller than the frame, its end.
export function isInView(box, frame) {
  const tall = box.bottom - box.top > frame.bottom - frame.top;
  return box.bottom <= frame.bottom && box.bottom > frame.top && (tall || box.top >= frame.top);
}

let watching = null; // the listeners of the list on the screen

export function wireGroups(body, ws, reading) {
  watching?.abort();
  $('#famHow', body)?.addEventListener('click', () => showHowItReads(ws));
  const list = $('#famList', body);
  if (!list) return;
  watching = new AbortController();
  const { signal } = watching;
  const { groups } = reading;
  const fam = ws.project.familiarisation;
  const at = openGroupOf(ws, reading);
  const { items } = groups[at];
  const rowOf = (id) => list.children[items.findIndex((item) => item.ids.includes(id))];
  const isAbove = (id) => rowOf(id).getBoundingClientRect().top < frameOf(list).top;

  function showCounts() {
    $('#famShown', body).innerHTML = countHtml(groups, at, fam.seen);
    $('#famLeft', body).textContent = nextWords(reading, at, fam.seen, isAbove);
    $('#famMore', body).hidden = !nextToRead(groups, fam.seen, at);
    $$('.famBox', body).forEach((box, n) => {
      const shown = shownIn(groups[n].ids, fam.seen);
      $('.famFill', box).style.width = share(shown, groups[n].size);
      box.classList.toggle('allShown', shown === groups[n].size);
      box.setAttribute('aria-label', boxName(groups[n], shown));
    });
  }

  let resting = null;
  function keep() {
    clearTimeout(resting);
    resting = setTimeout(() => { ws.save(); markRail(ws.container, ws); }, SAVE_AFTER);
  }

  function countInView() {
    if (!list.isConnected) { watching.abort(); return; }
    const frame = frameOf(list);
    const ids = [...list.children].filter((row) => isInView(row.getBoundingClientRect(), frame)).flatMap((row) => items[row.dataset.item].ids);
    const fresh = ids.some((id) => !fam.seen.has(id));
    if (fresh) { fam.markSeen(ids); keep(); }
    showCounts();
  }

  function open(group) {
    openedNow(ws).set(placeKey(reading), group);
    ws.noteWorkHere();
    ws.changed();
    ws.say(`${groups[group].name}.`);
  }

  for (const box of $$('.famBox', body)) box.onclick = () => { ws.focusNext(box.dataset.focus); open(Number(box.dataset.famGroup)); };

  $('#famMore', body).onclick = () => {
    const next = nextToRead(groups, fam.seen, at);
    if (!next) return;
    if (next.group !== at) { ws.focusNext('famMore'); open(next.group); return; }
    ws.noteWorkHere();
    bringToTop(list, rowOf(next.id));
    ws.say(nextWords(reading, at, fam.seen, isAbove));
  };

  // The lists get their height a frame after the screen is drawn (bench.js).
  const openedKey = list.dataset.listKey;
  const isNewHere = ws.famListKey !== openedKey;
  ws.famListKey = openedKey;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (signal.aborted) return;
    const first = nextToRead([groups[at]], fam.seen, 0);
    if (isNewHere && first && shownIn(groups[at].ids, fam.seen)) bringToTop(list, rowOf(first.id), 'instant');
    countInView();
    document.addEventListener('scroll', () => requestAnimationFrame(countInView), { capture: true, passive: true, signal });
    window.addEventListener('resize', () => requestAnimationFrame(countInView), { signal });
  }));
}

// The answer at the top of what can be seen, like a page turned; the last
// ones get room under them, so that the press moves as far as any other.
function bringToTop(list, row, behavior = matches('(prefers-reduced-motion: reduce)') ? 'instant' : 'smooth') {
  if (list.scrollHeight <= list.clientHeight && !list.classList.contains('boundList')) {
    row.scrollIntoView({ block: 'start', behavior }); // on a phone the page scrolls, not the list
    return;
  }
  const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
  const missing = top + list.clientHeight - list.scrollHeight;
  if (missing > 0) list.style.paddingBottom = `${(parseFloat(list.style.paddingBottom) || 0) + missing}px`;
  list.scrollTo({ top, behavior });
}
