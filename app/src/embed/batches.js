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

// Backlog 1.9 (round 17: the wait said 2 min, then under a minute, then
// 4 min): how much work a batch is for the model, to measure how far the
// reading has got. Characters were a poor measure: the model cuts each text
// at its longest input (128 word pieces for MiniLM), so the long texts read
// last cost far less than their length, and each batch costs some time of
// its own. Measured on 350 batches of made-up paragraphs (Node, 1 core):
// time = 3.2 ms + 0.15 ms per word piece the batch is padded to, about
// 3.5 characters per word piece in Norwegian, so the batch's own time is
// worth about 16 word pieces.
const BATCH_OWN = 16;
const CHARACTERS_PER_PIECE = 3.5;
export function batchWork(texts, maxPieces = 128) {
  const longest = texts.reduce((most, t) => Math.max(most, t.length), 0);
  return BATCH_OWN + texts.length * Math.min(2 + longest / CHARACTERS_PER_PIECE, maxPieces);
}
