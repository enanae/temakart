// Downloads a file that the build split into parts (our host limits the
// size of one file) and joins the parts in memory. Every part comes from
// the same place as the app itself.

// manifest entry: { parts: ['model/part-0.bin', ...], bytes: 123 }
export async function fetchChunked(entry, onBytes = () => {}) {
  const whole = new Uint8Array(entry.bytes);
  let offset = 0;
  for (const part of entry.parts) {
    const response = await fetch(part);
    if (!response.ok) throw new Error(`Could not load ${part} (${response.status})`);
    const reader = response.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      whole.set(value, offset);
      offset += value.length;
      onBytes(value.length);
    }
  }
  if (offset !== entry.bytes) throw new Error(`Expected ${entry.bytes} bytes, got ${offset}`);
  return whole.buffer;
}
