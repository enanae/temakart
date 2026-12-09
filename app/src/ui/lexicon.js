// Design round 63 (story B6): the word-form dictionary for the project's
// words. The whole file (0.6 MB, public/lexicon) is fetched from the app's
// own website, once, so the website cannot tell which words a project
// uses; only the project's own words are kept from it. Until it is ready,
// word tools count words as written and say so.
import { parseLexicon, wanted, LEXICON_FILE } from '../core/lemmas.js';
import { wordRule, COUNT_AS } from '../core/wordList.js';

let fileText = null; // the decompressed file, while a project's words are read from it
let loading = null;
let failed = false;
const tables = new WeakMap(); // corpus -> parsed lexicon of its words
const waiting = new WeakMap(); // corpus -> callbacks to call when ready

const WORD = /\p{L}[\p{L}\p{N}-]*/gu;
const vocabularyOf = (corpus) => {
  const words = new Set();
  for (const unit of corpus.units) for (const w of unit.text.match(WORD) ?? []) words.add(w.toLocaleLowerCase('nb'));
  return words;
};

async function readFile() {
  const response = await fetch(LEXICON_FILE);
  if (!response.ok) throw new Error(`The dictionary did not load (${response.status}).`);
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text();
}

// The parsed dictionary for a corpus, or null while it loads (ready() is
// called once it is there) or when the project counts words as written.
export function lexiconFor(project, corpus, ready = () => {}) {
  if (project.countWordsAs !== COUNT_AS.LEMMAS || !corpus || failed) return null;
  if (tables.has(corpus)) return tables.get(corpus);
  if (!waiting.has(corpus)) {
    waiting.set(corpus, new Set());
    loading ??= readFile().then((text) => { fileText = text; });
    loading.then(() => {
      if (!fileText) return;
      tables.set(corpus, parseLexicon(fileText, wanted(vocabularyOf(corpus))));
      for (const call of waiting.get(corpus)) call();
      waiting.delete(corpus);
    }).catch(() => { failed = true; for (const call of waiting.get(corpus) ?? []) call(); waiting.delete(corpus); });
  }
  waiting.get(corpus)?.add(ready);
  return null;
}

// The same, as a promise: for work that waits for it (topic models).
export function lexiconWhenReady(project, corpus) {
  return new Promise((resolve) => {
    const now = lexiconFor(project, corpus, () => resolve(lexiconFor(project, corpus)));
    if (now || project.countWordsAs !== COUNT_AS.LEMMAS || failed) resolve(now);
  });
}

// "loading", "failed" or "ready", for the counting rules line.
export function lexiconState(project, corpus) {
  if (project.countWordsAs !== COUNT_AS.LEMMAS) return 'off';
  if (failed) return 'failed';
  return tables.has(corpus) ? 'ready' : 'loading';
}

// The word rule of a workspace: every word tool calls this. ws.asWritten is
// a look at the tables as written, not saved.
export function wordHeadOf(ws) {
  const lexicon = lexiconFor(ws.project, ws.corpus, () => ws.render());
  return wordRule(ws.project, lexicon, { asWritten: Boolean(ws.asWritten) });
}
