// How texts are grouped for the embedding model: shortest first, a few at a
// time, so the texts of one batch are of similar length (less padding).
// The batches are the same however many workers read them, so the vectors
// are the same too.

export const BATCH_SIZE = 4; // measured: 4 reads ~20% faster than 16 (less padding), 1 is slower

// Returns lists of indexes into texts, one list per batch, in reading order.
export function batchesOf(texts) {
  const order = texts.map((_, i) => i).sort((a, b) => texts[a].length - texts[b].length);
  const batches = [];
  for (let start = 0; start < order.length; start += BATCH_SIZE) batches.push(order.slice(start, start + BATCH_SIZE));
  return batches;
}
