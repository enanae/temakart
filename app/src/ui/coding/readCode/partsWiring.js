// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { codesWholeAnswers } from '../../../core/methods.js';
import { $, $$ } from '../../dom.js';
import { isWholeSentences, selectSentences, sentencesCovering, sentencesOf } from '../parts.js';
import { openCodeForm } from '../../selectionBar.js';

export const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// Choosing sentences (design round 6, A2). A click on a sentence chooses
// it, Shift+click chooses up to it; a drag still selects any words. On a
// touch screen a tap selects one word, as before (selectionBar.js), and the
// bar offers Whole sentence.
function choose(body, ws, s, extend, from = null) {
  const anchor = from ?? (extend && ws.part ? ws.part.anchor : s);
  if (selectSentences(body, anchor, s)) ws.part = { anchor, end: s };
}

export function wireParts(body, ws) {
  // Expert review Q11: the whole answer is the unit; nothing to choose.
  if (codesWholeAnswers(ws.project.method)) { ws.partTools = null; return; }
  const quote = $('.quote', body);
  const answer = ws.answer(ws.current);
  const count = sentencesOf(answer).length;
  // What the selection bar asks of this screen.
  ws.partTools = {
    answerId: answer.id,
    isWhole: (place) => isWholeSentences(answer, place.from, place.to),
    widen: (place) => {
      const range = sentencesCovering(answer, place.from, place.to);
      if (range) choose(body, ws, range[1], false, range[0]);
    },
    // After Shift+Enter: the sentence after the one just coded.
    next: () => {
      const end = ws.part?.end ?? -1;
      if (end + 1 >= count) { ws.say('That was the last sentence of this answer.'); return; }
      choose(body, ws, end + 1, false);
      ws.say(`Sentence ${end + 2} of ${count} chosen. Press C to code.`);
    },
  };
  let pointer = 'mouse';
  quote.addEventListener('pointerdown', (event) => { pointer = event.pointerType; });
  quote.addEventListener('click', (event) => {
    if (pointer === 'touch') return;
    const sentence = event.target.closest('[data-s]');
    if (!sentence) return;
    const selection = document.getSelection();
    // A drag over words is the person's own selection: leave it.
    if (!event.shiftKey && selection && !selection.isCollapsed) return;
    choose(body, ws, Number(sentence.dataset.s), event.shiftKey);
  });
}

// Keys on the answer: ↓ ↑ choose the next or previous sentence, Shift
// takes more, C goes to the code field (for what is chosen, if anything). Returns whether
// the key was used.
export function partKey(event, body, ws) {
  if (!event.target.closest?.('.quote')) return false;
  const count = sentencesOf(ws.answer(ws.current)).length;
  const key = event.key;
  if (key === 'ArrowDown' || key === 'ArrowUp') {
    event.preventDefault();
    const step = key === 'ArrowDown' ? 1 : -1;
    const from = ws.part ? ws.part.end : (step > 0 ? -1 : count);
    const s = Math.max(0, Math.min(count - 1, from + step));
    choose(body, ws, s, event.shiftKey);
    // Short survey answers offer no sentences to choose (design round 59).
    if (!ws.part) { ws.say('Select words in the answer to choose part of it.'); return true; }
    const n = ws.part.anchor === ws.part.end ? `Sentence ${s + 1} of ${count} chosen.` : `Sentences ${Math.min(ws.part.anchor, s) + 1} to ${Math.max(ws.part.anchor, s) + 1} of ${count} chosen.`;
    ws.say(`${n} Press C to code.`);
    return true;
  }
  if (key.toLowerCase() === 'c' && !event.shiftKey) {
    event.preventDefault();
    // Round 76: C means "to the code field" on every screen. With a part
    // chosen, the field codes that part; with none, the whole answer.
    if (!openCodeForm()) document.querySelector('#codeField')?.focus();
    return true;
  }
  if (key === 'Escape' && ws.part) {
    ws.part = null;
    document.getSelection()?.removeAllRanges();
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
