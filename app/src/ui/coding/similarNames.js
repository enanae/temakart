// The codes a person has that are most like the one they are typing, shown in
// the list under the code field (29 Dec 2026). They come after the person's
// own words and never before them, so that the answer is judged first
// (anchoring: Tversky and Kahneman 1974), and none is said to be the same:
// Enter still applies exactly what is typed. For an answer, what is typed also
// stands over them as a choice of its own, and where a similar code is chosen
// instead, the words are kept beside the answer (core/firstWords.js).
import { codesLikeTyped } from '../../core/similarCodes.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { sameName } from '../../core/names.js';
import { codeMeaning } from './readCode/codeBeside.js';

const MOST_SIMILAR = 3;
// One word may be the start of a search; two or more were written to say something.
const saysSomething = (words) => words.trim().split(/\s+/).length > 1;

// Every name is embedded once, for as long as the file is open.
export async function embeddedNames(ws, names, onProgress = () => {}) {
  const known = (ws.codeNameEmbeddings ??= new Map());
  for (const [done, name] of names.entries()) {
    if (known.has(name)) continue;
    onProgress(done / names.length);
    known.set(name, await ws.readOne(name));
  }
  return known;
}

// While the similar answers are still being found, and in a reliability
// sample (coded from the codebook alone), no similar codes are looked for.
const canCompare = (ws) => Boolean(ws.readOne) && ws.hasMeaning && !ws.sampleBlind;

// names: the codes to choose from; index: the answer typed for, or null.
async function similarNames(ws, typed, names, index) {
  if (!canCompare(ws)) return [];
  const known = await embeddedNames(ws, names);
  const words = await ws.readOne(typed);
  const vectorsWith = (name) => ws.indexesWith(name).filter((i) => i !== index).map((i) => ws.vectorOf(i)).filter(Boolean);
  const codes = names.map((name) => ({ name, words: known.get(name), answers: vectorsWith(name) }));
  return codesLikeTyped(codes, { typed: words, answer: index === null ? null : ws.vectorOf(index) ?? null }).slice(0, MOST_SIMILAR);
}

// The list of codes under a field where a code is typed. index: the answer it
// is for, if it is for one; except: a code that is no choice here.
export function attachCodes(field, ws, { index = null, except = null, pressApplies = false } = {}) {
  const hasAlready = (name) => index !== null && ws.project.codes.hasCode(ws.answers[index].id, name);
  const names = () => ws.project.codeNames().filter((name) => except === null || !sameName(name, except));
  const keepWords = (words, code) => {
    if (index !== null && saysSomething(words)) ws.wordsBefore = { answerId: ws.answers[index].id, code, words };
  };
  // What is typed after a code was chosen is new. (Before the list, which chooses last.)
  field?.addEventListener('input', () => { ws.wordsBefore = null; });
  attachCodeSuggest(field, names, {
    label: ws.project.words('Codes you have'),
    describe: (code) => codeMeaning(ws, code),
    pressApplies,
    similarTo: (typed) => similarNames(ws, typed, names().filter((name) => !hasAlready(name)), index),
    similarLabel: ws.project.words('Similar codes you have'),
    ownLabel: index === null ? '' : ws.project.words('New code, in your own words'),
    onSimilar: keepWords,
  });
}
