// Round 19 walk: on a real-size project (91 codes, 15 groups) Codes by
// group and the report's Students per group ran to 8 window heights.
// Design round 24 (long lists): a look-up list shows its top 10, here the
// codes the most students have, and Show all opens the rest in place.
export const TOP_ROWS = 10;

// rows in their own order; sizeOf(row) the students with it; keep(row)
// a row that must stay in view (the one chosen). Most students first,
// ties in the rows' own order.
export function topRows(rows, sizeOf, all, keep = () => false) {
  const ranked = rows.map((row, at) => ({ row, at, size: sizeOf(row) }))
    .sort((a, b) => b.size - a.size || a.at - b.at);
  if (all || rows.length <= TOP_ROWS + 3) return { rows: ranked.map((x) => x.row), cut: false };
  const shown = [...ranked.slice(0, TOP_ROWS), ...ranked.slice(TOP_ROWS).filter((x) => keep(x.row))];
  return { rows: shown.map((x) => x.row), cut: true };
}

export const topRowsButton = (id, total, all, word = 'codes') =>
  `<button class="btn small show" id="${id}" data-focus="${id}" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${total} ${word}`}</button>`;
