// Where the cursor is after a move to another answer: always where the next
// work starts, however the move was made. Until 28 Dec 2026 a press on Next
// answer led to the code field but J left the cursor on the button, so a code
// typed next went nowhere and its first letter could press a key ("kunnskap"
// went Back). Of 19 simulated users 8 chose this rule and none the old one.
import { readingSplit } from '../changeBar.js';
import { condenses } from '../meaningUnitsView.js';
import { waitsForPart } from './unitFirst.js';

// The data-focus of the place, or null where a cursor in a field would open
// the keyboard of a touch screen. byKey: the move was made on a keyboard.
export function landingPlace(ws, { byKey = false } = {}) {
  if (!byKey && !matchMedia('(pointer: fine)').matches) return null;
  if (waitsForPart(ws)) return 'quote'; // ↓ chooses its first sentence
  if (readingSplit(ws)) return 'splitCode-0'; // the new codes are pressed, not typed
  return condenses(ws) ? 'condensed-whole' : 'codeField'; // design round 64: the method's order
}
