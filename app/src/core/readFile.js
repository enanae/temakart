// Turns confirmed answers into a Corpus in two steps. First the answers are
// split into paragraphs, which is instant, so people can start reading.
// Then the model reads the paragraphs (or a remembered reading is used) and
// each paragraph's nearest neighbours are found.
// Reports progress through plain callbacks, so any screen can show it.
import { buildParagraphUnits } from './units.js';
import { findAllNeighbours } from './neighbours.js';
import { Corpus } from './corpus.js';
import { paragraphKeys, recallParagraphs, rememberParagraphs, forgetParagraphs } from './rememberedReadings.js';
import { recallNeighbours, rememberNeighbours } from './keptResults.js';

const NEIGHBOURS_KEPT = 12; // more than shown, so "only other questions" still has some
const NEIGHBOURS_VERSION = 1; // change when the way closest paragraphs are found changes

const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

// The closest paragraphs depend on every paragraph's reading and on who
// wrote it (a person's own paragraphs are left out), so they are found
// again by a fingerprint of the paragraph keys and the people, in order.
export async function neighboursKey(paragraphKeys, owners) {
  const parts = [`neighbours v${NEIGHBOURS_VERSION}`, NEIGHBOURS_KEPT, ...paragraphKeys, ...owners].join('\u0000');
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(parts)));
}

// questionPrefix: see Corpus.
export function prepareCorpus({ answers, questionTexts, questionPrefix }) {
  return new Corpus({ units: buildParagraphUnits(answers), questionTexts, questionPrefix });
}

// model: anything with modelId(), load(onBytes, onStarting) and
// read(texts, onProgress), such as the ModelClient.
// indexes: which units to read. Progress reports units by their index in
// the corpus. Returns null when the file was left while the model loaded.
async function readWithModel(model, texts, indexes, progress, stillWanted) {
  await model.load(
    (received, total) => progress.model(received, total),
    () => progress.modelStarting(),
  );
  if (!stillWanted()) return null;
  progress.modelReady();
  return model.read(indexes.map((i) => texts[i]), (done, total, batch, share) => {
    progress.embedded(done, total, batch.map((k) => indexes[k]), share);
  });
}

// remembering: true when "Remember on this computer" is ticked, false when
// the person unticked it (this file's remembered paragraphs are then
// forgotten), null when the box had not settled yet (remembered paragraphs
// are used and kept up to date, but nothing new starts being remembered).
// owner: the saved work the reading belongs to (see rememberedReadings).
// stillWanted(): false once the person has left this file.
// onKeep(): called once it is settled that this file is remembered, so the
// caller can keep a copy of the file too (also when the box had not settled).
// Returns true when the corpus has its meaning, false when it was left.
export async function findMeaning(corpus, { model, remembering, owner, stillWanted = () => true, onKeep = () => {} }, progress) {
  const texts = corpus.units.map((u) => u.text);
  const keys = await paragraphKeys(await model.modelId(), texts);
  if (remembering === false) await forgetParagraphs(keys, owner);
  const vectors = remembering === false ? texts.map(() => null) : await recallParagraphs(keys);
  const missing = texts.map((_, i) => i).filter((i) => !vectors[i]);
  const keep = remembering === true || (remembering === null && missing.length < texts.length);
  if (keep) onKeep();

  if (!missing.length) progress.recalled();
  else {
    const read = await readWithModel(model, texts, missing, progress, stillWanted);
    if (!read) return false;
    missing.forEach((i, k) => { vectors[i] = read[k]; });
  }
  if (keep) await rememberParagraphs(keys, vectors, owner);

  const owners = corpus.units.map((u) => u.personId);
  const key = keep ? await neighboursKey(keys, owners) : null;
  let neighbours = key ? await recallNeighbours(key) : null;
  if (!neighbours || neighbours.length !== texts.length) {
    neighbours = await findAllNeighbours(vectors, owners, NEIGHBOURS_KEPT, (done, total) => progress.neighbours(done, total));
    if (key) await rememberNeighbours(key, neighbours, owner);
  }
  corpus.addMeaning(vectors, neighbours);
  corpus.modelId = await model.modelId(); // the whole map (epic G) is kept per model
  corpus.keptBy = keep ? owner : null; // and remembered only with the readings
  return true;
}

// Is this file's reading remembered on this computer (at least most of it)?
export async function isRemembered(model, answers) {
  const texts = buildParagraphUnits(answers).map((u) => u.text);
  const found = await recallParagraphs(await paragraphKeys(await model.modelId(), texts));
  return found.filter(Boolean).length > texts.length / 2;
}
