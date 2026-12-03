// Turns confirmed answers into a Corpus: split into paragraphs, let the
// model read them, then find each paragraph's nearest neighbours.
// Reports progress through plain callbacks, so any screen can show it.
import { buildParagraphUnits } from './units.js';
import { findAllNeighbours } from './neighbours.js';
import { Corpus } from './corpus.js';

const NEIGHBOURS_KEPT = 12; // more than shown, so "only other questions" still has some

// model: anything with load(onBytes, onStarting) and read(texts, onProgress),
// such as the ModelClient.
export async function readFile({ answers, questionTexts, questionPrefix, model }, progress) {
  const units = buildParagraphUnits(answers);
  progress.units(units);

  await model.load(
    (received, total) => progress.model(received, total),
    () => progress.modelStarting(),
  );
  progress.modelReady();

  const vectors = await model.read(units.map((u) => u.text), (done, total, batch) => progress.embedded(done, total, batch));

  const owners = units.map((u) => u.personId);
  const neighbours = await findAllNeighbours(vectors, owners, NEIGHBOURS_KEPT, (done, total) => progress.neighbours(done, total));

  return new Corpus({ units, vectors, neighbours, questionTexts, questionPrefix });
}
