// Epic B2: answer text as it shows in the project, with each replaced word
// as a placeholder tag. The tag has a grey edge, never highlighter fill,
// and a screen reader hears "placeholder, person 1, hides a name". When
// the person switches on "Show words to check while reading", words not
// yet decided get a dotted line.
import { esc } from './dom.js';
import { HIDES, findWords, keyOf, projectTexts, wordsToCheckIn } from '../core/deidentify.js';
import { paragraphId } from '../core/units.js';

const tagHtml = (piece) => `<span class="placeholder"><span class="srOnly">placeholder, </span>${esc(piece.label)}<span class="srOnly">, hides ${esc(HIDES[piece.kind])}</span></span>`;

// Pieces from core/quotes.js as HTML, placeholders as tags.
export const piecesHtml = (pieces) => pieces.map((piece) => (piece.label === undefined ? esc(piece.text) : tagHtml(piece))).join('');

function plainHtml(deid, text, decorate) {
  if (!deid.showToCheck || !deid.toCheck?.size) return decorate(text);
  return wordsToCheckIn(text, deid.toCheck).map((piece) => (piece.check
    ? `<span class="toCheck">${decorate(piece.text)}<span class="srOnly"> (a word to check in De-identify)</span></span>`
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
// The words that may identify a student, from the rules over every text
// of the project (epic B3 checks an export against them).
export function wordRows(ws) {
  const { deid, quotes, report } = ws.project;
  // Notes on quotes and the edited draft are checked too (epic B3).
  const own = [...deid.own, ...quotes.quotes.map((q) => q.note), report.draft ?? ''].join('\n');
  let kept = found.get(ws);
  if (!kept || kept.own !== own) {
    kept = { own, rows: findWords(projectTexts(ws.project, ws.corpus.units), deid.own) };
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
  const kept = { rows: wordRows(ws) };
  const left = kept.rows.filter((r) => !deid.isChecked(r.key)).map((r) => r.key);
  deid.toCheck = deid.showToCheck ? new Set(left) : null;
  ws.wordsLeft = left.length;
}

// Plan 4, week 3 (design walk Q3, option B; 7 of 19): a word in a quote
// that De-identify found and nobody has checked is marked where it is,
// with the way to De-identify after the quote (ecological interface
// design: the state on the thing itself). Words not found are not marked.
export function uncheckedKeys(ws) {
  try { return new Set(wordRows(ws).filter((r) => !ws.project.deid.isChecked(r.key)).map((r) => r.key)); } catch { return new Set(); }
}
export function markedPiecesHtml(pieces, keys) {
  let marked = 0;
  const html = pieces.map((piece) => {
    if (piece.label !== undefined) return piecesHtml([piece]);
    if (!keys.size) return esc(piece.text);
    return wordsToCheckIn(piece.text, keys).map((part) => {
      if (!part.check) return esc(part.text);
      marked += 1;
      return `<u class="notChecked">${esc(part.text)}</u>`;
    }).join('');
  }).join('');
  return { html, marked };
}

// The tag after a marked quote, a way to De-identify (empty when nothing
// is marked).
export function notCheckedTagHtml(ws, marked, key) {
  if (!marked) return '';
  const deid = ws.routeNav?.steps?.findIndex((st) => st.tool === 'deidentify') ?? -1;
  return ` <button class="tag notCheckedTag" data-step="${deid}" data-focus="notChecked-${key}"${deid < 0 ? ' disabled' : ''}>${marked === 1 ? 'Name not checked' : `${marked} names not checked`}</button>`;
}

// How many of the words found now are replaced: the count De-identify's list
// shows. A replaced word that is no longer anywhere is not counted.
export function wordsReplaced(ws) {
  try { return wordRows(ws).filter((r) => ws.project.deid.replaced[r.key]).length; } catch { return undefined; }
}
