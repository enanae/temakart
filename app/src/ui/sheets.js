// Design round 29, part 3 (round 11, problem 6: four ways to open "more"):
// on a laptop, Help, Memos, Method and Audit trail all open in one side
// sheet at the right edge. One sheet is open at a time: opening one closes
// the other. Under 1440 px the sheet lies over the work; from 1440 px the
// page moves left so the sheet sits beside the work (styles.css:
// body.sheetOpen). Under 861 px the panels stay in the page.
// The design round said 1280 px; at 1366 px the work was left 520 px
// wide beside the sheet (answers wrapped every few words), so 1440 px.

export const SIDE = '(min-width: 861px)';
export const BESIDE = '(min-width: 1440px)';

const matches = (query) => globalThis.matchMedia?.(query).matches ?? false;
export const sheetsAtSide = () => matches(SIDE);
export const sheetBeside = () => matches(BESIDE);

let open = null; // { close, sheet }: the sheet open now and how to close it

const forget = () => {
  open = null;
  globalThis.document?.body.classList.remove('sheetOpen');
};
// A screen drawn again takes its sheet with it.
const tidy = () => { if (open?.sheet && !open.sheet.isConnected) forget(); };

// close(): closes the sheet being opened, for when another one opens.
// sheet: its element.
export function sheetOpened(close, sheet = null) {
  tidy();
  if (open && open.close !== close) open.close();
  open = { close, sheet };
  globalThis.document?.body.classList.add('sheetOpen');
}

export function sheetClosed(close) {
  tidy();
  if (open?.close === close) forget();
}
