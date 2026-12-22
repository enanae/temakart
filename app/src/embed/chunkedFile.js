// Downloads a file that the build split into parts (our host limits the
// size of one file). Every part comes from the same place as the app itself.
//
// Memory matters here: the model is 118 MB, and phones close a tab that
// holds too many copies of it. So the parts are kept as they arrive, and
// are handed on as a stream that lets go of each piece once it is read.

// A host now and then answers one part of twenty with "busy" (503, seen on
// the live site 22 Dec 2026), and one refusal used to cost the person the
// similar answers until a reload. So a refused part is asked for again.
const RETRY_AFTER = [500, 2000]; // ms before the second and the third try
const BUSY = (status) => status === 429 || status >= 500;
const pause = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

async function askFor(part, getPart, waits) {
  const response = await getPart(part);
  if (response.ok) return response;
  const [wait, ...later] = waits;
  if (wait === undefined || !BUSY(response.status)) throw new Error(`Could not load ${part} (${response.status})`);
  await pause(wait);
  return askFor(part, getPart, later);
}

// manifest entry: { parts: ['model/file4-0.wasm', ...], bytes: 123 }
// getPart(url) resolves with a Response (a download, or a kept copy).
// Returns the file's bytes as a list of pieces, in order.
export async function fetchPieces(entry, onBytes = () => {}, getPart = (url) => fetch(url), retryAfter = RETRY_AFTER) {
  const pieces = [];
  let received = 0;
  for (const part of entry.parts) {
    const response = await askFor(part, getPart, retryAfter);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      pieces.push(value);
      received += value.length;
      onBytes(value.length);
    }
  }
  if (received !== entry.bytes) throw new Error(`Expected ${entry.bytes} bytes, got ${received}`);
  return pieces;
}

// A stream over the pieces that drops each piece as soon as it is read,
// so the whole file never exists twice.
export function streamOnce(pieces) {
  return new ReadableStream({
    pull(controller) {
      if (pieces.length) controller.enqueue(pieces.shift());
      else controller.close();
    },
  });
}

// Joins pieces into one buffer, letting go of each piece as it is copied.
export function joinOnce(pieces, bytes) {
  const whole = new Uint8Array(bytes);
  let offset = 0;
  while (pieces.length) {
    const piece = pieces.shift();
    whole.set(piece, offset);
    offset += piece.length;
  }
  return whole.buffer;
}
