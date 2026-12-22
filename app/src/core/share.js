// A part of a whole in per cent, for a sentence. A small share says "under
// 1%": rounding 1 of 1,195 up to 1% overstated it (teachers, plan 4 week 3).
export function shareWords(part, whole) {
  const share = (100 * part) / whole;
  return share > 0 && share < 1 ? 'under 1%' : `${Math.round(share)}%`;
}
