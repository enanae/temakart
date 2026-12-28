// Ticking answers under a code by the sentence that holds the idea (design
// round of 28 Dec 2026; direct manipulation: Shneiderman 1983). A press says
// which of an answer's ideas is meant, where a tick could only say that the
// answer has one. One press per answer: ticking a run of answers was turned
// down, as it takes in answers nobody has read.
import { $$ } from '../dom.js';
import { focusInPlace } from '../bench.js';

const selecting = () => { const s = document.getSelection(); return Boolean(s && !s.isCollapsed); };

function showPressed(row, sentences) {
  for (const span of $$('[data-s]', row)) span.classList.toggle('pressed', Boolean(sentences?.has(Number(span.dataset.s))));
}

const sentenceCount = (row) => new Set($$('[data-s]', row).map((span) => span.dataset.s)).size;

// ticks: { ids, pressed } of the open code (answersUnderCode.js). ticked():
// after any change; pressed(): after a sentence was pressed.
export function wireRows(body, ws, ticks, { ticked, pressed }) {
  const setPressed = (row, box, sentences) => {
    if (sentences.size) ticks.pressed.set(box.value, sentences); else ticks.pressed.delete(box.value);
    box.checked = sentences.size > 0;
    if (box.checked) ticks.ids.add(box.value); else ticks.ids.delete(box.value);
    showPressed(row, sentences);
    ticked();
    if (sentences.size) pressed();
  };
  const toggle = (row, box, s) => {
    const sentences = new Set(ticks.pressed.get(box.value));
    if (!sentences.delete(s)) sentences.add(s);
    setPressed(row, box, sentences);
  };
  for (const row of $$('.underAnswers .pickAnswer', body)) {
    const box = row.querySelector('input');
    box.onchange = () => {
      if (box.checked) ticks.ids.add(box.value);
      else { ticks.ids.delete(box.value); ticks.pressed.delete(box.value); showPressed(row, null); }
      ticked();
    };
    // A browser scrolls to a box ticked by its label, away from the words
    // read in a tall answer, so the label's press is done here.
    row.onmousedown = (event) => { if (event.shiftKey) event.preventDefault(); }; // else the browser selects the text between two presses
    row.onclick = (event) => {
      ticks.withShift = event.shiftKey; // other lists tick a run then; here the count says that one press ticks one answer
      if (event.target === box || event.target.closest('button')) return;
      event.preventDefault();
      if (selecting()) return;
      const sentence = event.target.closest('[data-s]');
      if (sentence) toggle(row, box, Number(sentence.dataset.s));
      else if (sentenceCount(row)) return; // beside the sentences nothing is pressed: a stray press there unticked answers
      else { box.checked = !box.checked; box.onchange(); }
      focusInPlace(box);
    };
    // ← and → on the box press the sentence before or after.
    box.onkeydown = (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      const count = sentenceCount(row);
      if (!step || !count) return;
      event.preventDefault();
      const now = ticks.pressed.get(box.value) ?? new Set();
      const from = now.size ? [...now].at(-1) : step > 0 ? -1 : count;
      const s = Math.max(0, Math.min(count - 1, from + step));
      setPressed(row, box, new Set(event.shiftKey ? [...now].filter((other) => other !== s).concat(s) : [s]));
      ws.say(`Sentence ${s + 1} of ${count} pressed: ${$$(`[data-s="${s}"]`, row).map((span) => span.textContent).join('')}`);
    };
  }
}

// Answers leave the list when they are moved. The first one in view that
// stays keeps its place under the person's eyes. Called before the move;
// call what it returns after.
export function keepRowPlace(body, leaving) {
  const list = body.querySelector('.underAnswers');
  if (!list) return () => {};
  const { top } = list.getBoundingClientRect();
  const boxes = $$('.pickAnswer input', list);
  const seen = boxes.find((box) => !leaving.includes(box.value) && box.closest('.pickAnswer').getBoundingClientRect().bottom > top);
  if (!seen) return () => {};
  const place = (box) => box.closest('.pickAnswer').getBoundingClientRect().top - box.closest('.underAnswers').getBoundingClientRect().top;
  const was = place(seen);
  const { value } = seen;
  const back = () => {
    const now = $$('.underAnswers .pickAnswer input', body).find((box) => box.value === value);
    if (now) now.closest('.underAnswers').scrollTop += place(now) - was;
  };
  return () => requestAnimationFrame(() => requestAnimationFrame(back)); // once the list has its height (bench.js)
}
