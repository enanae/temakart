// Design round 29, part 3 (round 11, problem 6: four ways to open "more"):
// on a laptop, Help, Memos, Method and Audit trail all open in one side
// sheet at the right edge. One sheet is open at a time: opening one closes
// the other. Under 1440 px the sheet lies over the work; from 1440 px the
// page moves left so the sheet sits beside the work (styles.css:
// body.sheetOpen). Under 861 px the panels stay in the page.
// The design round said 1280 px; at 1366 px the work was left 520 px
// wide beside the sheet (answers wrapped every few words), so 1440 px.
// Round 14 (8 Dec): at 1440 px the coding screen beside the sheet had
// 630 px for answer and side panel together; Next answer and Most
// different ran out of their buttons and the side tabs were cut. From
// 1720 px the work keeps about what a 1366 px window gives it.

import { enter } from './motion.js';
import { matches } from './media.js';

export const SIDE = '(min-width: 861px)';
export const BESIDE = '(min-width: 1720px)';

export const sheetsAtSide = () => matches(SIDE);
export const sheetBeside = () => matches(BESIDE);
// Between 861 and 1719 px a sheet lies over the work.
export const sheetOverWork = () => sheetsAtSide() && !sheetBeside();

let open = null; // { close, sheet }: the sheet open now and how to close it

// Closes the sheet open now, when what was pressed in it leads elsewhere.
export const closeSheet = () => open?.close();

const forget = () => {
  open = null;
  globalThis.document?.body.classList.remove('sheetOpen');
};
// The sheet open now, wired by this close() or this element: a screen
// drawn again passes a new close() for the same sheet (round 14).
const isOpen = (close, sheet) => Boolean(open && (open.close === close || (sheet && open.sheet === sheet)));
// A sheet opened by a press or key now, not drawn again with its screen.
const openedByPerson = () => !globalThis.document?.body.classList.contains?.('sheetOpen') && (globalThis.navigator?.userActivation?.isActive ?? false);
// A screen drawn again takes its sheet with it.
const tidy = () => { if (open?.sheet && !open.sheet.isConnected) forget(); };

// close(): closes the sheet being opened, for when another one opens.
// sheet: its element.
export function sheetOpened(close, sheet = null) {
  // Lane D (design round 63): a sheet the person opens enters from the
  // edge it lives on; one drawn again with its screen, or open already,
  // does not move.
  const fresh = openedByPerson();
  tidy();
  // The same sheet wired again (a screen drawn again) is not another sheet:
  // closing it would hide the sheet just opened (round 14).
  if (open && !isOpen(close, sheet)) open.close();
  open = { close, sheet };
  globalThis.document?.body.classList.add('sheetOpen');
  if (fresh && sheet && sheetsAtSide()) enter(sheet, { fromLeft: sheet.offsetLeft === 0 });
}

// sheet: its element. A screen that wires its sheet again passes a new
// close(), so the element also counts (round 14: after a reload Help
// closed but the page kept the room for it).
export function sheetClosed(close, sheet = null) {
  tidy();
  if (isOpen(close, sheet)) forget();
}

// Design round 64 (9 Dec, laptop review after round 16): Close stuck to the
// top on its own and covered whatever scrolled under it (the Method sheet's
// "Negative cases" chip). The sheet's title and Close now share one bar that
// stays at the top with a white ground; content scrolls under it, and a
// hairline shows only once something has (Material 3 side sheets; Apple
// HIG sheets). box: the sheet. Its first heading (an h2, or a title row with
// Help) and its Close move into the bar; drawn again, the bar takes the new
// heading.
export function sheetBar(box) {
  const close = box.querySelector(':scope > .sheetClose, :scope > .sheetBar > .sheetClose');
  if (!close) return;
  const title = box.querySelector(':scope > .titleRow, :scope > h2, :scope > :not(.sheetBar) > h2:first-child');
  let bar = box.querySelector(':scope > .sheetBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.className = 'sheetBar';
    box.prepend(bar);
    box.addEventListener('scroll', () => bar.classList.toggle('under', box.scrollTop > 0), { passive: true });
  }
  if (title && title.parentElement !== bar) {
    for (const old of [...bar.children]) if (old !== close) old.remove();
    bar.prepend(title);
  }
  bar.append(close);
  bar.classList.toggle('under', box.scrollTop > 0);
}
