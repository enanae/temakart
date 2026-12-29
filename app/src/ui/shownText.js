// Epic B2: answer text as it shows in the project, with each replaced word
// as a placeholder tag. The tag has a grey edge, never highlighter fill,
// and a screen reader hears "placeholder, person 1, hides a name". A word
// nobody has decided on is underlined wherever the answers are read, and
// shows as a placeholder in the report and in saved files (plan 5, week 3).
import { esc } from './dom.js';
import { plural } from './plural.js';
import { HIDES, capitalOnly, findWords, keyOf, projectTexts, wordsToCheckIn } from '../core/deidentify.js';
import { columnsLeft, columnsOf } from './besideAnswers.js';
import { paragraphId } from '../core/units.js';
import { coveredSheets, namesSheet } from '../core/partnerFile.js';

const tagHtml = (piece) => `<span class="placeholder"><span class="srOnly">placeholder, </span>${esc(piece.label)}<span class="srOnly">, hides ${esc(HIDES[piece.kind])}</span></span>`;

// Pieces from core/quotes.js as HTML, placeholders as tags.
export const piecesHtml = (pieces) => pieces.map((piece) => (piece.label === undefined ? esc(piece.text) : tagHtml(piece))).join('');

function plainHtml(deid, text, decorate) {
  if (!deid.toCheck?.size) return decorate(text);
  return wordsToCheckIn(text, deid.toCheck).map((piece) => (piece.check
    ? `<u class="notChecked" title="Not checked in De-identify yet. Press to decide.">${decorate(piece.text)}<span class="srOnly"> (not checked in De-identify)</span></u>`
    : decorate(piece.text))).join('');
}

function paragraphHtml(project, text, personId, textId, decorate) {
  const { deid } = project;
  return deid.segments(text, personId, textId).map((piece) => (piece.label ? tagHtml(piece) : plainHtml(deid, piece.text, decorate))).join('');
}

// item: a paragraph ({ id, text, personId }) or a whole answer, which also
// has unitIndexes and is its paragraphs joined by blank lines. Decisions
// use by use are kept per paragraph, so an answer is shown paragraph by
// paragraph. decorate: how plain pieces become HTML; esc by default. The
// text is wrapped so words selected in it can be hidden or quoted
// (selectionBar.js); data-unit says which paragraph or answer it is.
export function shownHtml(project, item, decorate = esc) {
  const unit = item.id ? ` data-unit="${esc(item.id)}"` : '';
  if (!item.unitIndexes) return `<span class="deidText"${unit}>${paragraphHtml(project, item.text, item.personId, item.id ?? null, decorate)}</span>`;
  const paragraphs = item.text.split('\n\n');
  const html = paragraphs.map((text, i) => paragraphHtml(project, text, item.personId, paragraphId(item.id, i, paragraphs.length), decorate)).join(decorate('\n\n'));
  return `<span class="deidText"${unit}>${html}</span>`;
}

// Works out which words are still to check, before the workspace draws:
// for the marks while reading, and for the line that points to De-identify
// while words are left. The rules run over every answer, so their result
// is kept until the person's own words change.
const found = new WeakMap();
// The names of the method's own steps ("De-identify", "Familiarisation") are
// no names of people, also when a memo writes them with a capital letter
// (plan 5, week 3: they were covered in the report's memos). Only a word
// found by its capital letter alone, and never in an answer, is one: "Per"
// in "Counts per code" hid the name Per from the rules (plan 5, week 4).
const stepWords = (ws) => new Set((ws.routeNav?.steps ?? []).flatMap((step) => step.label.split(/[^\p{L}\p{N}-]+/u)).map(keyOf));

const isStepWord = (row, ofSteps) => ofSteps.has(row.key) && !row.students && row.reasons.every((reason) => reason === 'capital');

// The words the rules find now, for De-identify's own list. A screen and its
// step count ask for them in the same moment, so the last result is given
// again while every text and every word of the person's own is the same.
const lastFound = new WeakMap();
const sameTexts = (a, b) => a.length === b.length && a.every((t, i) => t.text === b[i].text && t.personId === b[i].personId);

export function foundWords(ws) {
  const texts = projectTexts(ws.project, ws.corpus.units);
  const own = ws.project.deid.own.join('\n');
  const last = lastFound.get(ws);
  const rows = last?.own === own && sameTexts(last.texts, texts) ? last.rows : findWords(texts, ws.project.deid.own);
  lastFound.set(ws, { texts, own, rows });
  const ofSteps = stepWords(ws);
  return rows.filter((row) => !isStepWord(row, ofSteps));
}

