// Design round 68 (Lane D, waiting for the computer): when the computer's
// work arrives (similar answers found), the screen is drawn again, and that
// redraw must take nothing from the person. Measured on main: a code half
// typed ("learning tog") was emptied the moment the similar answers came.
// keepDraft runs a redraw and puts back what the person was in the middle
// of: the focused field, its text, its cursor, the scroll of the page, and
// how far down a long answer they had read in its own box.
const TYPED = 'input:not([type=checkbox]):not([type=radio]):not([type=button]), textarea';
const READ_IN_BOX = '.answer'; // the box on the coding screen keeps its own place (answerBox.js)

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

// The same for a redraw the person asked for beside the answer (another view
// in the side panel, a code opened there): what is typed at the answer and
// how far it was read stay, while the cursor goes where the press sent it.
export function keepAnswer(redraw, doc = globalThis.document) {
  const fields = () => [...doc.querySelectorAll('.answer input, .answer textarea')].filter((field) => field.matches(TYPED));
  const nameOf = (field) => field.dataset.focus || field.id;
  const typed = new Map(fields().filter((field) => field.value).map((field) => [nameOf(field), field.value]));
  const readTo = answerBoxes(doc).map((box) => box.scrollTop);
  redraw();
  for (const field of fields()) if (!field.value && typed.has(nameOf(field))) field.value = typed.get(nameOf(field));
  answerBoxes(doc).forEach((box, i) => { if (readTo[i]) box.scrollTop = readTo[i]; });
}

// The same for a press inside the list in the side panel: the list stays where
// it was read to, so that the next answer in it is still under the eye.
export function keepPlaces(redraw, doc = globalThis.document) {
  const list = () => doc.querySelector('#side');
  const readTo = list()?.scrollTop;
  keepAnswer(redraw, doc);
  if (readTo && list()) list().scrollTop = readTo;
}
