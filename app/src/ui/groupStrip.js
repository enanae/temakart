// Design round 14: one strip per cell of a group table, one mark per
// student in the group, the same width for every student in the table. A
// group of 7 is visibly short beside a group of 52, so a share in a small
// group never looks as weighty as the same share in a large one. Filled:
// has it. Open: read for
// coding, does not have it. Hatched: not opened for coding yet. The words
// in the cell ("3 of 7") carry the same facts for a screen reader.
import { plural } from './plural.js';
import { rulerHtml } from './ruler.js';

// The widest strip, in pixels; a student's mark is 2 to 6 pixels wide.
const WIDEST = 96;
export const studentWidth = (largestGroup) => Math.max(2, Math.min(6, WIDEST / Math.max(1, largestGroup)));

// count: students with it; read: students with an answer opened for coding in the group; size: all.
export function stripHtml({ count, read, size }, unit, colour) {
  const part = (kind, n) => (n > 0 ? `<span class="${kind}" style="width:${(n * unit).toFixed(1)}px"></span>` : '');
  return `<span class="strip${unit >= 4 ? ' marks' : ''}" aria-hidden="true" style="--u:${unit.toFixed(2)}px;--has:var(${colour})">${part('has', count)}${part('no', read - count)}${part('unread', size - read)}</span>`;
}

// The head of a group's column: "9 of 10 students" on a ruler, the students
// with an answer opened for coding, of all in the group; the table's own line says so. "9 read"
// beside "200 of 200 students read" was a second number for one word.
export function groupReadHtml(read, size, few = false) {
  return `<small class="readOf${few ? ' fewRead' : ''}">${read === size ? plural(size, 'student') : `${read} of ${plural(size, 'student')}`}${few ? ' *' : ''}<span class="srOnly"> in this group with an answer opened for coding</span>${rulerHtml(read, size || 1)}</small>`;
}

export const STRIP_KEY = 'Each mark is a student: filled has it, open has an answer opened for coding without it, hatched has none opened for coding yet.';

// Lane A, A6 (show, don't tell; guideline 0 and Bertin's legend): the key is
// drawn with the strip's own three marks, each with its short name, in place
// of a sentence. STRIP_KEY stays the words a screen reader hears.
export function stripKeyHtml(colour = '--hl1') {
  const mark = (kind) => `<span class="strip keyMark" aria-hidden="true" style="--has:var(${colour})"><span class="${kind}"></span></span>`;
  return `<p class="small stripKey"><span class="srOnly">${STRIP_KEY}</span><span aria-hidden="true">One mark per student:</span>${mark('has')}<span aria-hidden="true">has it</span>${mark('no')}<span aria-hidden="true">without it</span>${mark('unread')}<span aria-hidden="true">not opened for coding yet</span></p>`;
}

// A cell with no student read yet shows only its hatched strip; the words
// are for screen readers (the key says what hatched means).
export const UNREAD_CELL = '<span class="srOnly">not opened for coding yet</span>';
