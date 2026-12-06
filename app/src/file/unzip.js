// Reads a zip file in this browser (Word .docx and REFI-QDA .qdpx files
// are zip files). Stored and deflated entries are read; deflate uses the
// browser's own DecompressionStream, so no library is needed.
const EOCD = 0x06054b50;
const CENTRAL = 0x02014b50;
const LOCAL = 0x04034b50;

function endOfDirectory(view) {
  for (let at = view.byteLength - 22; at >= Math.max(0, view.byteLength - 65557); at--) {
    if (view.getUint32(at, true) === EOCD) return at;
  }
  throw new Error('it is not a zip file, or it is damaged');
}

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

// Returns a Map of entry name -> async () => Uint8Array.
export function readZip(arrayBuffer) {
  const view = new DataView(arrayBuffer);
  const end = endOfDirectory(view);
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const names = new TextDecoder();
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(at, true) !== CENTRAL) throw new Error('its list of contents is damaged');
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const extraLength = view.getUint16(at + 30, true);
    const commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = names.decode(new Uint8Array(arrayBuffer, at + 46, nameLength));
    entries.set(name, async () => {
      if (view.getUint32(local, true) !== LOCAL) throw new Error(`the part ${name} is damaged`);
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const bytes = new Uint8Array(arrayBuffer, start, size);
      if (method === 0) return bytes.slice();
      if (method === 8) return inflate(bytes);
      throw new Error(`the part ${name} is packed in a way this app cannot read`);
    });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}