// The words that may identify a student, from the rules over every text
// of the project (epic B3 checks an export against them).
export function wordRows(ws) {
  const { deid, quotes, report } = ws.project;
  // Notes on quotes and the edited draft are checked too (epic B3).
  const own = [...deid.own, ...quotes.quotes.map((q) => q.note), report.draft ?? ''].join('\n');
  let kept = found.get(ws);
  if (!kept || kept.own !== own) {
    kept = { own, rows: foundWords(ws) };
    found.set(ws, kept);
  }
  return kept.rows;
}

// Epic C4: whether a word may identify a student, so the audit trail
// names it only when it cannot: a word the rules find that is not marked
// "not identifying", or a word of the person's own list.
export function mayIdentify(ws, word) {
  const key = keyOf(word);
  const { deid } = ws.project;
  if (deid.isReplaced(key) || deid.own.some((own) => keyOf(own) === key)) return true;
  return wordRows(ws).some((row) => row.key === key && !deid.notIdentifying[row.key]);
}

export function refreshWordsToCheck(ws) {
  const { deid } = ws.project;
  const left = wordRows(ws).filter((r) => r.uses && !deid.isChecked(r.key));
  deid.toCheck = new Map(left.map((r) => [r.key, capitalOnly(r)]));
  ws.wordsLeft = left.length;
  ws.columnsLeft = columnsLeft(ws).length;
}

// What De-identify still asks about: "18 words to check, 2 columns".
export function leftToCheck({ wordsLeft = 0, columnsLeft: columns = 0 }) {
  if (!wordsLeft) return columns ? `${plural(columns, 'column')} to check` : '';
  return `${plural(wordsLeft, 'word')} to check${columns ? `, ${plural(columns, 'column')}` : ''}`;
}

// The same in the narrow list of steps, where every word counts: with both
// left it is "18 words, 2 columns", under the step they are to be checked in.
export function leftToCheckShort({ wordsLeft = 0, columnsLeft: columns = 0 }) {
  if (wordsLeft && columns) return `${plural(wordsLeft, 'word')}, ${plural(columns, 'column')}`;
  return leftToCheck({ wordsLeft, columnsLeft: columns });
}

// Text that is not one answer on its own (a line of a list, a passage), as
// HTML with the words nobody has checked underlined.
export const markedTextHtml = (project, text) => plainHtml(project.deid, text, esc);

// Plan 5, week 3 (design walk with 18 simulated users and five experts):
// on your own computer you read what was said; what goes into a text or a
// file holds a placeholder until the word is checked. Draws or makes one of
// those with every unchecked word covered, then puts the project's own
// decisions back. make must finish at once: nothing waits inside it.
export function withUncheckedCovered(ws, make) {
  const { project } = ws;
  const own = project.deid;
  if (!wordRows(ws).some((r) => !own.isChecked(r.key)) && !columnsLeft(ws).length) return make();
  project.deid = own.withUncheckedCovered(wordRows(ws), projectTexts(project, ws.corpus.units), columnsOf(ws));
  try { return make(); } finally { project.deid = own; }
}

// The sheets of a file for a second coder, as they may leave this computer.
// make: builds them as written; secret: from the data file's fingerprints.
export async function sheetsForPartner(ws, make, secret) {
  const { sheets, names } = withUncheckedCovered(ws, () => coveredSheets(ws.project, make()));
  const extra = await namesSheet(ws.project, names, secret);
  return extra ? [...sheets, extra] : sheets;
}

// The words in a quote that are covered because nobody has checked them.
export const coveredIn = (pieces) => new Set(pieces.filter((p) => p.unchecked).map((p) => p.key)).size;

// The way from a quote with covered words to De-identify (empty when every
// word is checked).
export function checkWordsHtml(ws, covered, key) {
  if (!covered) return '';
  const deid = ws.routeNav?.steps?.findIndex((st) => st.tool === 'deidentify') ?? -1;
  return ` <button class="tag notCheckedTag" data-step="${deid}" data-focus="notChecked-${key}"${deid < 0 ? ' disabled' : ''}>Check ${covered === 1 ? 'this word' : `${covered} words`} in De-identify</button>`;
}

// Whether a word is replaced in at least one place (use by use, none may be).
const replacedSomewhere = (entry) => Boolean(entry && (!entry.byUse || Object.values(entry.byUse).includes('replace')));

// How many of the words found now are replaced: the count De-identify's list
// shows. A replaced word that is no longer anywhere is not counted.
export function wordsReplaced(ws) {
  try { return wordRows(ws).filter((r) => r.uses && replacedSomewhere(ws.project.deid.replaced[r.key])).length; } catch { return undefined; }
}

// What the person wrote, as the saved file will hold it: a replaced name in a
// theme's name stood readable in the report and not in the file (28 Dec 2026). The
// fields it is written in keep the word.
export const ownHtml = (ws, text) => esc(ws.project.deid.shown(text, null));
