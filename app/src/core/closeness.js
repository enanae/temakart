// Plain words for a similarity score, so nobody has to read decimals.
export const VERY_SIMILAR = 0.85;
export const SIMILAR = 0.7;

export function closenessLabel(similarity) {
  if (similarity >= VERY_SIMILAR) return 'Very similar';
  if (similarity >= SIMILAR) return 'Similar';
  return 'Loosely similar';
}
