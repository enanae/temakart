// Design round 68 (Lane D, waiting for the computer): when the computer's
// work arrives (similar answers found), the screen is drawn again, and that
// redraw must take nothing from the person. Measured on main: a code half
// typed ("learning tog") was emptied the moment the similar answers came.
// keepDraft runs a redraw and puts back what the person was in the middle
// of: the focused field, its text, its cursor, the scroll of the page, and
// how far down a long answer they had read in its own box.
const TYPED = 'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea';
const READ_IN_BOX = '.answer, .answerRead';

const answerBoxes = (doc) => [...(doc?.querySelectorAll?.(READ_IN_BOX) ?? [])];

export function keepDraft(redraw, doc = globalThis.document) {
  const active = doc?.activeElement;
  const key = active?.matches?.(TYPED) ? active.dataset.focus || active.id : null;
  const draft = key ? { value: active.value, start: active.selectionStart, end: active.selectionEnd } : null;
  const scroll = globalThis.scrollY ?? 0;
  const readTo = answerBoxes(doc).map((box) => box.scrollTop);
  redraw();
  answerBoxes(doc).forEach((box, i) => { if (readTo[i]) box.scrollTop = readTo[i]; });
  if (globalThis.scrollY !== undefined && globalThis.scrollY !== scroll) globalThis.scrollTo(0, scroll);
  if (!draft) return;
  const field = doc.querySelector(`[data-focus="${CSS.escape(key)}"]`) ?? doc.getElementById(key);
  if (!field) return;
  if (field.value === '' && draft.value !== '') field.value = draft.value;
  if (doc.activeElement !== field) field.focus({ preventScroll: true });
  try { field.setSelectionRange(draft.start, draft.end); } catch { /* some inputs have no cursor */ }
}
