// Makes the light embedding model: the full one, with only the word pieces
// written in Latin letters (2026-12-04, for 4 GB laptops; Ane made it a
// choice for each person). The model knows 250,000 word pieces in about
// 100 languages, and its table of them is 96 of its 118 MB. Text in Latin
// letters can only ever be split into pieces made of Latin letters, so for
// such text the light model gives exactly the same numbers. Text in other
// alphabets (Cyrillic, Greek, Chinese, ...) is then read badly.
//
// Used by the build: the files are trimmed as they are copied to dist/.

const TABLE = 'embeddings.word_embeddings.weight_quantized';

// Unicode ranges kept: Latin letters with their accents, punctuation,
// symbols and emoji. Anything else marks a piece as another alphabet's.
const KEPT_RANGES = [
  [0x0000, 0x024f], // Basic Latin, Latin-1, Latin Extended A and B (æ ø å, č đ ŋ š ŧ ž)
  [0x0300, 0x036f], // combining accents
  [0x1e00, 0x1eff], // Latin Extended Additional
  [0x2000, 0x2bff], // punctuation, currency, letterlike, arrows, maths, shapes
  [0x2c60, 0x2c7f], // Latin Extended C
  [0xa720, 0xa7ff], // Latin Extended D
  [0x1f000, 0x10ffff], // emoji and other pictographs
];
const WORD_START = '▁';

export function isKeptCharacter(character) {
  const code = character.codePointAt(0);
  return character === WORD_START || KEPT_RANGES.some(([from, to]) => code >= from && code <= to);
}

export const isKeptPiece = (piece) => [...piece].every(isKeptCharacter);

// The ids to keep, in order: every special token, and every piece in Latin letters.
export function keptIds(vocab, specialIds) {
  const special = new Set(specialIds);
  return vocab.flatMap(([piece], id) => (special.has(id) || isKeptPiece(piece) ? [id] : []));
}

// tokenizer: the parsed tokenizer.json (a Unigram model). Returns a new one
// whose pieces are numbered 0, 1, 2, ... in the order of kept.
export function trimTokenizer(tokenizer, kept) {
  const newId = new Map(kept.map((oldId, id) => [oldId, id]));
  const renumber = (id) => {
    if (!newId.has(id)) throw new Error(`Special token ${id} was not kept`);
    return newId.get(id);
  };
  const trimmed = structuredClone(tokenizer);
  trimmed.model.vocab = kept.map((id) => tokenizer.model.vocab[id]);
  trimmed.model.unk_id = renumber(tokenizer.model.unk_id);
  for (const token of trimmed.added_tokens) token.id = renumber(token.id);
  for (const special of Object.values(trimmed.post_processor?.special_tokens ?? {})) special.ids = special.ids.map(renumber);
  if (trimmed.padding) trimmed.padding.pad_id = renumber(trimmed.padding.pad_id);
  return trimmed;
}

// --- A small reader and writer for the protocol buffer format ONNX uses.
// Only what is needed to replace one table: fields are read as raw bytes
// and written back unchanged, except the ones we replace.

const WIRE = { VARINT: 0, FIXED64: 1, BYTES: 2, FIXED32: 5 };

function readVarint(bytes, at) {
  let value = 0n;
  let shift = 0n;
  for (;;) {
    const byte = bytes[at++];
    value |= BigInt(byte & 0x7f) << shift;
    if (byte < 0x80) return { value, at };
    shift += 7n;
  }
}

function varint(value) {
  const out = [];
  let rest = BigInt(value);
  do {
    const low = Number(rest & 0x7fn);
    rest >>= 7n;
    out.push(rest ? low | 0x80 : low);
  } while (rest);
  return Uint8Array.from(out);
}

// Splits a message into its fields: { number, wire, value }, where value is
// the payload bytes for BYTES fields and the whole encoded field otherwise.
export function readFields(bytes) {
  const fields = [];
  let at = 0;
  while (at < bytes.length) {
    const start = at;
    const key = readVarint(bytes, at);
    at = key.at;
    const number = Number(key.value >> 3n);
    const wire = Number(key.value & 7n);
    if (wire === WIRE.BYTES) {
      const length = readVarint(bytes, at);
      at = length.at + Number(length.value);
      fields.push({ number, wire, value: bytes.subarray(length.at, at) });
      continue;
    }
    if (wire === WIRE.VARINT) at = readVarint(bytes, at).at;
    else if (wire === WIRE.FIXED64) at += 8;
    else if (wire === WIRE.FIXED32) at += 4;
    else throw new Error(`Unknown wire type ${wire}`);
    fields.push({ number, wire, value: bytes.subarray(start, at), encoded: true });
  }
  return fields;
}

