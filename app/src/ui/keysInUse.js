// Design round 42 (8 Dec 2026): key letters on buttons and lines of keys
// show once the keyboard is in use (Tab, an arrow, or a letter outside a
// text field), like access keys in Windows and macOS. Before that a
// pointer user sees "Next answer", not "Next answer J"; hovering a button
// names its key in the tooltip. Round 14's fresh beginner counted
// "keyboard letters everywhere" among the first hour's noise.
// Round 76 (9 Dec): remembered across visits, so a keyboard user who
// comes back in a new tab sees the keys they use at once (Lane C's
// returning-user walk: 5 of 5 found "no keys shown anywhere"); and the
// tooltip names the key on keyboard focus too, not only on hover.
const KEY = 'temakart-keys-in-use';
const CLASS = 'keysInUse';

const inField = (el) => Boolean(el?.closest?.('input, textarea, select, [contenteditable="true"]'));

export function keyboardInUse(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.key === 'Tab' || /^Arrow/.test(event.key)) return true;
  return event.key.length === 1 && !inField(event.target);
}

function remembered(store) {
  try { return Boolean(store?.getItem(KEY)); } catch { return false; } // no storage
}

function remember(store) {
  try { store?.setItem(KEY, '1'); } catch { /* private mode: this visit only */ }
}

// The key of a button with one, in its tooltip.
function nameKeyInTooltip(event) {
  const button = event.target?.closest?.('button, .btn');
  if (!button || button.title) return;
  const kbd = button.querySelector('kbd');
  if (kbd) button.title = `Key: ${kbd.textContent.trim()}`;
}

export function watchKeys(doc = document, store = globalThis.localStorage) {
  const show = () => {
    doc.body.classList.add(CLASS);
    remember(store);
  };
  if (remembered(store)) show();
  doc.addEventListener('keydown', (event) => { if (!doc.body.classList.contains(CLASS) && keyboardInUse(event)) show(); }, true);
  doc.addEventListener('pointerover', nameKeyInTooltip);
  doc.addEventListener('focusin', nameKeyInTooltip);
}
