// Downloads a file that the build split into parts (our host limits the
// size of one file). Every part comes from the same place as the app itself.
//
// Memory matters here: the model is 118 MB, and phones close a tab that
// holds too many copies of it. So the parts are kept as they arrive, and
// are handed on as a stream that lets go of each piece once it is read.

// manifest entry: { parts: ['model/file4-0.wasm', ...], bytes: 123 }
// getPart(url) resolves with a Response (a download, or a kept copy).
// Returns the file's bytes as a list of pieces, in order.
export async function fetchPieces(entry, onBytes = () => {}, getPart = (url) => fetch(url)) {
  const pieces = [];
  let received = 0;
  for (const part of entry.parts) {
    const response = await getPart(part);
    if (!response.ok) throw new Error(`Could not load ${part} (${response.status})`);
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
