// Plan 5, week 2: the whole of a long list with the part you are in marked
// (overview first, then zoom, Shneiderman 1996; common region, Gestalt).
// Each part of ten is a box; the open one is light blue. Where the person's
// own decisions can be counted, a box holds a dot per item, filled when that
// item is done. Where the method keeps no such count (reflexive thematic
// analysis), or looking is not a decision (focused coding), the box says
// which items it holds and nothing about how far they are.
//
// The line above always names the total, any box can be opened, and the
// button under the list goes on to the next part. Nothing is held back.
//
// A view is { unit, states, at, verb }; verb ("charted") is what a filled
// dot means, and is left out where nothing is counted.
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { partsOf, partProgress, firstPartLeft } from '../core/parts.js';

const MOST_RANGES = 6; // more boxes that only say a range than this become one menu
const MANY_PARTS = 24; // above this a dot is too small to read; the box fills instead
const number = (n) => n.toLocaleString('en-GB');
const capitalised = (text) => text[0].toUpperCase() + text.slice(1);
const unitsOf = (view) => `${view.unit}s`;
const isMany = (view) => partsOf(view.states.length).length > MANY_PARTS;

const rangeWords = ({ from, to }) => (to - from === 1 ? number(to) : `${number(from + 1)} to ${number(to)}`);
const doneWords = ({ from, to, done }, verb) => `${done} of ${to - from} ${verb}`;

function boxName(view, at) {
  const progress = partProgress(view.states, at);
  const items = progress.to - progress.from === 1 ? view.unit : unitsOf(view);
  return `${capitalised(items)} ${rangeWords(progress)}${view.verb ? `, ${doneWords(progress, view.verb)}` : ''}`;
}

function filledShare(view, at) {
  const { from, to, done } = partProgress(view.states, at);
  return `width:${Math.round((100 * done) / (to - from))}%`;
}

// With many boxes a range took two lines, so each says its first item only.
function boxInside(view, { from, to }, at) {
  if (!view.verb) return `<span class="partRange">${number(from + 1)}${to - from > 1 && !isMany(view) ? `–${number(to)}` : ''}</span>`;
  if (isMany(view)) return `<span class="partFill" style="${filledShare(view, at)}"></span>`;
  return view.states.slice(from, to).map((state) => `<i class="${state}"></i>`).join('');
}

function lineHtml(view) {
  const total = view.states.length;
  const progress = partProgress(view.states, view.at);
  const where = partsOf(total).length < 2 ? plural(total, view.unit) : `${capitalised(unitsOf(view))} ${rangeWords(progress)} of ${number(total)}`;
  return `<b>${where}</b>${view.verb ? ` · ${doneWords(progress, view.verb)}` : ''}`;
}

const boxHtml = (view, part, at) => `<button class="partBox" data-part="${at}"${at === view.at ? ' aria-current="true"' : ''} aria-label="${esc(boxName(view, at))}">${boxInside(view, part, at)}</button>`;

// Fifteen boxes that only said "91 to 100" were the first thing seen over a
// theme's answers and the last thing used (backlog 7.8): the line that says
// where you are is then also the way to any other ten.
const isMenu = (view, parts) => !view.verb && parts.length > MOST_RANGES;

function menuHtml(view, parts) {
  const total = number(view.states.length);
  const options = parts.map((part, at) => `<option value="${at}"${at === view.at ? ' selected' : ''}>${rangeWords(part)}</option>`).join('');
  return `<label class="partWhere partMenu"><b>${capitalised(unitsOf(view))}</b> <select class="field small" id="partMenu" data-focus="partMenu">${options}</select> <b>of ${total}</b></label>`;
}

function boxesHtml(view, parts) {
  const look = `${view.verb ? '' : ' ranges'}${isMany(view) ? ' many' : ''}`;
  return `<div class="partBoxes${look}" role="group" data-arrows aria-label="All ${number(view.states.length)} ${esc(unitsOf(view))}, ten in each box">${parts.map((part, at) => boxHtml(view, part, at)).join('')}</div>`;
}

