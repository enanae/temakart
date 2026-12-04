import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isKeptPiece, keptIds, trimTokenizer, readFields, writeFields, trimWordTable } from '../scripts/trimVocabulary.mjs';

test('pieces in Latin letters, accents, punctuation and emoji are kept', () => {
  for (const piece of ['▁og', 'ø', 'å', '▁čuoggá', 'ŋ', '“', '–', '😊', '▁Zürich', '5']) assert.ok(isKeptPiece(piece), piece);
});

test('pieces in other alphabets are dropped', () => {
  for (const piece of ['▁по', 'λέ', '中文', 'ש', '▁ক']) assert.ok(!isKeptPiece(piece), piece);
});

test('special tokens are kept whatever they are written with', () => {
  const vocab = [['<s>', 0], ['▁по', -1], ['▁og', -2], ['▁中', 0]];
  assert.deepEqual(keptIds(vocab, [0, 3]), [0, 2, 3]);
});

test('the tokenizer is renumbered in the order kept, special tokens too', () => {
  const tokenizer = {
    added_tokens: [{ id: 0, content: '<s>' }, { id: 3, content: '<mask>' }],
    model: { type: 'Unigram', unk_id: 0, vocab: [['<s>', 0], ['▁по', -1], ['▁og', -2], ['<mask>', 0]] },
    post_processor: { special_tokens: { '<s>': { id: '<s>', ids: [0], tokens: ['<s>'] } } },
    padding: null,
  };
  const trimmed = trimTokenizer(tokenizer, [0, 2, 3]);
  assert.deepEqual(trimmed.model.vocab, [['<s>', 0], ['▁og', -2], ['<mask>', 0]]);
  assert.deepEqual(trimmed.added_tokens.map((t) => t.id), [0, 2]);
  assert.deepEqual(trimmed.post_processor.special_tokens['<s>'].ids, [0]);
  assert.equal(tokenizer.model.vocab.length, 4, 'the original is not changed');
});

test('a message written back without changes is the same bytes', () => {
  const bytes = Uint8Array.from([0x08, 0x96, 0x01, 0x12, 0x03, 0x61, 0x62, 0x63, 0x1d, 1, 2, 3, 4]);
  assert.deepEqual(writeFields(readFields(bytes)), bytes);
});

// A tiny ONNX-shaped model: graph (7) > initializer (5) with dims (1),
// name (8) and raw data (9). Three rows of two bytes.
function tinyModel() {
  const enc = (s) => [...new TextEncoder().encode(s)];
  const name = enc('embeddings.word_embeddings.weight_quantized');
  const tensor = [0x08, 3, 0x08, 2, 0x10, 2, 0x42, name.length, ...name, 0x4a, 6, 10, 11, 20, 21, 30, 31];
  const graph = [0x2a, tensor.length, ...tensor];
  return Uint8Array.from([0x08, 7, 0x3a, graph.length, ...graph]);
}

test('only the kept rows of the word table stay, in order', () => {
  const trimmed = trimWordTable(tinyModel(), [0, 2]);
  const graph = readFields(trimmed).find((f) => f.number === 7).value;
  const tensor = readFields(readFields(graph).find((f) => f.number === 5).value);
  assert.deepEqual([...tensor.find((f) => f.number === 9).value], [10, 11, 30, 31]);
  assert.deepEqual(tensor.filter((f) => f.number === 1).map((f) => [...f.value]), [[0x08, 2], [0x08, 2]]);
  assert.equal(readFields(trimmed)[0].value[1], 7, 'other fields are kept');
});

test('a model without the word table is refused', () => {
  assert.throws(() => trimWordTable(Uint8Array.from([0x08, 7]), [0]), /No table/);
});
