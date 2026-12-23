// Over-budget screens round (9 Dec 2026, decision D1 + D2 for Method):
// the Method sheet holds choices that rebuild your steps, so while it lies
// over the work (861 to 1719 px) it is a modal side sheet: a scrim dims
// the work, the work behind cannot be pressed or reached with Tab, and a
// press on the scrim closes it (Material 3, modal side sheet; WAI-ARIA
// dialog pattern). From 1720 px it sits beside the work and stays a
// standard side sheet. Help, Memos, the audit trail and the draft stay
// standard sheets: they are used while working (the 19-user walk). A sheet
// opened wide for a table (WIDE, plan 6 week 2) covers the work at every
// laptop size, so it is modal there too.
import { BESIDE, sheetOverWork, sheetsAtSide } from './sheets.js';

export const WIDE = 'wideSheet';

let held = null; // { sheet, scrim, marked, watch, media, label }

// Everything beside the path from the sheet up to the page body, except
// live regions (what the app says aloud while you change the method).
function behind(sheet) {
  const out = [];
  for (let node = sheet; node && node !== document.body; node = node.parentElement) {
    for (const sib of node.parentElement?.children ?? []) {
      if (sib !== node && !sib.matches('script, style, [aria-live], .sheetScrim')) out.push(sib);
    }
  }
  return out;
}

// The sheet as a dialog; while it lies over the work, the work behind is inert.
function applyHold() {
  const { sheet, scrim } = held;
  const modal = sheetOverWork() || (sheetsAtSide() && sheet.classList.contains(WIDE));
  scrim.hidden = !modal;
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-label', sheet.querySelector('h2')?.textContent.trim() || 'Method');
  if (modal) sheet.setAttribute('aria-modal', 'true');
  else sheet.removeAttribute('aria-modal');
  for (const el of held.marked) el.inert = false;
  held.marked = modal ? behind(sheet).filter((el) => !el.inert) : [];
  for (const el of held.marked) el.inert = true;
}

// sheet: the open sheet's element; close(): closes it (the scrim's press).
export function holdBehind(sheet, close) {
  releaseBehind();
  const scrim = document.createElement('div');
  scrim.className = 'sheetScrim';
  scrim.addEventListener('click', () => close());
  sheet.before(scrim);
  // A screen drawn again without this sheet takes the hold with it.
  const watch = new MutationObserver(() => { if (!sheet.isConnected || sheet.hidden) releaseBehind(); });
  watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  const media = globalThis.matchMedia?.(BESIDE);
  held = { sheet, scrim, marked: [], watch, media, label: sheet.getAttribute('aria-label'), onMedia: () => held && applyHold() };
  media?.addEventListener?.('change', held.onMedia);
  applyHold();
}

export function releaseBehind() {
  if (!held) return;
  const { sheet, scrim, marked, watch, media, label, onMedia } = held;
  held = null;
  watch.disconnect();
  media?.removeEventListener?.('change', onMedia);
  for (const el of marked) el.inert = false;
  scrim.remove();
  sheet.removeAttribute('aria-modal');
  sheet.removeAttribute('role');
  if (label === null) sheet.removeAttribute('aria-label');
  else sheet.setAttribute('aria-label', label);
}
