// Design round 35 (7 Dec): one full fill per view, and it means "your next
// move". Every other coloured button wears a wash of its colour (styles.css).
// The screen's main job decides which move that is: MAIN_MOVES lists them in
// order, and the first one that is shown and can be pressed gets class
// "main". It follows the work: once a code is typed, Add code is the move;
// with the field empty, Next answer is.

export const MAIN_MOVES = [
  // A name or code typed into a field: adding it is the move.
  'form:has(.field:not(:placeholder-shown)) button[type="submit"]',
  // Arriving: choose a file, check the columns, start with a method.
  '.dropBtn.go', '#go', '#start',
  // Coming back: continue where you stopped.
  '#homeCarryOn', '[data-carry]',
  // Working through the data, in the way you last moved.
  '#nextInOrder.go, #mostDifferent.go', '#famNext', '#famGroupDone', '#nextUnread', '#ctNextGroup',
  '#areaRead', '#mapOpen', '#toIndexing', '#toRead', '#ctModelRun',
  // De-identify: the first word not decided yet.
  '[data-group-replace], [data-replace]',
  // Nothing left to do here: the next step.
  '#nextStep:not(.second):not([data-not-ready])',
];

const pressable = (el) => !el.disabled && !el.closest('[hidden],[inert]') && el.getClientRects().length > 0;

export function pickMainMove(root) {
  for (const selector of MAIN_MOVES) {
    const found = [...root.querySelectorAll(selector)].find(pressable);
    if (found) return found;
  }
  return null;
}

export function markMainMove(root) {
  const main = pickMainMove(root);
  for (const el of root.querySelectorAll('.main')) if (el !== main && el.matches('.btn')) el.classList.remove('main');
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
  new MutationObserver(settle).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden'] });
  root.addEventListener('input', settle);
  settle();
}
