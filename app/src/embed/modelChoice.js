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
// Until the person has chosen, the file decides (27 Dec 2026, modelFor): short
// Norwegian answers are read with the Norwegian model, everything else with
// the full one.
//
// The choice is kept in this browser (it holds no interview data).
import { isNorwegian } from '../core/norwegian.js';
import { hasCoresToSpare } from './threads.js';

export const MODELS = Object.freeze([
  {
    id: 'full',
    modelId: 'paraphrase-multilingual-MiniLM-L12-v2', // as in its manifest
    manifest: 'model/manifest.json',
    maxPieces: 128, // tokenizer_config.json model_max_length: longer texts are cut
    name: 'Full model',
    technical: 'paraphrase-multilingual-MiniLM-L12-v2 (sentence-transformers), 8-bit',
    speed: 'Fastest.',
    reads: 'Works with about 100 languages, in any alphabet.',
    memory: 'While it starts, this tab uses about 1 GB of memory (measured in Chrome).',
  },
  {
    id: 'latin',
    modelId: 'paraphrase-multilingual-MiniLM-L12-v2-latin',
    manifest: 'model/manifest-latin.json',
    maxPieces: 128,
    name: 'Light model',
    technical: 'paraphrase-multilingual-MiniLM-L12-v2, with only the word pieces in Latin letters, 8-bit',
    speed: 'As fast as the full model.',
    reads: 'Works with languages written in Latin letters (Norwegian, Sámi, English and other European languages) exactly as the full model does. Text in other alphabets, such as Cyrillic, Greek or Chinese, gets poor embeddings.',
    memory: 'While it starts, this tab uses about 0.7 GB of memory (measured in Chrome).',
  },
  {
    id: 'nb',
    modelId: 'nb-sbert-v2-base',
    manifest: 'model/manifest-nb.json',
    maxPieces: 512,
    name: 'Norwegian model',
    technical: 'nb-sbert-v2-base (National Library of Norway, NbAiLab), 8-bit, Apache-2.0',
    reads: 'Made for Norwegian, bokmål and nynorsk. In our tests on made-up Norwegian interviews it found similar paragraphs more often than the full model (model bench, 4 Dec 2026). Used for short files in Norwegian until you choose a model yourself, except on a slow computer.',
    memory: 'While it starts, this tab uses about 1 GB of memory (measured in Chrome).',
    speed: '3 to 4 times slower than the full model: the 200 made-up interviews took about 4 minutes instead of 1 on a computer with 2 cores.',
    needsGb: 8,
  },
]);

const KEY = 'temakart-model'; // not "temakart:", which names saved work
export const DEFAULT_MODEL = 'full';

export const modelById = (id) => MODELS.find((m) => m.id === id) ?? MODELS.find((m) => m.id === DEFAULT_MODEL);

let thisVisit = null; // the choice, also when the browser blocks storage

// The id of the model the person chose, or null when they never did.
function choice() {
  try {
    return thisVisit ?? localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export const chosenModel = () => modelById(choice());

// The Norwegian model reads 3 to 4 times slower, so it takes over only where
// the whole file is still soon read. The made-up survey (626 answers, 67,000
// characters) took it 21 s and the full model 7 s on 4 cores; the made-up
// interviews have 188,000 characters. A slowed laptop with 2 cores waited 88 s
// for the survey instead of 29 s, so a weak one keeps the full model.
const SOON_READ = 100_000;

const reportedMemory = () => globalThis.navigator?.deviceMemory ?? null; // only Chromium browsers say

// The model for a file's paragraphs, in this order: the one the person chose;
// the one the project was read with before (readWith, a modelId), so that
// clusters and similar answers stay as they were; the one that suits the
// answers. On the made-up survey 48 % of the similar answers shared an idea
// with the open answer with the Norwegian model, 34 % with the full one.
export function modelFor(texts, { readWith = null, memory = reportedMemory(), isFast = hasCoresToSpare() } = {}) {
  if (choice()) return chosenModel();
  const before = MODELS.find((m) => m.modelId === readWith);
  if (before) return before;
  const norwegian = modelById('nb');
  const fits = isFast && (memory === null || memory >= norwegian.needsGb);
  const length = texts.reduce((sum, text) => sum + text.length, 0);
  return fits && length <= SOON_READ && isNorwegian(texts) ? norwegian : modelById(DEFAULT_MODEL);
}

export function chooseModel(id) {
  thisVisit = modelById(id).id;
  try { localStorage.setItem(KEY, thisVisit); } catch { /* storage blocked: the choice lasts this visit */ }
}

export function forgetModelChoice() {
  thisVisit = null;
  try { localStorage.removeItem(KEY); } catch { /* nothing kept */ }
}
