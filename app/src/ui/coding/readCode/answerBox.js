// The box a long answer scrolls in, above the code field.
//
// Its height: whatever the window has left once the code field, the moves and
// the answer's codes stand under it. That was a fixed number, right for a
// window as high as the whole laptop screen (768 px). In a browser with tabs
// and an address bar (about 650 px) it left four lines, with empty room under
// the codes, and a fifth of the interview answers were cut (28 Dec 2026).
//
// Where an answer is still too long, its last line fades and a button on the
// edge says how many lines are left and shows them (visibility of system
// status, Nielsen 1994). It was only words before: pressing them did nothing.
import { $, $$ } from '../../dom.js';
import { BENCH } from '../../bench.js';
import { kbd } from '../../keys.js';
import { plural } from '../../plural.js';

const PAGE = 0.8; // of the box: a page overlaps the last one
const SLACK = 4; // px
const FADE = 28; // px, as in reading.css
const LEAST_HEIGHT = 126; // px: the question and three lines
const WINDOW_MARGIN = 24; // px, under the two rows kept for the codes: three long names take a third, and it ends inside the window

export const moreLinesHtml = '<button type="button" class="btn small show moreLines" data-focus="moreLines" hidden></button>';

// The lines that cannot be read yet: those below the box, and the one that fades.
function linesBelow(box) {
  const text = $('.quote', box);
  if (!text) return 0;
  const hidden = text.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
  return hidden > SLACK ? Math.ceil((hidden + FADE - SLACK) / parseFloat(getComputedStyle(text).lineHeight)) : 0;
}

// What must be in the window under the box. The codes count with the room
// they always have, not with how many there are, so the box is as high on
// every answer and nothing under it moves. While a split code is gone
// through, all that is pressed stands beside the answer (readCodeTab.js).
function heightUnder(box, body) {
  const codes = $('.answer .codesSlot', body);
  if (!codes) return 0;
  return codes.getBoundingClientRect().top - box.getBoundingClientRect().bottom + parseFloat(getComputedStyle(codes).minHeight);
}

function fitAnswerBox(box, body) {
  if (!matchMedia(BENCH).matches) { box.style.height = ''; return; }
  const top = box.getBoundingClientRect().top + window.scrollY;
  const room = Math.floor(window.innerHeight - top - heightUnder(box, body) - WINDOW_MARGIN);
  box.style.height = `${Math.max(LEAST_HEIGHT, room)}px`;
}

// A long answer gets room under its last line, so the button never covers it.
// Measured without taking that room away first: it would move a reader at
// the answer's end back up.
const ROOM_FOR_BUTTON = 14; // px, .longAnswer in reading.css
function markLong(box) {
  const room = box.classList.contains('longAnswer') ? ROOM_FOR_BUTTON : 0;
  box.classList.toggle('longAnswer', box.scrollHeight - room > box.clientHeight + SLACK);
}

function markCut(box, more) {
  const lines = linesBelow(box);
  box.classList.toggle('cutBelow', lines > 0);
  box.classList.toggle('cutAbove', box.scrollTop > SLACK);
  more.hidden = !box.classList.contains('longAnswer');
  more.innerHTML = lines ? `Show ${plural(lines, 'more line')} ${kbd('PgDn')}` : `Back to the top of the answer ${kbd('PgUp')}`;
}

// What stands over the box and can grow: the box gives up the room, so the
// code field stays where it is.
const OVER_THE_BOX = '#stepHead, .workInfo, .projectPanels';

let watched = null; // the box on the screen now
function watch(box, body, mark) {
  if (watched) { watched.observer.disconnect(); window.removeEventListener('resize', watched.fit); }
  const fit = () => { fitAnswerBox(box, body); markLong(box); if (read.atEnd) stayAtEnd(box); mark(); };
  const observer = new ResizeObserver(fit);
  observer.observe(box, { box: 'border-box' }); // not its content: the room for the button changes that, and it would call itself
  for (const part of $$(OVER_THE_BOX)) observer.observe(part);
  window.addEventListener('resize', fit);
  watched = { observer, fit };
  fit();
}

// How far down the open answer is read. A code draws the screen again, and
// the answer went back to its top with its last lines hidden once more: the
// ideas there were read and then not coded (six simulated users, 28 Dec 2026).
// A page turns over some frames; a screen drawn again in that time (the
// similar answers arrive) goes to where the page was going (`goal`).
// A reader at the end stays there: the screen drawn again can leave the box a
// line lower for a moment, and its last line was then hidden by every code.
let read = { answer: null, top: 0, goal: null, atEnd: false };

function stayAtEnd(box) {
  box.scrollTop = box.scrollHeight - box.clientHeight;
  read.top = box.scrollTop;
}

function turnPage(box, direction) {
  const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'; // so the eyes can follow the line they were on
  const end = box.scrollHeight - box.clientHeight;
  read.goal = Math.max(0, Math.min(end, box.scrollTop + direction * PAGE * box.clientHeight));
  box.scrollTo({ top: read.goal, behavior });
}

function keepPlace(box) {
  if (read.atEnd && box.scrollTop === read.top) return; // moved by stayAtEnd, not by the reader
  read.top = box.scrollTop;
  read.atEnd = read.top > 0 && read.top + box.clientHeight >= box.scrollHeight - SLACK;
  if (read.goal !== null && Math.abs(read.goal - read.top) < 1) read.goal = null;
}

export function wireAnswerBox(body, answer) {
  const box = $('.answerRead', body);
  if (!box) return;
  const more = $('.moreLines', body);
  if (read.answer !== answer) read = { answer, top: 0, goal: null, atEnd: false };
  const mark = () => markCut(box, more);
  box.addEventListener('scroll', () => { keepPlace(box); mark(); }, { passive: true });
  box.addEventListener('wheel', () => { read.goal = null; }, { passive: true }); // the reader chose another place
  // The cursor stays in the code field when the button is pressed.
  more.addEventListener('mousedown', (event) => event.preventDefault());
  more.onclick = () => {
    if (linesBelow(box)) turnPage(box, 1);
    else { read.goal = null; box.scrollTo({ top: 0 }); }
  };
  const top = read.goal ?? read.top;
  watch(box, body, mark);
  if (top && !read.atEnd) { box.scrollTop = top; mark(); }
}

// Page Down and Page Up read on from the code field, so the hands stay on
// the keys and the field keeps the focus (Lane A, A2 follow-up, 12 Dec).
// Returns whether the key was used.
export function scrollAnswerBox(event, body) {
  const box = $('.answerRead', body);
  if (!box || (event.key !== 'PageDown' && event.key !== 'PageUp')) return false;
  event.preventDefault();
  turnPage(box, event.key === 'PageDown' ? 1 : -1);
  return true;
}
