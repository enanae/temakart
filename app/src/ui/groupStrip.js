// Design round 14: one strip per cell of a group table, one mark per
// student in the group, the same width for every student in the table. A
// group of 7 is visibly short beside a group of 52, so a share in a small
// group never looks as weighty as the same share in a large one. Filled:
// has it. Open: read, does not have it. Hatched: not read yet. The words
// in the cell ("3 of 7") carry the same facts for a screen reader.

// The widest strip, in pixels; a student's mark is 2 to 6 pixels wide.
const WIDEST = 96;
export const studentWidth = (largestGroup) => Math.max(2, Math.min(6, WIDEST / Math.max(1, largestGroup)));

// count: students with it; read: students read in the group; size: all.
export function stripHtml({ count, read, size }, unit, colour) {
  const part = (kind, n) => (n > 0 ? `<span class="${kind}" style="width:${(n * unit).toFixed(1)}px"></span>` : '');
  return `<span class="strip${unit >= 4 ? ' marks' : ''}" aria-hidden="true" style="--u:${unit.toFixed(2)}px;--has:var(${colour})">${part('has', count)}${part('no', read - count)}${part('unread', size - read)}</span>`;
}

export const STRIP_KEY = 'Each mark is a student: filled has it, open is read without it, hatched is not read yet. A short strip is a small group.';
