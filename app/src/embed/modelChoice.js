// Which embedding model this browser uses. People choose (Ane, 2026-12-04:
// "make that a user decision"): the full model reads about 100 languages;
// the light one knows only word pieces written in Latin letters, so it
// gives the same results for such text with much less memory and download.
// The build makes both (scripts/build.mjs, scripts/trimVocabulary.mjs).
//
// Epic H7 adds the Norwegian model NB-SBERT (our own browser copy, PR 71),
// recommended by the model bench (H10, PR 70) for computers with 8 GB of
// memory or more. The choice moved to the Computer tools screen.
//
// The choice is kept in this browser (it holds no interview data).

export const MODELS = Object.freeze([
  {
    id: 'full',
    manifest: 'model/manifest.json',
    maxPieces: 128, // tokenizer_config.json model_max_length: longer texts are cut
    name: 'Full model',
    technical: 'paraphrase-multilingual-MiniLM-L12-v2 (sentence-transformers), 8-bit',
    speed: 'Reads fastest.',
    reads: 'Reads about 100 languages, in any alphabet.',
    memory: 'While it starts, this tab uses about 1 GB of memory (measured in Chrome).',
  },
  {
    id: 'latin',
    manifest: 'model/manifest-latin.json',
    maxPieces: 128,
    name: 'Light model',
    technical: 'paraphrase-multilingual-MiniLM-L12-v2, with only the word pieces in Latin letters, 8-bit',
    speed: 'Reads as fast as the full model.',
    reads: 'Reads languages written in Latin letters (Norwegian, Sámi, English and other European languages) exactly as the full model does. Text in other alphabets, such as Cyrillic, Greek or Chinese, is read badly.',
    memory: 'While it starts, this tab uses about 0.7 GB of memory (measured in Chrome).',
  },
  {
    id: 'nb',
    manifest: 'model/manifest-nb.json',
    maxPieces: 512,
    name: 'Norwegian model',
    technical: 'nb-sbert-v2-base (National Library of Norway, NbAiLab), 8-bit, Apache-2.0',
    reads: 'Made for Norwegian, bokmål and nynorsk. In our tests on made-up Norwegian interviews it found similar paragraphs more often than the full model (model bench, 4 Dec 2026).',
    memory: 'While it starts, this tab uses about 1 GB of memory (measured in Chrome).',
    speed: 'Reads 3 to 4 times slower than the full model: the 200 made-up interviews took about 4 minutes instead of 1 on a computer with 2 cores.',
    needsGb: 8,
  },
]);

const KEY = 'temakart-model'; // not "temakart:", which names saved work
export const DEFAULT_MODEL = 'full';

export const modelById = (id) => MODELS.find((m) => m.id === id) ?? MODELS.find((m) => m.id === DEFAULT_MODEL);

let thisVisit = null; // the choice, also when the browser blocks storage

export function chosenModel() {
  if (thisVisit) return modelById(thisVisit);
  try {
    return modelById(localStorage.getItem(KEY));
  } catch {
    return modelById(DEFAULT_MODEL);
  }
}

export function chooseModel(id) {
  thisVisit = modelById(id).id;
  try { localStorage.setItem(KEY, thisVisit); } catch { /* storage blocked: the choice lasts this visit */ }
}

export function forgetModelChoice() {
  thisVisit = null;
  try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
}
