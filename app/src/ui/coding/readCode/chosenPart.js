// What the code field codes: the whole answer, or the part chosen in it.
// Clicking a sentence, selecting words or pressing ↓ chooses a part; a line
// above the field says what the next code is for, and the words are marked
// (visible state, Norman 2013; direct manipulation, Shneiderman 1983).
// ws.chosen holds the part, { answerId, from, to } in the answer's text, or
// null for the whole answer.
//
// 28 Dec 2026: a part stays chosen after a code, until another part or the
// whole answer is chosen. Before, every code sent the choice back to the whole
// answer without a sign, so a second code for the same sentence landed there
// (12 of 15 simulated users who code chose this; 5 refused the old way).
import { $, $$ } from '../../dom.js';
import { showChosenUnit, wordsForCode } from '../meaningUnitsView.js';
import { waitsForPart } from './unitFirst.js';
import { showApplyTarget } from './codeBeside.js';
import { cursorToWork, landingPlace, marksRelevantFirst } from './landing.js';
import { moveKey } from './partsWiring.js';
import { makeUnitOf } from '../../selectionBar.js';
import { partMeant, placeWords, sentencesOf } from '../parts.js';

const HIGHLIGHT = 'chosen';
const canHighlight = () => typeof CSS !== 'undefined' && Boolean(CSS.highlights) && typeof Highlight !== 'undefined';

const WHOLE_FIELD = 'Code for the whole answer';
const PART_FIELD = 'Code for the chosen part of the answer';

const onPart = (ws) => Boolean(ws.chosen) || waitsForPart(ws);

// How a part is chosen, in words that hold for this answer and this device.
export function howToChoose(ws) {
  if (matchMedia('(pointer: coarse)').matches) return 'tap a word in the answer';
  return sentencesOf(ws.answer(ws.current)).length > 1 ? 'click a sentence, or press\u00a0↓' : 'select words in the answer';
}

// "sentence 2 of 5", "part of sentence 2".
function chosenPlace(ws) {
  const answer = ws.answer(ws.current);
  const where = placeWords(answer, [ws.chosen]);
  return /^sentence \d+$/.test(where) ? `${where} of ${sentencesOf(answer).length}` : where;
}

function targetHtml(ws) {
  const { words } = ws.project;
  if (ws.chosen) return words`Code for <b>${chosenPlace(ws)}</b>`;
  if (waitsForPart(ws)) return `<b>First choose a part:</b> ${howToChoose(ws)}`;
  return words`Code for <b>the whole answer</b> <span class="small">or ${howToChoose(ws)}</span>`;
}

export const codeWhatHtml = (ws) => `<div class="codeWhat"><span id="partWhere" role="status">${targetHtml(ws)}</span><span class="codeWhatMoves"${onPart(ws) ? '' : ' hidden'}><button type="button" class="btn small" id="codeWhole" data-focus="codeWhole">Code the whole answer</button><button type="button" class="btn small" id="partKeep" data-focus="partKeep"></button></span></div>`;

// What else is done with a chosen part: marked relevant where the method
// marks the text first, otherwise kept as a quote (and taken back). Selected words have the
// bar with their own tools as well (selectionBar.js).
function showKeep(body, ws) {
  const button = $('#partKeep', body);
  if (!button) return;
  button.hidden = !ws.chosen;
  if (!ws.chosen) return;
  const { answerId, from, to } = ws.chosen;
  const relevant = marksRelevantFirst(ws);
  const kept = relevant ? null : ws.project.quotes.ofAnswer(answerId).find((quote) => quote.from === from && quote.to === to);
  button.innerHTML = relevant ? `Relevant ${moveKey('M', '↵')}` : kept ? 'Remove the quote' : 'Use as quote';
  button.classList.toggle('make', relevant);
  button.classList.toggle('away', Boolean(kept));
  button.onclick = () => {
    if (relevant) makeUnitOf(ws, ws.chosen);
    else if (kept) ws.takeBackQuote(kept, landingPlace(ws));
    else ws.keepQuote(answerId, ws.chosen, landingPlace(ws));
  };
}

