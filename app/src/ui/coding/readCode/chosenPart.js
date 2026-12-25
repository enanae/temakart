// What the code field codes: the whole answer, or the part chosen in it
// (plan 5, week 3, option A of the design walk: visible state, Norman 2013;
// direct manipulation, Shneiderman 1983). Clicking a sentence or selecting
// words chooses a part; the words are marked, the two choices at the field
// follow, and the same field codes them. ws.chosen holds the part,
// { answerId, from, to } in the answer's text, or null for the whole answer.
import { $, $$ } from '../../dom.js';
import { showChosenUnit } from '../meaningUnitsView.js';
import { FIRST_CHOOSE, waitsForPart } from './unitFirst.js';
import { showApplyTarget } from './codeBeside.js';
import { placeWords, selectSentences, sentencesOf, snapToWords } from '../parts.js';

const HIGHLIGHT = 'chosen';
const canHighlight = () => typeof CSS !== 'undefined' && Boolean(CSS.highlights) && typeof Highlight !== 'undefined';

export const WHOLE_FIELD = 'Code for the whole answer';
const SELECT_WORDS = 'Select the words in the answer';
const PART_FIELD = 'Code for the chosen part of the answer';

const onPart = (ws) => Boolean(ws.chosen) || waitsForPart(ws);

// The two choices above the code field, with how a part is chosen, or
// which part is.
export function codeWhatHtml(ws) {
  const part = onPart(ws);
  const choice = (id, label, on) => `<button type="button" class="${on ? 'on' : ''}" data-code-what="${id}" data-focus="codeWhat-${id}" aria-pressed="${on}">${label}</button>`;
  return `<div class="codeWhat"><div class="seg" role="group" data-arrows aria-label="What to code">${choice('whole', 'Whole answer', !part)}${choice('part', 'Part of the answer', part)}</div>
    <span class="small" id="partWhere" role="status">${whereWords(ws)}</span></div>`;
}

function whereWords(ws) {
  const answer = ws.answer(ws.current);
  const count = sentencesOf(answer).length;
  if (ws.chosen) {
    const where = placeWords(answer, [ws.chosen]);
    return /^sentence \d+$/.test(where) ? `${where} of ${count}` : where;
  }
  return count > 1 ? 'Click a sentence, or press ↓' : SELECT_WORDS;
}

// Chooses a part of the open answer, or the whole answer (null), and shows
// it in place, so nothing on the screen moves. range: the words on screen,
// when they are selected there.
export function chooseCodePart(body, ws, place, range = null) {
  if (place) {
    const { text } = ws.answer(ws.current);
    ws.chosen = { answerId: place.answerId, ...snapToWords(text, place.from, place.to) };
    ws.unitChoice = { answerId: place.answerId, part: true };
  } else {
    ws.chosen = null;
    ws.part = null;
  }
  for (const el of $$('.chosenPart', body)) el.classList.remove('chosenPart');
  if (canHighlight()) {
    if (range) CSS.highlights.set(HIGHLIGHT, new Highlight(range));
    else CSS.highlights.delete(HIGHLIGHT);
  }
  showChosen(body, ws);
}

function showChosen(body, ws) {
  for (const button of $$('[data-code-what]', body)) {
    const on = (button.dataset.codeWhat === 'part') === onPart(ws);
    button.classList.toggle('on', on);
    button.setAttribute('aria-pressed', String(on));
  }
  const where = $('#partWhere', body);
  if (where) where.textContent = whereWords(ws);
  showChosenUnit(body, ws);
  showApplyTarget(body, ws);
  const field = $('#codeField', body);
  if (!field) return;
  field.dataset.whole ??= field.placeholder;
  const waits = waitsForPart(ws);
  field.placeholder = waits && !$('#condensed-whole', body) ? FIRST_CHOOSE : onPart(ws) ? 'Add a code for these words' : field.dataset.whole;
  field.setAttribute('aria-label', onPart(ws) ? PART_FIELD : WHOLE_FIELD);
  field.readOnly = waits;
}

// Chooses whole sentences first..last. selecting: also as the browser's own
// selection, so the bar with the other choices opens at the words; without
// it, the code field keeps the cursor.
export function chooseSentences(body, ws, first, last, { selecting = true } = {}) {
  const answer = ws.answer(ws.current);
  const sentences = sentencesOf(answer);
  const [a, b] = [Math.min(first, last), Math.max(first, last)];
  if (!sentences[a] || !sentences[b]) return false;
  if (selecting && !selectSentences(body, a, b)) return false;
  const spans = $$('.quote [data-s]', body).filter((el) => Number(el.dataset.s) >= a && Number(el.dataset.s) <= b);
  if (!spans.length) return false;
  const range = document.createRange();
  range.setStartBefore(spans[0]);
  range.setEndAfter(spans.at(-1));
  chooseCodePart(body, ws, { answerId: answer.id, from: sentences[a].start, to: sentences[b].end }, range);
  ws.part = { anchor: first, end: last };
  return true;
}

// Shift+Enter in the code field: the sentence after the part just coded, or
// null (the whole answer again) after the last one.
export function sentenceAfter(ws, part) {
  const next = sentencesOf(ws.answer(ws.current)).find((sentence) => sentence.start >= part.to);
  return next ? { answerId: part.answerId, from: next.start, to: next.end } : null;
}

export function wireCodeWhat(body, ws) {
  if (onPart(ws)) showChosen(body, ws);
  if (canHighlight()) CSS.highlights.delete(HIGHLIGHT); // drawn again with the words marked (parts.js)
  for (const button of $$('[data-code-what]', body)) {
    button.onclick = () => {
      if (button.dataset.codeWhat === 'whole') {
        document.getSelection()?.removeAllRanges();
        ws.unitChoice = { answerId: ws.answer(ws.current).id, part: false };
        chooseCodePart(body, ws, null);
      } else if (!ws.chosen && !(sentencesOf(ws.answer(ws.current)).length > 1 && chooseSentences(body, ws, 0, 0, { selecting: false }))) {
        $('#partWhere', body).textContent = SELECT_WORDS;
        return;
      }
      $('#codeField', body)?.focus({ preventScroll: true });
    };
  }
}
