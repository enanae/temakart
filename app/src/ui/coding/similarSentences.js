// The answers under a code, ordered by their sentences (design round of 28
// Dec 2026, "Code several similar answers at once"). A long answer holds two
// or three ideas, and compared as a whole it is found by all of them at once.
// Measured on the made-up interviews with their answer key, the first ten
// after one ticked answer: 51 % share its idea when whole answers are
// compared, 89 % when the sentence the person pointed at is compared with
// every sentence. The interviews come from a bank of sentences, so real ones
// will do worse. Short survey answers gain nothing, and most are one sentence.
import { sentenceRanges } from '../../core/closestSentence.js';
import { closestAnswers, searchVector, sharedPart, similarSentenceFirst } from '../../core/closeToCode.js';

const sentencesIn = (text) => sentenceRanges(text).map(({ start, end }) => text.slice(start, end));
const isLong = (text) => sentenceRanges(text).length > 1;

// Whether the answers hold sentences to press.
export const haveSentences = (ws, ids) => ids.some((id) => isLong(ws.answers[ws.indexById.get(id)].text));

const embeddings = (ws) => (ws.sentenceEmbeddings ??= new Map()); // by sentence, for as long as the file is open

const missing = (ws, indexes) => {
  const long = indexes.map((i) => ws.answers[i].text).filter(isLong);
  return [...new Set(long.flatMap(sentencesIn))].filter((sentence) => !embeddings(ws).has(sentence));
};

export const sentencesReady = (ws, code) => !missing(ws, ws.indexesWith(code)).length;

// Embeds every sentence under a code, once. onProgress(share): how far it is.
export const embedSentences = (ws, code, onProgress) => embedSentencesOf(ws, ws.indexesWith(code), onProgress);

async function embedSentencesOf(ws, indexes, onProgress = () => {}) {
  const left = missing(ws, indexes);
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

// The answers without a code, most similar sentence first. Only the answers
// most like the code as wholes are compared sentence by sentence, and only
// with its most typical answers, so that a slow laptop waits seconds. Measured
// on the made-up interviews (29 Dec 2026, 189 ideas left out): 88 stood among
// the first 40 answers of each code, and 87 when every sentence of every
// answer was compared.
const MOST_COMPARED = 40;
const MOST_TYPICAL = 20;

export const comparingWords = (share) => `Comparing sentences… ${Math.floor(share * 100)}%`;

// definition: its embedding, or null. mayFind(i): whether answer i is listed
// at all. Returns { order: indexes, near: index -> the sentence to underline }.
export const answersWithoutCode = (ws, code, options) => answersLike(ws, ws.indexesWith(code), options);

// coded: the indexes of the answers the others are compared with. For what a
// category lacks, definition is the question asked. Measured with eight ways of
// asking for five hidden answers (30 Dec 2026): 2.3 of the 5 stood among the first
// 20, against 2 with the category alone and 0.5 with the question alone. With 100
// answers compared by their sentences it was 2.6, for more than twice the wait.
export async function answersLike(ws, coded, { definition = null, mayFind, onProgress }) {
  const whole = searchVector(definition, coded.map((i) => ws.vectorOf(i)));
  const closest = (only) => closestAnswers(ws.vectors, whole, new Set(ws.answers.map((_, i) => i).filter((i) => !only(i)))).map(({ index }) => index);
  const isCoded = new Set(coded);
  const typical = closest((i) => isCoded.has(i)).slice(0, MOST_TYPICAL);
  const compared = closest((i) => !isCoded.has(i) && mayFind(i)).slice(0, MOST_COMPARED);
  await embedSentencesOf(ws, [...typical, ...compared], onProgress);
  const partsOf = (i) => partsOfAnswer(ws, i);
  const search = typical.length ? searchVector(definition, [sharedPart(typical, partsOf, whole)]) : whole;
  const { order, nearest } = similarSentenceFirst(compared, partsOf, search, new Set());
  const long = order.filter((i) => isLong(ws.answers[i].text));
  return { order, near: new Map(long.map((i) => [i, sentenceRanges(ws.answers[i].text)[nearest.get(i).sentence]])) };
}
