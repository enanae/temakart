// Plain words for a similarity score, so nobody has to read decimals.
export function closenessLabel(similarity) {
  if (similarity >= 0.85) return 'Very similar';
  if (similarity >= 0.7) return 'Similar';
  return 'Loosely similar';
}
