// Where the cursor is after a move to another answer: always where the next
// work starts, however the move was made. Until 28 Dec 2026 a press on Next
// answer led to the code field but J left the cursor on the button, so a code
// typed next went nowhere and its first letter could press a key ("kunnskap"
// went Back). Of 19 simulated users 8 chose this rule and none the old one.
import { readingSplit } from '../changeBar.js';
import { condenses } from '../meaningUnitsView.js';
import { unitButtonOf } from '../../selectionBar.js';
import { $ } from '../../dom.js';

// The data-focus of the place, or null where a cursor in a field would open
// the keyboard of a touch screen. byKey: the move was made on a keyboard.
export function landingPlace(ws, { byKey = false } = {}) {
  if (!byKey && !matchMedia('(pointer: fine)').matches) return null;
  if (readingSplit(ws)) return 'splitCode-0'; // the new codes are pressed, not typed
  return condenses(ws) ? 'condensed-whole' : 'codeField'; // design round 64: the method's order
}

export const marksRelevantFirst = (ws) => Boolean(unitButtonOf(ws.project)?.relevant);

// Choosing a part is a move too: the next work is writing about it. Until 28
// Dec 2026 a press on a sentence left the cursor in the text, so a code typed
// next was lost and its letters pressed keys. Words typed already come first.
// Where the text is marked relevant before it is coded, that is the next work,
// and its key (M) works on the answer.
export function cursorToWork(body, ws) {
  if (!matchMedia('(pointer: fine)').matches) return;
  const code = $('#codeField', body);
  const condensed = $('#condensed-whole', body);
  if (ws.chosen && marksRelevantFirst(ws) && !code.value) { $('.quote', body).focus({ preventScroll: true }); return; }
  const toCondense = condensed && !code.value && !condensed.value;
  (toCondense ? condensed : code)?.focus({ preventScroll: true });
}