export function writeFields(fields) {
  const chunks = fields.flatMap((field) => (field.encoded
    ? [field.value]
    : [varint((field.number << 3) | field.wire), varint(field.value.length), field.value]));
  const out = new Uint8Array(chunks.reduce((sum, c) => sum + c.length, 0));
  let at = 0;
  for (const chunk of chunks) { out.set(chunk, at); at += chunk.length; }
  return out;
}

const bytesField = (number, value) => ({ number, wire: WIRE.BYTES, value });
const varintField = (number, value) => {
  const key = varint((number << 3) | WIRE.VARINT);
  const body = varint(value);
  const encoded = new Uint8Array(key.length + body.length);
  encoded.set(key);
  encoded.set(body, key.length);
  return { number, wire: WIRE.VARINT, value: encoded, encoded: true };
};

// ONNX field numbers: ModelProto.graph = 7, GraphProto.initializer = 5,
// TensorProto.dims = 1, TensorProto.name = 8, TensorProto.raw_data = 9.
const MODEL_GRAPH = 7;
const GRAPH_INITIALIZER = 5;
const TENSOR_DIMS = 1;
const TENSOR_NAME = 8;
const TENSOR_RAW_DATA = 9;

const text = (bytes) => new TextDecoder().decode(bytes);

function dimsOf(tensorFields) {
  return tensorFields.filter((f) => f.number === TENSOR_DIMS).flatMap((f) => {
    if (f.wire === WIRE.BYTES) { // packed
      const dims = [];
      for (let at = 0; at < f.value.length;) { const d = readVarint(f.value, at); dims.push(Number(d.value)); at = d.at; }
      return dims;
    }
    return [Number(readVarint(f.value, readVarint(f.value, 0).at).value)];
  });
}

// Keeps only the rows in kept (in that order) of one byte table.
function keepRows(tensorFields, kept) {
  const [rows, width] = dimsOf(tensorFields);
  const data = tensorFields.find((f) => f.number === TENSOR_RAW_DATA).value;
  if (data.length !== rows * width) throw new Error('The word table is not one byte per number');
  const trimmed = new Uint8Array(kept.length * width);
  kept.forEach((row, i) => trimmed.set(data.subarray(row * width, (row + 1) * width), i * width));
  const others = tensorFields.filter((f) => f.number !== TENSOR_DIMS && f.number !== TENSOR_RAW_DATA);
  return writeFields([varintField(TENSOR_DIMS, kept.length), varintField(TENSOR_DIMS, width), ...others, bytesField(TENSOR_RAW_DATA, trimmed)]);
}

// model: the .onnx file's bytes. Returns new bytes in which the word table
// has only the rows in kept.
export function trimWordTable(model, kept, tableName = TABLE) {
  let found = false;
  const replaceInGraph = (graph) => writeFields(readFields(graph).map((field) => {
    if (field.number !== GRAPH_INITIALIZER) return field;
    const tensor = readFields(field.value);
    const name = tensor.find((f) => f.number === TENSOR_NAME);
    if (!name || text(name.value) !== tableName) return field;
    found = true;
    return bytesField(GRAPH_INITIALIZER, keepRows(tensor, kept));
  }));
  const trimmed = writeFields(readFields(model).map((field) => (field.number === MODEL_GRAPH ? bytesField(MODEL_GRAPH, replaceInGraph(field.value)) : field)));
  if (!found) throw new Error(`No table named ${tableName} in the model`);
  return trimmed;
}

// The whole trim: { tokenizer, model } bytes in, the same out, plus counts.
export function trimToLatin({ tokenizer, model }) {
  const parsed = JSON.parse(new TextDecoder().decode(tokenizer));
  const kept = keptIds(parsed.model.vocab, parsed.added_tokens.map((t) => t.id));
  return {
    tokenizer: new TextEncoder().encode(JSON.stringify(trimTokenizer(parsed, kept))),
    model: trimWordTable(model, kept),
    kept: kept.length,
    of: parsed.model.vocab.length,
  };
}
