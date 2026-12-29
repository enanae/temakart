// Design round 37 (7 Dec): one full fill per view, and it means "your next
// move". Every other coloured button wears a wash of its colour (styles.css).
// The screen's main job decides which move that is: MAIN_MOVES lists them in
// order, and the first one that is shown and can be pressed gets class
// "main". It follows the work: once a code is typed, Apply code is the move;
// with the field empty, Next answer is.

// A name, code or memo typed into a form's field: sending it is the move.
// Read from the field's value, not :placeholder-shown, which never matches
// a field without a placeholder (round 14: an empty Familiarisation memo
// took the fill from Next interview). Text that has been sent already, such
// as the search whose answers are shown, is in the field's data-sent.
export const TYPED = 'form button[type="submit"]';
const typed = (button) => [...(button.form?.querySelectorAll('input.field, textarea') ?? [])]
  .some((field) => field.type !== 'hidden' && field.value.trim() !== (field.dataset.sent ?? ''));

export const MAIN_MOVES = [
  TYPED,
  // "Back to step N" (design round "Moving on early") is never the main
  // move: round 19 fresh eyes, 3 of 3, read a filled Back beside a washed
  // Next as the app telling them to go backwards. Next keeps the fill.
  // The answers are coded: their codes are read before the next step, once,
  // then code by code (design round of 27 Dec 2026).
  '#compareCodes:not([data-seen])', '#nextCode:not([data-seen])',
  // Design round 42: a step whose own count is full (all of its answers,
  // or its first sample's): the next step is the move.
  // Every answer chosen for a category is read: judge it.
  '#besideJudge.go',
  '#nextStep[data-step-done]',
  // Plan 5, week 2: every item in the open box is done: the next box.
  '#partNext[data-part-done]',
  // Arriving: choose a file, check the columns, start with a method.
  '.dropBtn.go', '#openSaved', '#go', '#start',
  // Coming back: continue where you stopped.
  '#homeCarryOn', '[data-carry]',
  // Working through the data, in the way you last moved.
  '#nextInOrder.go, #mostDifferent.go', '#flagNext', '#recodeNext[data-coded]',
  // Plan 10: answers to this question are waiting, so reading on comes
  // before the next question (its button skipped 313 answers of a survey).
  '#famMore', '#famNext', '#nextUnread', '#ctNextGroup',
  '#areaRead', '#mapOpen.go', '#toIndexing', '#toRead', '#ctModelRun',
  // The step's own things in the list of steps: the one that needs you first.
  '.railThing[data-next]',
  // The same in the steps that list their themes beside the work.
  '.themeColumn [data-next]',
  // Two coders (design round 43): code the sample, then compare.
  '#drawSample.go', '#codeSample.go', '#compareFirst',
  // De-identify: the first names, places or codes not decided on yet. Words
  // with only a capital letter are not put forward for replacing (14.1). The
  // columns are in the same line, so the first on the page comes first: after
  // the places, a user followed the button past the columns (29 Dec 2026).
  '[data-group-replace]:not([data-weak]), .deidGroup:not([data-weak]) [data-replace], [data-column-replace]',
  '[data-group-open][data-weak]',
  // Nothing left to do here: the next step.
  '#nextStep:not(.second):not([data-not-ready])',
];

const pressable = (el) => !el.disabled && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0;

export function pickMainMove(root) {
  for (const selector of MAIN_MOVES) {
    const found = [...root.querySelectorAll(selector)].find((el) => pressable(el) && (selector !== TYPED || typed(el)));
    if (found) return found;
  }
  return null;
}

export function markMainMove(root) {
  const main = pickMainMove(root);
  for (const el of root.querySelectorAll('.main')) if (el !== main && el.matches('.btn, .railThing')) el.classList.remove('main');
  main?.classList.add('main');
}

// Keeps the mark right as screens render and fields fill: once per frame at most.
export function watchMainMove(root = document.body) {
  let queued = false;
  const settle = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; markMainMove(root); });
  };
  new MutationObserver(settle).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'data-step-done', 'data-part-done', 'data-next'] });
  root.addEventListener('input', settle);
  settle();
}
