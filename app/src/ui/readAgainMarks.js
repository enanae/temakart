// A mark for each answer read again (core/readAgain.js), in the line under the
// step's title: black when it was left as it was, yellow when its codes were
// changed, an empty ring for a place not read yet. The open answer's mark fills
// while there is time to read it, and empties when the person goes on before
// that, so ten quick presses leave no mark at all: the thing shows it, and
// nobody is told off (Ane, 29 Dec; edit wear and read wear, Hill and Hollan
// 1992). Marks left part-filled were tried first, and five of seven simulated
// users could not tell what they were. The empty places are what kept readers
// from stopping after ten answers.
import { $, esc } from './dom.js';
import { WIDE } from './wide.js';
import { wordCount } from '../core/overview.js';
import { CODED, FIRST_PLACES, WITHOUT_CODE, fastestReading, readAgainSoFar, readingAgainNow, suitsReadingAgain, READ_AGAIN } from '../core/readAgain.js';

const NAME = 'Read coded answers again';
export const SCOPE_WORDS = 'coded answers again, picked at random';
const TEN = 10;
// Groups of ten that fit in the line: the last ones in full, the one before
// them narrow. Still earlier ones are only in the number beside the marks.
const IN_FULL = 3;
const IN_NARROW = 1;

export const isReadingAgain = (project) => Boolean(readingAgainNow(project));

export const canReadAgain = (ws) => suitsReadingAgain(ws.project.method) && !ws.sampleBlind && !ws.project.activeSample
  && ws.project.codes.byAnswer.size >= FIRST_PLACES;

export const changedWords = ({ changed, done }, which = CODED) => `${changed} of ${done} ${which === CODED ? 'changed' : 'coded'}`;

const kindOf = ({ added, removed, done }) => (added || removed ? 'recoded' : done ? 'asBefore' : 'begun');
const TITLES = { recoded: 'codes changed', asBefore: 'left as it was', begun: 'open now' };

// How long each answer has been open, for this visit only: nothing is saved
// about how fast anyone reads.
const openFor = new WeakMap(); // ws -> { times: Map(id -> ms), id, since, timer }
const watchOf = (ws) => {
  if (!openFor.has(ws)) openFor.set(ws, { times: new Map(), id: null, since: 0, timer: null });
  return openFor.get(ws);
};
const timeOn = (watch, id) => (watch.times.get(id) ?? 0) + (watch.id === id ? Date.now() - watch.since : 0);
const needed = (ws, id) => fastestReading(wordCount(ws.answers[ws.indexById.get(id)]?.text ?? ''));

export function stopWatch(ws) {
  const watch = watchOf(ws);
  if (watch.id) watch.times.set(watch.id, timeOn(watch, watch.id));
  clearTimeout(watch.timer);
  watch.id = null;
}

function startWatch(ws, id, whenRead) {
  const watch = watchOf(ws);
  if (watch.id !== id) { stopWatch(ws); Object.assign(watch, { id, since: Date.now() }); }
  clearTimeout(watch.timer);
  watch.timer = setTimeout(whenRead, Math.max(0, needed(ws, id) - timeOn(watch, id)));
}

// How far the open answer's mark is filled, and how long it has left.
function fillingStyle(ws, id) {
  const share = Math.min(1, timeOn(watchOf(ws), id) / needed(ws, id));
  return `--from:${share.toFixed(2)};animation-duration:${Math.round((1 - share) * needed(ws, id))}ms`;
}

function markHtml(ws, mark, here) {
  if (!mark) return '<i></i>';
  const kind = kindOf(mark);
  return `<i class="${kind}${here ? ' here' : ''}" title="${TITLES[kind]}"${kind === 'begun' ? ` style="${fillingStyle(ws, mark.id)}"` : ''}></i>`;
}

function marksHtml(ws, { drawn, places }, inNarrow) {
  const current = ws.answers[ws.current]?.id;
  const marks = drawn.filter(({ id, done }) => done || id === current);
  const groups = Array.from({ length: Math.ceil(Math.max(places, marks.length) / TEN) }, (_, g) => g * TEN);
  const shown = groups.slice(-(IN_FULL + inNarrow));
  const narrow = Math.max(0, shown.length - IN_FULL);
  const ofTen = (from) => Array.from({ length: Math.min(TEN, Math.max(places, marks.length) - from) }, (_, k) => marks[from + k]);
  return shown.map((from, g) => `<span class="againTen${g < narrow ? ' narrow' : ''}">${ofTen(from).map((mark) => markHtml(ws, mark, mark?.id === current)).join('')}</span>`).join('');
}

function soFarHtml(ws, which) {
  const soFar = readAgainSoFar(ws.project, which);
  return `<span class="againMarks" role="img" aria-label="${soFar.done} of ${soFar.places} read again">${marksHtml(ws, soFar, which === CODED ? IN_NARROW : 0)}</span>`;
}

function resultHtml(ws, which) {
  const soFar = readAgainSoFar(ws.project, which);
  return soFar?.done ? `<span class="againResult">${esc(changedWords(soFar, which))}</span>` : '';
}

// The button, and its marks while the answers are read. Otherwise what came of
// it, which is also there when the person decides that the step is enough.
export function readAgainHtml(ws) {
  const which = readingAgainNow(ws.project);
  const button = `<button class="btn small codesChanged" id="readAgain" data-focus="readAgain" aria-pressed="${which === CODED}">${NAME}</button>`;
  // The button stays: twenty answers without a code and nothing in them almost
  // made two of three simulated users go on, and the misses were in the others.
  if (which === WITHOUT_CODE) return `<b>${ws.project.words('Without a code')}</b>${soFarHtml(ws, which)}${resultHtml(ws, which)} ${button}`;
  return `${button}${which ? soFarHtml(ws, which) : ''}${resultHtml(ws, CODED)}`;
}

// What the marks are, behind Help.
export const readAgainHelp = (ws) => ws.project.words`<p data-help="${NAME}">The computer picks among the answers you have coded, at random, so what you find in them says something about the ones you do not read again. Each circle is one answer. It fills while the answer is open. If you go on before it is full, it stays empty and the answer comes back later. Black: you left its codes as they were. Yellow: you changed them. When one of the last ten was changed, ten more circles are added. No number of changes is right or wrong for every study. Answers without a code are picked in the same way: choose “opened without a code” beside “Read”.</p>`;

export function wireReadAgain(line, ws) {
  const which = readingAgainNow(ws.project);
  const button = $('#readAgain', line);
  if (button) button.onclick = () => {
    if (which === CODED) { ws.focusNext('readAgain'); ws.codeQuestion(null); } else ws.readPattern(READ_AGAIN, SCOPE_WORDS);
  };
  const { id } = ws.answers[ws.current];
  const open = which && readAgainSoFar(ws.project, which).drawn.find((mark) => mark.id === id);
  if (open && !open.done && matchMedia(WIDE).matches) startWatch(ws, id, () => ws.readToTheEnd(id));
  else stopWatch(ws);
}
