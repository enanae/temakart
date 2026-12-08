// Design round 42 (8 Dec 2026): key letters on buttons and lines of keys
// show once the keyboard is in use (Tab, an arrow, or a letter outside a
// text field), like access keys in Windows and macOS, and stay for the
// session. Before that a pointer user sees "Next answer", not "Next answer
// J"; hovering a button names its key in the tooltip. Round 14's fresh
// beginner counted "keyboard letters everywhere" among the first hour's noise.
const KEY = 'temakart-keys-in-use';
const CLASS = 'keysInUse';

const inField = (el) => el instanceof Element && el.closest('input, textarea, select, [contenteditable="true"]');

export function keyboardInUse(event) {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (event.key === 'Tab' || /^Arrow/.test(event.key)) return true;
  return event.key.length === 1 && !inField(event.target);
}

export function watchKeys(doc = document, store = globalThis.sessionStorage) {
  const on = () => {
    doc.body.classList.add(CLASS);
    try { store?.setItem(KEY, '1'); } catch { /* private mode: this page only */ }
  };
  try { if (store?.getItem(KEY)) on(); } catch { /* no storage */ }
  doc.addEventListener('keydown', (event) => { if (!doc.body.classList.contains(CLASS) && keyboardInUse(event)) on(); }, true);
  // The key in the tooltip, for a pointer user who wants it.
  doc.addEventListener('pointerover', (event) => {
    const button = event.target instanceof Element && event.target.closest('button, .btn');
    if (!button || button.title) return;
    const kbd = button.querySelector('kbd');
    if (kbd) button.title = `Key: ${kbd.textContent.trim()}`;
  });
}
