// Turns confirmed answers into a Corpus in two steps. First the answers are
// split into paragraphs, which is instant, so people can start reading.
// Then the model reads the paragraphs (or a remembered reading is used) and
// each paragraph's nearest neighbours are found.
// Reports progress through plain callbacks, so any screen can show it.
import { buildParagraphUnits } from './units.js';
import { findAllNeighbours } from './neighbours.js';
import { Corpus } from './corpus.js';
import { KeepChoice } from './keepChoice.js';
import { paragraphKeys, recallParagraphs, rememberParagraphs, forgetParagraphs } from './rememberedReadings.js';
import { recallNeighbours, rememberNeighbours } from './keptResults.js';
import { FirstUnits } from './firstUnits.js';
import { scaleOf } from './closeness.js';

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
// kept: the share of the work already kept in this browser (design round
// 40): the progress goes on from there instead of starting at 0 again.
// onBatch(indexes, vectors): each batch as soon as it is read.
// first: the paragraphs to read before the rest (firstUnits.js).
async function readWithModel(model, texts, indexes, progress, stillWanted, { kept, onBatch, first, firstShare }) {
  const goOn = (share) => kept + (1 - kept) * share;
  const holdAtKept = () => progress.embedded(texts.length - indexes.length, texts.length, [], kept, firstShare());
  const placeOf = new Map(indexes.map((i, k) => [i, k]));
  const firstPlaces = () => (first.units ? new Set([...first.units].map((i) => placeOf.get(i)).filter((k) => k !== undefined)) : null);
  first.onChange = () => model.readFirst?.(firstPlaces());
  await model.load(
    (received, total) => (kept ? holdAtKept() : progress.model(received, total)),
    () => (kept ? holdAtKept() : progress.modelStarting()),
  );
  if (!stillWanted()) return null;
  progress.modelReady();
  return model.read(indexes.map((i) => texts[i]), (done, total, batch, share, vectors) => {
    const units = batch.map((k) => indexes[k]);
    if (vectors) onBatch(units, vectors);
    progress.embedded(done, total, units, goOn(share), firstShare());
  }, { first: firstPlaces() });
}

const lengthOf = (texts, indexes) => [...indexes].reduce((sum, i) => sum + texts[i].length, 0);

// remembering: true when "Remember on this computer" is ticked, false when
// the person unticked it (this file's remembered paragraphs are then
// forgotten), null when the box had not settled yet (remembered paragraphs
// are used and kept up to date, but nothing new starts being remembered).
// owner: the saved work the reading belongs to (see rememberedReadings).
// stillWanted(): false once the person has left this file.
// onKeep(): called once it is settled that this file is remembered, so the
// caller can keep a copy of the file too (also when the box had not settled).
// first: the paragraphs to read before the rest (firstUnits.js).
// mayKeep: a promise; nothing is written to this browser before it resolves
// (the reading starts while the method is chosen, before there is saved work
// to own what is kept).
// onForget(): called when the person takes back a choice made while waiting.
// choice: the choice to remember, made after the file was opened (KeepChoice).
// Returns true when the corpus has its meaning, false when it was left.
// readings: where readings are kept (this browser's store); tests pass their own.
const BROWSER_READINGS = { recall: recallParagraphs, remember: rememberParagraphs, forget: forgetParagraphs };

export async function findMeaning(corpus, { model, remembering, owner, stillWanted = () => true, onKeep = () => {}, readings = BROWSER_READINGS, first = new FirstUnits(), mayKeep = Promise.resolve(), onForget = () => {}, choice = new KeepChoice() }, progress) {
  const texts = corpus.units.map((u) => u.text);
  const modelId = await model.modelId();
  corpus.scale = scaleOf(modelId);
  const keys = await paragraphKeys(modelId, texts);
  if (remembering === false) await readings.forget(keys, owner);
  const vectors = remembering === false ? texts.map(() => null) : await readings.recall(keys);
  const missing = texts.map((_, i) => i).filter((i) => !vectors[i]);
  let keep = remembering === true || (remembering === null && missing.length < texts.length);
  if (keep) mayKeep.then(onKeep);
  progress.keeping(keep);

  vectors.forEach((vector, i) => { corpus.found[i] = vector; });

  // What is written to this browser, one after the other, so that a choice
  // taken back is never overtaken by a batch still being written.
  let keeping = mayKeep;
  const rememberUnits = (units) => {
    const read = units.map((i) => corpus.found[i]);
    keeping = keeping.then(() => readings.remember(units.map((i) => keys[i]), read, owner));
  };
  choice.follow((on) => {
    keep = on;
    progress.keeping(on);
    corpus.keptBy = on ? owner : null;
    if (on) { keeping = keeping.then(onKeep); rememberUnits(texts.map((_, i) => i).filter((i) => corpus.found[i])); }
    else keeping = keeping.then(() => Promise.all([readings.forget(keys, owner), onForget()]));
  });

  if (!missing.length) progress.recalled();
  else {
    // Design round 40: when the file is remembered, each batch is kept as
    // soon as it is read, so a reload goes on from where it stopped
    // (round 13: 44% fell to 20% after a reload, "did I lose something?").
    const onBatch = (units, read) => {
      units.forEach((i, k) => { corpus.found[i] = read[k]; });
      if (keep) rememberUnits(units);
    };
    const kept = 1 - lengthOf(texts, missing) / (lengthOf(texts, texts.keys()) || 1);
    const read = await readWithModel(model, texts, missing, progress, stillWanted, { kept, onBatch, first, firstShare: () => first.share(texts, (i) => Boolean(corpus.found[i])) });
    await keeping;
    if (!read) return false;
    missing.forEach((i, k) => { vectors[i] = read[k]; });
  }
  if (keep) rememberUnits(texts.map((_, i) => i));
  await keeping;

  const owners = corpus.units.map((u) => u.personId);
  const key = keep ? await neighboursKey(keys, owners) : null;
  let neighbours = key ? await recallNeighbours(key) : null;
  if (!neighbours || neighbours.length !== texts.length) {
    neighbours = await findAllNeighbours(vectors, owners, NEIGHBOURS_KEPT, (done, total) => progress.neighbours(done, total));
    if (key) await rememberNeighbours(key, neighbours, owner);
  }
  corpus.addMeaning(vectors, neighbours);
  corpus.modelId = modelId; // the whole map (epic G) is kept per model
  corpus.keptBy = keep ? owner : null; // and remembered only with the readings
  return true;
}

// Is this file's reading remembered on this computer (at least most of it),
// by any of the embedding models? modelIds: as in their lists of files.
export async function isRemembered(modelIds, answers) {
  const texts = buildParagraphUnits(answers).map((u) => u.text);
  for (const modelId of modelIds) {
    const found = await recallParagraphs(await paragraphKeys(modelId, texts));
    if (found.filter(Boolean).length > texts.length / 2) return true;
  }
  return false;
}
