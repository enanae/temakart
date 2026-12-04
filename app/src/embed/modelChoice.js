// Which embedding model this browser uses. People choose (Ane, 2026-12-04:
// "make that a user decision"): the full model reads about 100 languages;
// the light one knows only word pieces written in Latin letters, so it
// gives the same results for such text with much less memory and download.
// The build makes both (scripts/build.mjs, scripts/trimVocabulary.mjs).
//
// The choice is kept in this browser (it holds no interview data). Later it
// belongs with the other computer tools in the Method panel.

export const MODELS = Object.freeze([
  {
    id: 'full',
    manifest: 'model/manifest.json',
    name: 'Full model',
    reads: 'Reads about 100 languages, in any alphabet.',
    memory: 'While it starts, this tab uses about 1 GB of memory (measured in Chrome).',
  },
  {
    id: 'latin',
    manifest: 'model/manifest-latin.json',
    name: 'Light model',
    reads: 'Reads languages written in Latin letters (Norwegian, Sámi, English and other European languages) exactly as the full model does. Text in other alphabets, such as Cyrillic, Greek or Chinese, is read badly.',
    memory: 'While it starts, this tab uses about 0.7 GB of memory (measured in Chrome).',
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
