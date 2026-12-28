// The answers under a code, ordered by their sentences (design round of 28
// Dec 2026, "Code several similar answers at once"). A long answer holds two
// or three ideas, and compared as a whole it is found by all of them at once.
// Measured on the made-up interviews with their answer key, the first ten
// after one ticked answer: 51 % share its idea when whole answers are
// compared, 89 % when the sentence the person pointed at is compared with
// every sentence. The interviews come from a bank of sentences, so real ones
// will do worse. Short survey answers gain nothing, and most are one sentence.
import { sentenceRanges } from '../../core/closestSentence.js';
import { searchVector, similarSentenceFirst } from '../../core/closeToCode.js';

const sentencesIn = (text) => sentenceRanges(text).map(({ start, end }) => text.slice(start, end));
const isLong = (text) => sentenceRanges(text).length > 1;

// Whether the answers hold sentences to press.
export const haveSentences = (ws, ids) => ids.some((id) => isLong(ws.answers[ws.indexById.get(id)].text));

const embeddings = (ws) => (ws.sentenceEmbeddings ??= new Map()); // by sentence, for as long as the file is open

const missing = (ws, code) => {
  const long = ws.indexesWith(code).map((i) => ws.answers[i].text).filter(isLong);
  return [...new Set(long.flatMap(sentencesIn))].filter((sentence) => !embeddings(ws).has(sentence));
};

export const sentencesReady = (ws, code) => !missing(ws, code).length;

// Embeds every sentence under a code, once. onProgress(share): how far it is.
export async function embedSentences(ws, code, onProgress = () => {}) {
  const left = missing(ws, code);
  for (const [done, sentence] of left.entries()) {
    onProgress(done / left.length);
    embeddings(ws).set(sentence, await ws.readOne(sentence));
  }
}

// The embeddings answer i is compared by: its sentences', or its own.
function partsOfAnswer(ws, i) {
  const { text } = ws.answers[i];
  return isLong(text) ? sentencesIn(text).map((sentence) => embeddings(ws).get(sentence)) : [ws.vectorOf(i)];
}

// What the ticked answers are ticked for: the sentences pressed in them, or
// the whole answer where none is.
function pointedAt(ws, ids, pressed) {
  return ids.flatMap((id) => {
    const i = ws.indexById.get(id);
    const sentences = pressed.get(id);
    return sentences?.size ? [...sentences].map((s) => partsOfAnswer(ws, i)[s]) : [ws.vectorOf(i)];
  });
}

// ids: the ticked answers; pressed: id -> the numbers of its pressed
// sentences. Returns { order: ids, near: id -> the sentence to underline },
// where no sentence is similar enough there is none to underline.
export function orderBySentence(ws, code, ids, pressed) {
  const search = searchVector(null, pointedAt(ws, ids, pressed));
  const ticked = new Set(ids.map((id) => ws.indexById.get(id)));
  const { order, nearest } = similarSentenceFirst(ws.indexesWith(code), (i) => partsOfAnswer(ws, i), search, ticked);
  const near = new Map();
  for (const [i, { sentence, similarity }] of nearest) {
    const { id, text } = ws.answers[i];
    if (similarity >= ws.corpus.scale.mentioned) near.set(id, sentenceRanges(text)[sentence]);
  }
  return { order: order.map((i) => ws.answers[i].id), near };
}
