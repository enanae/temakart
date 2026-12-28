// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { codesWholeAnswers } from '../../../core/methods.js';
import { $, $$ } from '../../dom.js';
import { isWholeSentences, partMeant, sentencesCovering, sentencesOf } from '../parts.js';
import { takeSelection } from '../../selectionBar.js';
import { pressedWithModifier } from '../../keys.js';
import { chooseCodePart, chooseSentences, chooseWhole, wireCodeWhat } from './chosenPart.js';
import { cursorToWork, marksRelevantFirst } from './landing.js';

export const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// The key that moves now. In a text field a letter is written, so the letter
// shows only outside it; inField: the key that does the same there. Both hold
// their place, so the button keeps its width (styles/reading.css shows one).
export const moveKey = (letter, inField = '') => `<span class="moveKey">${key(letter)}${inField && `<kbd class="keyHint fromField" aria-hidden="true">${inField}</kbd>`}</span>`;

// Choosing sentences (design round 6, A2). A click on a sentence chooses
// it, Shift+click chooses up to it; a drag still selects any words. On a
// touch screen a tap selects one word, as before (selectionBar.js), and the
// bar offers Whole sentence. A click beside the text goes back to the whole
// answer. The cursor then stands where the part is written about.
export function wireParts(body, ws) {
  // Expert review Q11: the whole answer is the unit; nothing to choose.
  if (codesWholeAnswers(ws.project.method)) { ws.partTools = null; return; }
  const quote = $('.quote', body);
  const answer = ws.answer(ws.current);
  wireCodeWhat(body, ws);
  // What the selection bar asks of this screen.
  ws.partTools = {
    answerId: answer.id,
    meant: (place) => partMeant(answer, place),
    isWhole: (place) => isWholeSentences(answer, place.from, place.to),
    choose: (place, range) => chooseCodePart(body, ws, place, range),
    toField: () => $('#codeField', body)?.focus(),
    widen: (place) => {
      const range = sentencesCovering(answer, place.from, place.to);
      if (range) chooseSentences(body, ws, ...range);
    },
  };
  let pointer = 'mouse';
  quote.addEventListener('pointerdown', (event) => { pointer = event.pointerType; });
  quote.addEventListener('click', (event) => {
    if (pointer === 'touch' || event.target.closest('.notChecked')) return;
    const sentence = event.target.closest('[data-s]');
    // A drag over words is the person's own selection: leave it.
    if (!event.shiftKey && wordsSelected()) return;
    if (sentence) {
      const s = Number(sentence.dataset.s);
      chooseSentences(body, ws, event.shiftKey && ws.part ? ws.part.anchor : s, s);
    } else if (ws.chosen) chooseCodePart(body, ws, null);
    else return;
    cursorToWork(body, ws);
  });
  quote.addEventListener('keydown', (event) => writeAboutSelection(event, body, ws));
  // Caught on the way to the field, before its list of codes takes the arrows.
  for (const field of $$('#codeField, #condensed-whole', body)) {
    field.parentElement.addEventListener('keydown', (event) => {
      if (event.target !== field) return;
      if (event.altKey && event.key === 'ArrowDown') event.preventDefault(); // else the page scrolls
      chooseByArrow(event, body, ws);
    }, true);
  }
}

function wordsSelected() {
  const selection = document.getSelection();
  return Boolean(selection) && !selection.isCollapsed;
}

// Words selected with the mouse stay selected, for the bar's tools and for
// copying. The first letter typed then belongs to their code: it is written in
// the field, and no key of the answer takes it.
const LETTER = /^[\p{L}\p{N}]$/u;
function writeAboutSelection(event, body, ws) {
  if (!LETTER.test(event.key) || pressedWithModifier(event) || marksRelevantFirst(ws) || !wordsSelected()) return;
  takeSelection(); // also before the bar has opened
  if (!ws.chosen) return;
  event.stopPropagation();
  cursorToWork(body, ws);
}

// The sentence that ↓ (step 1) or ↑ (-1) comes to: from the chosen part, or
// from the first one in view where the answer is scrolled.
function sentenceFrom(body, ws, step) {
  const answer = ws.answer(ws.current);
  const last = sentencesOf(answer).length - 1;
  if (ws.chosen) {
    const [first, end] = sentencesCovering(answer, ws.chosen.from, ws.chosen.to);
    const from = ws.part?.end ?? (step > 0 ? end : first);
    return Math.max(0, Math.min(last, from + step));
  }
  if (step < 0) return last;
  const top = $('.answerRead', body)?.getBoundingClientRect().top ?? 0;
  const inView = $$('.quote [data-s]', body).find((el) => el.getBoundingClientRect().top >= top);
  return Number(inView?.dataset.s ?? 0);
}

// ↓ and ↑ choose the next or previous sentence, Shift takes more: on the
// answer, and in a field with nothing typed since the last choice (the list
// of codes opens as soon as one types, and with Alt+↓). Returns whether the
// key was used.
export function chooseByArrow(event, body, ws) {
  if ((event.key !== 'ArrowDown' && event.key !== 'ArrowUp') || pressedWithModifier(event)) return false;
  const field = event.target.closest?.('input');
  if (field?.value && !ws.arrowsChoose) return false;
  const s = sentenceFrom(body, ws, event.key === 'ArrowDown' ? 1 : -1);
  const anchor = event.shiftKey && ws.part ? ws.part.anchor : s;
  // Short survey answers offer no sentences to choose (design round 59).
  if (!chooseSentences(body, ws, anchor, s, { byKey: true })) {
    if (field) return false;
    event.preventDefault();
    ws.say('Select words in the answer to choose part of it.');
    return true;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  ws.arrowsChoose = true;
  if (!field) cursorToWork(body, ws);
  return true;
}

// Keys on the answer: the arrows, C for the code field, which codes what is
// chosen, or the whole answer, and Esc for the whole answer. Returns whether
// the key was used.
export function partKey(event, body, ws) {
  if (!event.target.closest?.('.quote')) return false;
  if (chooseByArrow(event, body, ws)) return true;
  if (event.key.toLowerCase() === 'c' && !event.shiftKey) {
    event.preventDefault();
    $('#codeField', body)?.focus();
    return true;
  }
  if (event.key === 'Escape' && ws.chosen) {
    chooseWhole(body, ws);
    ws.say('The whole answer.');
    return true;
  }
  return false;
}

// Pointing at a coded part, or its number, underlines its row under the
// answer, and pointing at a row marks its words, so it is always clear
// which code is where (design round 7, common fix).
export function wirePartLinks(body) {
  const list = $('.partList', body);
  if (!list) return;
  const light = (numbers, on) => {
    for (const n of numbers) {
      for (const el of $$(`.partRow[data-part="${n}"], .partNo[data-part="${n}"]`, body)) el.classList.toggle('hot', on);
      for (const mark of $$('mark[data-parts]', body)) if (mark.dataset.parts.split(' ').includes(n)) mark.classList.toggle('hot', on);
    }
  };
  const numbersAt = (target) => {
    const at = target.closest?.('mark[data-parts], .partNo[data-part], .partRow');
    if (!at) return [];
    return (at.dataset.parts ?? at.dataset.part).split(' ');
  };
  for (const box of [$('.quote', body), list]) {
    box.addEventListener('pointerover', (event) => light(numbersAt(event.target), true));
    box.addEventListener('pointerout', (event) => light(numbersAt(event.target), false));
    box.addEventListener('focusin', (event) => light(numbersAt(event.target), true));
    box.addEventListener('focusout', (event) => light(numbersAt(event.target), false));
  }
}
