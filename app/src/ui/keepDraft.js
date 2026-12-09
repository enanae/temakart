// Design round 68 (Lane D, waiting for the computer): when the computer's
// work arrives (similar answers found), the screen is drawn again, and that
// redraw must take nothing from the person. Measured on main: a code half
// typed ("learning tog") was emptied the moment the similar answers came.
// keepDraft runs a redraw and puts back what the person was in the middle
// of: the focused field, its text, its cursor, and the scroll of the page.
const TYPED = 'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea';

export function keepDraft(redraw, doc = globalThis.document) {
  const active = doc?.activeElement;
  const key = active?.matches?.(TYPED) ? active.dataset.focus || active.id : null;
  const draft = key ? { value: active.value, start: active.selectionStart, end: active.selectionEnd } : null;
  const scroll = globalThis.scrollY ?? 0;
  redraw();
  if (globalThis.scrollY !== undefined && globalThis.scrollY !== scroll) globalThis.scrollTo(0, scroll);
  if (!draft) return;
  const field = doc.querySelector(`[data-focus="${CSS.escape(key)}"]`) ?? doc.getElementById(key);
  if (!field) return;
  if (field.value === '' && draft.value !== '') field.value = draft.value;
  if (doc.activeElement !== field) field.focus({ preventScroll: true });
  try { field.setSelectionRange(draft.start, draft.end); } catch { /* some inputs have no cursor */ }
}
