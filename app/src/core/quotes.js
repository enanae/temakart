// Epic D1: quotes the person chooses for the report while reading. A quote
// is a stretch of one answer, kept as where it starts and ends in the
// answer's text, never as a copy of the words. So a word replaced later in
// De-identify shows as its placeholder in the quote too. A quote can carry
// the person's own note on why it was chosen.
import { paragraphId, splitParagraphs } from './units.js';
import { stretchesOf } from './quotedParts.js';

const JOIN = '\n\n'; // an answer is its paragraphs joined by a blank line

export class QuoteBook {
  // quotes: [{ id, answerId, personId, from, to, note, at, themes }], oldest
  // first. from, to: character positions in the answer's text. themes: ids of
  // the categories or themes it was chosen for; left out for a quote chosen
  // while reading, which stands under every theme its answer's codes are in.
  // A short answer often has codes from several themes, so a quote chosen for
  // one stood under others nobody had chosen it for (28 Dec 2026). leftOut:
  // the stretches between from and to that are not quoted, shown as […].
  // chosenInText: chosen while writing, so it leaves the report with the text.
  constructor({ quotes = [], next = 1 } = {}) {
    this.quotes = quotes.map((q) => ({ ...q }));
    this.next = next;
  }

  static fromJSON(json) { return new QuoteBook(json ?? {}); }

  add({ answerId, personId, from, to, leftOut = [], note = '', theme = null, chosenInText = false }, at = Date.now()) {
    if (!(to > from)) throw new Error('Select the words to quote first.');
    const same = this.at({ answerId, from, to, leftOut });
    if (same) {
      if (!chosenInText) delete same.chosenInText;
      if (theme === null) delete same.themes;
      else if (same.themes && !same.themes.includes(theme)) same.themes = [...same.themes, theme];
      return same;
    }
    const quote = { id: `q${this.next++}`, answerId, personId, from, to, note: note.trim(), at, ...(leftOut.length && { leftOut }), ...(theme !== null && { themes: [theme] }), ...(chosenInText && { chosenInText }) };
    this.quotes.push(quote);
    return quote;
  }

  // The quote of exactly these words, or undefined.
  at({ answerId, from, to, leftOut = [] }) {
    const sameParts = (q) => JSON.stringify(q.leftOut ?? []) === JSON.stringify(leftOut);
    return this.quotes.find((q) => q.answerId === answerId && q.from === from && q.to === to && sameParts(q));
  }

  // The same quote, now of other words of its answer.
  change(id, { from, to, leftOut }) {
    const quote = this.byId(id);
    Object.assign(quote, { from, to, leftOut });
    if (!leftOut.length) delete quote.leftOut;
    return quote;
  }

  byId(id) { return this.quotes.find((q) => q.id === id) ?? null; }

  // The quote stands under these themes only.
  keepUnder(id, themes) { this.byId(id).themes = [...themes]; }

  setNote(id, note) {
    const quote = this.byId(id);
    if (!quote) return null;
    quote.note = note.trim();
    return quote;
  }

  remove(id) {
    const quote = this.byId(id);
    this.quotes = this.quotes.filter((q) => q.id !== id);
    return quote;
  }

  ofAnswer(answerId) { return this.quotes.filter((q) => q.answerId === answerId); }

  get size() { return this.quotes.length; }

  toJSON() { return { quotes: this.quotes, next: this.next }; }
}

// The answer a unit on screen belongs to, and where the unit starts in the
// answer's text. unitId: a paragraph's id (reading screen) or an answer's
// id (coding screen). units: the paragraph units in file order.
export function placeOfUnit(units, unitId) {
  const paragraph = units.find((u) => u.id === unitId);
  const answerId = paragraph ? paragraph.answerId : unitId;
  const paragraphs = units.filter((u) => u.answerId === answerId);
  if (!paragraphs.length) return null;
  const text = paragraphs.map((u) => u.text).join(JOIN);
  if (!paragraph || paragraphs.length === 1) return { answerId, personId: paragraphs[0].personId, text, start: 0 };
  let start = 0;
  for (const u of paragraphs) {
    if (u.id === unitId) break;
    start += u.text.length + JOIN.length;
  }
  return { answerId, personId: paragraph.personId, text, start };
}

// The answer's text as it shows in the project, as pieces with their place
// in the original text: { text, from, to } for plain words and
// { label, kind, key, from, to } for a placeholder. Each paragraph is
// split by itself, as decisions use by use are kept per paragraph.
export function piecesOfAnswer(deid, answerId, personId, text) {
  const paragraphs = splitParagraphs(text);
  const pieces = [];
  let at = 0;
  paragraphs.forEach((paragraph, i) => {
    if (i) { pieces.push({ text: JOIN, from: at, to: at + JOIN.length }); at += JOIN.length; }
    let offset = at;
    for (const piece of deid.segments(paragraph, personId, paragraphId(answerId, i, paragraphs.length))) {
      const length = piece.label === undefined ? piece.text.length : piece.end - piece.start;
      pieces.push({ ...piece, from: offset, to: offset + length });
      offset += length;
    }
    at += paragraph.length;
  });
  return pieces;
}

// From a place in the text as shown (a placeholder counts as its label) to
// the place in the original text. A place inside a placeholder moves to
// its start, or to its end when toEnd.
export function originalPlace(pieces, shownAt, toEnd = false) {
  let shown = 0;
  for (const piece of pieces) {
    const length = piece.label === undefined ? piece.text.length : piece.label.length;
    if (shownAt <= shown + length) {
      if (piece.label === undefined) return piece.from + (shownAt - shown);
      if (shownAt === shown) return piece.from;
      return toEnd ? piece.to : piece.from;
    }
    shown += length;
  }
  return pieces.at(-1)?.to ?? 0;
}

// What stands for words left out in the middle of a quote. APA 7 asks for a
// mark there, and for none where a quote starts or ends inside the answer.
const LEFT_OUT = ' […] ';

// The pieces of a quote, as it shows now, with what is left out marked.
export function quotePieces(pieces, quote) {
  return stretchesOf(quote).flatMap((stretch, i, all) => [
    ...(i ? [{ text: LEFT_OUT, from: all[i - 1].to, to: stretch.from, isLeftOut: true }] : []),
    ...stretchPieces(pieces, stretch),
  ]);
}

// A placeholder the stretch only touches is shown whole.
function stretchPieces(pieces, { from, to }) {
  const out = [];
  for (const piece of pieces) {
    if (piece.to <= from || piece.from >= to) continue;
    if (piece.label !== undefined) { out.push(piece); continue; }
    const a = Math.max(from, piece.from) - piece.from;
    const b = Math.min(to, piece.to) - piece.from;
    out.push({ ...piece, text: piece.text.slice(a, b), from: piece.from + a, to: piece.from + b });
  }
  return out;
}

export const piecesText = (pieces) => pieces.map((p) => p.label ?? p.text).join('');

// The quote's words as they show in the project, as plain text.
export function quoteText(deid, quote, answerText) {
  return piecesText(quotePieces(piecesOfAnswer(deid, quote.answerId, quote.personId, answerText), quote)).trim();
}

// A quote's place without the spaces around the selection.
export function trimmedRange(text, from, to) {
  while (from < to && /\s/.test(text[from])) from += 1;
  while (to > from && /\s/.test(text[to - 1])) to -= 1;
  return { from, to };
}

export const wordsIn = (text) => text.split(/\s+/).filter(Boolean).length;

// How many of the student's words a quote holds.
export const quotedWords = (pieces) => wordsIn(piecesText(pieces.map((p) => (p.isLeftOut ? { text: ' ' } : p))));
