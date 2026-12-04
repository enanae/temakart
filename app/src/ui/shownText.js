// Epic B2: answer text as it shows in the project, with each replaced word
// as a placeholder tag. The tag has a grey edge, never highlighter fill,
// and a screen reader hears "placeholder, person 1, hides a name". When
// the person switches on "Show words to check while reading", words not
// yet decided get a dotted line.
import { esc } from './dom.js';
import { HIDES, findWords, projectTexts, wordsToCheckIn } from '../core/deidentify.js';
import { paragraphId } from '../core/units.js';

const tagHtml = (piece) => `<span class="placeholder"><span class="srOnly">placeholder, </span>${esc(piece.label)}<span class="srOnly">, hides ${esc(HIDES[piece.kind])}</span></span>`;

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
// text is wrapped so words selected in it can be hidden (hideDetail.js).
export function shownHtml(project, item, decorate = esc) {
  if (!item.unitIndexes) return `<span class="deidText">${paragraphHtml(project, item.text, item.personId, item.id ?? null, decorate)}</span>`;
  const paragraphs = item.text.split('\n\n');
  const html = paragraphs.map((text, i) => paragraphHtml(project, text, item.personId, paragraphId(item.id, i, paragraphs.length), decorate)).join(decorate('\n\n'));
  return `<span class="deidText">${html}</span>`;
}

// Works out which words are still to check, before the workspace draws.
// The rules run over every answer, so their result is kept until the
// person's own words change.
const found = new WeakMap();
export function refreshWordsToCheck(ws) {
  const { deid } = ws.project;
  if (!deid.showToCheck) { deid.toCheck = null; return; }
  const own = deid.own.join('\n');
  let kept = found.get(ws);
  if (!kept || kept.own !== own) {
    kept = { own, rows: findWords(projectTexts(ws.project, ws.corpus.units), deid.own) };
    found.set(ws, kept);
  }
  deid.toCheck = new Set(kept.rows.filter((r) => !deid.isChecked(r.key)).map((r) => r.key));
}
