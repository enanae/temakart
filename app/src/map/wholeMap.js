// What a screen asks the map worker for (epic G1): the reading screen maps
// paragraphs, the coding screen maps whole answers. Both maps come from the
// same embeddings and the same settings.
import { settingsLine } from '../core/wholeLayout.js';
import { answersFromUnits, answerVectors } from '../core/answers.js';

const CLOSEST = 5;

// The reading screen: one dot per paragraph. The model's closest
// paragraphs are known already.
export function paragraphMapRequest(corpus) {
  return {
    kind: 'paragraphs',
    modelId: corpus.modelId,
    texts: corpus.units.map((u) => u.text),
    vectors: corpus.vectors,
    owners: corpus.units.map((u) => u.personId),
    nearest: corpus.neighbours.map((list) => list.slice(0, CLOSEST).map(([j]) => j)),
    similar: corpus.scale.similar,
    keptBy: corpus.keptBy ?? null,
  };
}

// The coding screen: one dot per whole answer (answers: as in
// core/answers.js, vectors: one per answer). The worker finds the closest.
export function answerMapRequest(corpus, answers, vectors) {
  return {
    kind: 'answers',
    modelId: corpus.modelId,
    texts: answers.map((a) => a.text),
    vectors,
    owners: answers.map((a) => a.personId),
    nearest: null,
    similar: corpus.scale.similar,
    keptBy: corpus.keptBy ?? null,
  };
}

const MAP = { about: 'map' };

// The audit trail line for a map, written the first time that map is
// shown in a project (and again only if its settings change).
export function mapTrailLine({ kind, modelId, texts }, kept) {
  const unit = kind === 'paragraphs' ? 'paragraph' : 'answer';
  const share = kept === null ? '' : `; it keeps ${Math.round(kept * 100)}% of each ${unit}’s ${CLOSEST} closest ${unit}s from other students among its ${CLOSEST} closest dots`;
  return `Map of all ${texts.length.toLocaleString('en-GB')} ${unit}s laid out with ${settingsLine(texts.length)}, from the embeddings of ${modelId}${share}`;
}

export function recordMap(history, request, kept) {
  const text = mapTrailLine(request, kept);
  if (history.about(MAP.about).some((e) => e.text === text)) return false;
  history.add(text, MAP);
  return true;
}

// After the model has read the file: both maps are made in the background,
// whole answers first (fewer, so sooner), so they are ready when a person
// opens them. Failures wait until a map is opened, which tries again.
export function startMaps(maps, corpus) {
  const answers = answersFromUnits(corpus.units);
  maps.layoutFor(answerMapRequest(corpus, answers, answerVectors(answers, corpus.vectors))).catch(() => {});
  maps.layoutFor(paragraphMapRequest(corpus)).catch(() => {});
}