// Chooses a part of the open answer, or the whole answer (null), and shows
// it in place, so nothing on the screen moves. range: the words on screen,
// when they are selected there.
export function chooseCodePart(body, ws, place, range = null) {
  if (place) {
    ws.chosen = { answerId: place.answerId, ...partMeant(ws.answer(ws.current), place) };
    ws.unitChoice = { answerId: place.answerId, part: true };
  } else ws.chosen = null;
  ws.part = null;
  for (const el of $$('.chosenPart', body)) el.classList.remove('chosenPart');
  if (canHighlight()) {
    if (range) CSS.highlights.set(HIGHLIGHT, new Highlight(range));
    else CSS.highlights.delete(HIGHLIGHT);
  }
  showChosen(body, ws);
  ws.partChosen?.(); // a code typed before its part was chosen has a place now (codeField.js)
}

function showChosen(body, ws) {
  const where = $('#partWhere', body);
  if (where) {
    where.innerHTML = targetHtml(ws);
    $('.codeWhatMoves', body).hidden = !onPart(ws);
  }
  showChosenUnit(body, ws);
  showApplyTarget(body, ws);
  showKeep(body, ws);
  const field = $('#codeField', body);
  if (!field) return;
  showCodePlaceholder(field, ws);
  field.setAttribute('aria-label', onPart(ws) ? PART_FIELD : WHOLE_FIELD);
}

// Where the text is marked relevant before it is coded, Enter in the empty
// field marks the chosen part.
export const entersRelevant = (ws) => Boolean(ws.chosen) && marksRelevantFirst(ws);

// What the empty code field takes. A quick person writes the code in the
// condensed meaning unit field, where the cursor is first; Enter then uses the
// same words as the code, so they are not typed twice (28 Dec 2026).
export function showCodePlaceholder(field, ws) {
  field.dataset.whole ??= field.placeholder;
  const own = onPart(ws) ? 'Add a code for these words' : field.dataset.whole;
  field.placeholder = wordsForCode(ws) ? 'Type a code, or Enter for the same words' : entersRelevant(ws) ? 'Type a code, or Enter to mark it relevant' : own;
}

// Chooses whole sentences first..last. Returns whether the answer offers them.
// byKey: brings them into view in an answer that scrolls. A pressed sentence is
// in view, and text that moves under the mouse makes the next press miss.
export function chooseSentences(body, ws, first, last, { byKey = false } = {}) {
  const answer = ws.answer(ws.current);
  const sentences = sentencesOf(answer);
  const [a, b] = [Math.min(first, last), Math.max(first, last)];
  const spansOf = (from, to) => $$('.quote [data-s]', body).filter((el) => Number(el.dataset.s) >= from && Number(el.dataset.s) <= to);
  const spans = spansOf(a, b);
  if (!sentences[a] || !sentences[b] || !spans.length) return false;
  document.getSelection()?.removeAllRanges();
  chooseCodePart(body, ws, { answerId: answer.id, from: sentences[a].start, to: sentences[b].end });
  for (const span of spans) span.classList.add('chosenPart');
  ws.part = { anchor: first, end: last };
  if (byKey) keepInBox($('.answerRead', body), spansOf(last, last));
  return true;
}

const FADE = 28; // px at the edge of a cut answer that cannot be read (reading.css)

function keepInBox(box, spans) {
  if (!box) return;
  const { top, bottom } = box.getBoundingClientRect();
  const above = top + FADE - spans[0].getBoundingClientRect().top;
  const below = spans.at(-1).getBoundingClientRect().bottom - (bottom - FADE);
  if (above > 0) box.scrollTop -= above;
  else if (below > 0) box.scrollTop += Math.min(below, -above);
}

export function chooseWhole(body, ws) {
  document.getSelection()?.removeAllRanges();
  ws.unitChoice = { answerId: ws.answer(ws.current).id, part: false };
  chooseCodePart(body, ws, null);
}

export function wireCodeWhat(body, ws) {
  if (onPart(ws)) showChosen(body, ws);
  if (canHighlight()) CSS.highlights.delete(HIGHLIGHT); // drawn again with the words marked (parts.js)
  const whole = $('#codeWhole', body);
  if (whole) whole.onclick = () => { chooseWhole(body, ws); cursorToWork(body, ws); };
}
