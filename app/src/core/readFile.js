// Turns confirmed answers into a Corpus in two steps. First the answers are
// split into paragraphs, which is instant, so people can start reading.
// Then the model reads the paragraphs (or a remembered reading is used) and
// each paragraph's nearest neighbours are found.
// Reports progress through plain callbacks, so any screen can show it.
import { buildParagraphUnits } from './units.js';
import { findAllNeighbours } from './neighbours.js';
import { Corpus } from './corpus.js';
import { readingKey, recall, remember, forget } from './rememberedReadings.js';

const NEIGHBOURS_KEPT = 12; // more than shown, so "only other questions" still has some

// questionPrefix: see Corpus.
export function prepareCorpus({ answers, questionTexts, questionPrefix }) {
  return new Corpus({ units: buildParagraphUnits(answers), questionTexts, questionPrefix });
}

// model: anything with modelId(), load(onBytes, onStarting) and
// read(texts, onProgress), such as the ModelClient.
// Returns null when the file was left while the model was loading.
async function readWithModel(model, texts, progress, stillWanted) {
  await model.load(
    (received, total) => progress.model(received, total),
    () => progress.modelStarting(),
  );
  if (!stillWanted()) return null;
  progress.modelReady();
  return model.read(texts, (done, total, batch, share) => progress.embedded(done, total, batch, share));
}

// remembering: the person ticked "Remember on this computer". Unticked,
// any earlier remembered reading of this file is forgotten.
// owner: the saved work the reading belongs to (see rememberedReadings).
// stillWanted(): false once the person has left this file.
// Returns true when the corpus has its meaning, false when it was left.
export async function findMeaning(corpus, { model, remembering, owner, stillWanted = () => true }, progress) {
  const texts = corpus.units.map((u) => u.text);
  const key = await readingKey(await model.modelId(), texts);
  let vectors = null;
  if (remembering) vectors = await recall(key);
  else await forget(key);

  if (vectors) progress.recalled();
  else {
    vectors = await readWithModel(model, texts, progress, stillWanted);
    if (!vectors) return false;
    if (remembering) await remember(key, vectors, owner);
  }

  const owners = corpus.units.map((u) => u.personId);
  const neighbours = await findAllNeighbours(vectors, owners, NEIGHBOURS_KEPT, (done, total) => progress.neighbours(done, total));
  corpus.addMeaning(vectors, neighbours);
  return true;
}

// Is a reading of these answers remembered on this computer?
export async function isRemembered(model, answers) {
  const texts = buildParagraphUnits(answers).map((u) => u.text);
  return (await recall(await readingKey(await model.modelId(), texts))) !== null;
}
