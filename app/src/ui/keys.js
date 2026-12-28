// D3, design round 76 (9 Dec 2026): keys you learn once. One table says
// what each key means, and it means that on every screen (Raskin, The
// Humane Interface: habituation needs monotony). Screens say which of
// these meanings they offer; they never pick their own letter.
//
//   document.onkeydown = keyHandler({ yes: () => …, no: () => … })
//   kbd('Y')  the key on its button, hidden from screen readers so the
//             button's name stays the same (aria-keyshortcuts says it)
//
// Letters act only outside text fields. A key pressed with Ctrl, Cmd or
// Alt is the browser's or the system's, except AltGr, which Norwegian and
// other layouts need for symbols (Windows reports AltGr as Ctrl+Alt).

export const MEANINGS = {
  j: 'next', k: 'back', d: 'mostDifferent', s: 'nextSimilar',
  y: 'yes', n: 'no', b: 'borderline',
  x: 'negativeCase', 0: 'nonAnswer', r: 'replace',
  m: 'meaningUnit', c: 'codeField', w: 'memo',
  '/': 'search',
  Delete: 'remove', Backspace: 'remove',
  ' ': 'tick', Enter: 'open',
};

// WCAG 2.1.4: single-letter keys can be turned off (in the palette), for
// people whose speech input or tremor sets off letters by accident.
const LETTERS = 'temakart-letter-keys';
export function letterKeysOn(store = globalThis.localStorage) {
  try { return store?.getItem(LETTERS) !== 'off'; } catch { return true; }
}
export function setLetterKeys(on, store = globalThis.localStorage) {
  try { if (on) store?.removeItem(LETTERS); else store?.setItem(LETTERS, 'off'); } catch { /* private mode: no change kept */ }
  markLetterKeys();
}
// Key letters on buttons are not shown for keys that are turned off.
export function markLetterKeys(doc = globalThis.document) {
  doc?.body?.classList.toggle('lettersOff', !letterKeysOn());
}
// Letters, digits and symbols; not Space, Enter, Delete or the arrows.
const characterKey = (key) => key.length === 1 && key !== ' ';

const FIELD = 'input, select, textarea, [contenteditable="true"]';
// Enter and Space already press a focused control; the key's own meaning
// is only for when focus rests on the work itself.
const CONTROL = 'button, a[href], summary, [role="button"], [role="tab"], [role="option"], [role="checkbox"], [role="radio"], [role="menuitem"]';

const inField = (target) => Boolean(target?.closest?.(FIELD));
const onControl = (target) => Boolean(target?.closest?.(CONTROL));
const altGraph = (event) => event.getModifierState?.('AltGraph') ?? false;

export function pressedWithModifier(event) {
  return (event.ctrlKey || event.metaKey || event.altKey) && !altGraph(event);
}

// The meaning of a key press, or null when the key is not the app's here.
// Digits are the Nth choice in a row: { meaning: 'choice', n }.
export function meaningOf(event) {
  if (pressedWithModifier(event) || inField(event.target)) return null;
  if (characterKey(event.key) && !letterKeysOn()) return null;
  if (/^[1-9]$/.test(event.key)) return { meaning: 'choice', n: Number(event.key) };
  const meaning = MEANINGS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (!meaning) return null;
  if ((meaning === 'open' || meaning === 'tick') && onControl(event.target)) return null;
  return { meaning, n: 0 };
}

// actions: { meaning: (event, n) => … }. An action that returns false
// leaves the key to the browser (nothing to do here after all).
export function keyHandler(actions) {
  return (event) => {
    const found = meaningOf(event);
    const act = found && actions[found.meaning];
    if (!act) return;
    if (act(event, found.n) === false) return;
    event.preventDefault();
  };
}

// Keys that work the same on every screen, so no screen wires them:
// W writes a memo about what is open: in the memo field, where one is in
// view, else through the button on the thing itself, else from Memos.
const MEMO_FIELDS = '#memoText, #interviewMemo';
const MEMO_BUTTONS = ['[data-memo-open][data-memo-here], #famMemoOpen[aria-expanded="false"]', '#memosToggle'];
// / opens the search of the answers, or goes to its field (GitHub, Gmail).
const SEARCH = '#answerSearchText, [data-search-open]:not(:disabled)';
const shown = (el) => el.getClientRects().length > 0;
// With single-letter keys off, a letter, digit or symbol pressed outside a
// text field reaches no screen's own key handler: one gate for all of them,
// at the window, before any screen hears the key.
export function stopsLetter(event) {
  return characterKey(event.key) && !letterKeysOn() && !pressedWithModifier(event) && !inField(event.target);
}

export function watchAppKeys(doc = document) {
  markLetterKeys(doc);
  doc.defaultView?.addEventListener('keydown', (event) => { if (stopsLetter(event)) event.stopImmediatePropagation(); }, true);
  doc.addEventListener('keydown', keyHandler({
    memo: () => {
      const field = [...doc.querySelectorAll(MEMO_FIELDS)].find(shown);
      if (field) { field.focus(); return true; }
      const button = MEMO_BUTTONS.map((which) => [...doc.querySelectorAll(which)].find(shown)).find(Boolean);
      if (!button) return false;
      button.click();
      return true;
    },
    search: () => {
      const found = [...doc.querySelectorAll(SEARCH)].filter(shown);
      const field = found.find((el) => el.matches('input'));
      if (field) { field.focus(); field.select(); } else if (found.length) found[0].click();
      else return false;
    },
  }));
}

const SHOWN = { Delete: '⌫', Backspace: '⌫', ' ': 'Space' };
export const kbd = (key) => `<kbd class="keyHint" aria-hidden="true">${SHOWN[key] ?? key}</kbd>`;