// beside: what else the line holds (the order of the list, a switch).
export function partStripHtml(view, { beside = '' } = {}) {
  const parts = partsOf(view.states.length);
  if (!parts.length) return '';
  if (isMenu(view, parts)) return `<div class="partStrip"><p class="small partLine">${menuHtml(view, parts)}${beside}</p></div>`;
  return `<div class="partStrip"><p class="small partLine"><span class="partWhere" role="status">${lineHtml(view)}</span>${beside}</p>${parts.length > 1 ? boxesHtml(view, parts) : ''}</div>`;
}

// What is left, here and in the other boxes, so a finished box never reads
// as a finished step.
function leftWords(view) {
  if (!view.verb) return '';
  const { left, elsewhere } = partProgress(view.states, view.at);
  if (!left && !elsewhere) return `All ${number(view.states.length)} ${view.verb}`;
  return `${left} left here, ${number(elsewhere)} in the other boxes`;
}

// Users asked who chose ten and whether one box may be enough for today
// (plan 5 week 2, second walk). No method sets a part, so the app says so.
const PACE = 'Ten at a time is the app’s choice, not the method’s. Stop after any ten and continue later.';

// beside: what takes the place of the counts where nothing is counted.
export function partFootHtml(view, { beside = '' } = {}) {
  const parts = partsOf(view.states.length);
  if (parts.length < 2) return '';
  const next = parts[view.at + 1];
  const size = next ? next.to - next.from : 0;
  const finished = view.verb && !partProgress(view.states, view.at).left;
  const button = `<button class="btn small go partNext" id="partNext" data-focus="partNext"${finished ? ' data-part-done' : ''}>Next ${size === 1 ? view.unit : `${size} ${esc(unitsOf(view))}`}</button>`;
  return `<div class="partFoot">${beside || (view.verb ? `<span class="small partLeft">${leftWords(view)}</span>` : '')}<span class="small partPace">${PACE}</span>${next ? button : ''}</div>`;
}

// After a decision that does not draw the screen again: the marks and
// numbers change where they stand, so a press on its way to a box lands.
export function refreshParts(body, view) {
  const parts = partsOf(view.states.length);
  const line = $('.partWhere', body);
  if (line && !line.matches('.partMenu')) line.innerHTML = lineHtml(view);
  for (const box of $$('.partBox', body)) {
    const at = Number(box.dataset.part);
    box.setAttribute('aria-label', boxName(view, at));
    $$('i', box).forEach((dot, k) => { dot.className = view.states[parts[at].from + k]; });
    $('.partFill', box)?.setAttribute('style', filledShare(view, at));
  }
  const left = $('.partLeft', body);
  if (left) left.textContent = leftWords(view);
  $('#partNext', body)?.toggleAttribute('data-part-done', !partProgress(view.states, view.at).left);
}

// open(at): the screen opens that part, with focus on its first item, so the
// next key press works on the list and not on the boxes.
export function wireParts(body, view, open) {
  for (const box of $$('.partBox', body)) box.onclick = () => open(Number(box.dataset.part));
  $('#partMenu', body)?.addEventListener('change', (event) => open(Number(event.target.value)));
  $('#partNext', body)?.addEventListener('click', () => open(view.at + 1));
}

// Which part each list has open, for this visit. key: the list's own name;
// first: which part to open when none was chosen yet.
export function openPartOf(ws, key, states, first = () => firstPartLeft(states)) {
  ws.partsOpen ??= new Map();
  if (!ws.partsOpen.has(key)) ws.partsOpen.set(key, first());
  return Math.min(ws.partsOpen.get(key), Math.max(0, partsOf(states.length).length - 1));
}

export function setOpenPart(ws, key, at) {
  (ws.partsOpen ??= new Map()).set(key, at);
}
