// Design round 53 (8 Dec 2026, coverage gap 6): each theme or category
// has its analysis, written in the report step: paragraphs of the
// person's own text with quotes placed between them, the "analytic
// narrative" in which extracts are embedded (Braun and Clarke 2006,
// phase 6), Elo and Kyngäs's description of a category, Gale and
// colleagues' interpretation, the draft that Charmaz's memos become.
// Malterud's systematic text condensation also writes a condensate per
// code group (Malterud 2012), kept beside it as plain text.
//
// A category's analysis is a list of blocks, kept on the category:
//   [{ text }, { quote: quoteId }, { text }, ...]
// It always starts and ends with a text block, and a text block stands
// between two quotes, so there is always a place to write. A quote is a
// link to a quote in the QuoteBook (a stretch of an answer), never a
// copy of its words, so placeholders from De-identify show in it too.

// A quote put in the middle of a paragraph is { quote, split: true }, so the
// paragraph is whole again when the quote is removed.
import { sentenceRanges } from './closestSentence.js';

const text = (value = '') => ({ text: String(value) });
const quoteBlock = ({ quote, split }) => ({ quote, ...(split && { split }) });

// The blocks of a category's analysis, in their normal shape.
export function analysisOf(category) {
  return normalise(category?.analysis ?? []);
}

function normalise(blocks) {
  const out = [];
  for (const block of blocks) {
    if (block && typeof block.quote === 'string') {
      if (!out.length || out.at(-1).quote !== undefined) out.push(text());
      out.push(quoteBlock(block));
    } else if (block && typeof block.text === 'string') {
      if (out.length && out.at(-1).quote === undefined) out.at(-1).text = joinTexts(out.at(-1).text, block.text);
      else out.push(text(block.text));
    }
  }
  if (!out.length || out.at(-1).quote !== undefined) out.push(text());
  return out;
}

const joinTexts = (a, b) => (a.trim() && b.trim() ? `${a.replace(/\s+$/, '')}\n\n${b.replace(/^\s+/, '')}` : `${a}${b}`);

// Whether anything has been written or placed.
export function hasAnalysis(category) {
  return analysisOf(category).some((b) => (b.quote !== undefined) || b.text.trim());
}

// The person's own words in the analysis, for the name check and exports.
export function analysisTexts(category) {
  return analysisOf(category).filter((b) => b.quote === undefined && b.text.trim()).map((b) => b.text);
}

export function placedQuotes(category) {
  return analysisOf(category).filter((b) => b.quote !== undefined).map((b) => b.quote);
}

export function wordCount(category) {
  return analysisTexts(category).join(' ').split(/\s+/).filter(Boolean).length;
}

// Text block k (an index into analysisOf) is now value.
export function setText(category, k, value) {
  const blocks = analysisOf(category);
  if (!blocks[k] || blocks[k].quote !== undefined) throw new Error('No such paragraph.');
  blocks[k] = text(value);
  category.analysis = blocks;
}

// Where a quote goes for a caret: a sentence is never cut in two, so it goes
// after the sentence the caret is in. After a colon it goes where the caret is.
function quotePlaceIn(whole, caret) {
  const at = Math.max(0, Math.min(whole.length, caret));
  if (/:\s*$/.test(whole.slice(0, at))) return at;
  return sentenceRanges(whole).find(({ start, end }) => start < at && at < end)?.end ?? at;
}

const sameParagraph = (before, after) => Boolean(before.trim() && after.trim()) && !/\n\s*$/.test(before) && !/^\s*\n/.test(after);

// Puts a quote into the text block k, at the caret (a character position
// in that block), splitting it. A quote already in this analysis stays
// where it is. Returns the index of the text block after the quote.
export function placeQuote(category, quoteId, k = null, caret = null) {
  const blocks = analysisOf(category);
  const placed = blocks.findIndex((b) => b.quote === quoteId);
  if (placed >= 0) return placed + 1;
  const at = k === null || !blocks[k] || blocks[k].quote !== undefined ? blocks.length - 1 : k;
  const whole = blocks[at].text;
  const cut = caret === null ? whole.length : quotePlaceIn(whole, caret);
  const [before, after] = [whole.slice(0, cut), whole.slice(cut)];
  blocks.splice(at, 1, text(before.replace(/\s+$/, '')), quoteBlock({ quote: quoteId, split: sameParagraph(before, after) }), text(after.replace(/^\s+/, '')));
  category.analysis = blocks;
  return at + 2;
}

// The blocks without some quotes; the text on each side of one joins.
function withoutQuotes(blocks, isGone) {
  const out = [];
  let mends = false; // the next text goes on in the paragraph before it
  for (const block of blocks) {
    if (block.quote !== undefined && isGone(block.quote)) { mends = Boolean(block.split); continue; }
    const last = out.at(-1);
    if (mends && last?.text?.trim() && block.text?.trim()) last.text = `${last.text.replace(/\s+$/, '')} ${block.text.replace(/^\s+/, '')}`;
    else out.push({ ...block });
    mends = false;
  }
  return normalise(out);
}

// One quote in the place of another.
export function replaceQuote(category, oldId, newId) {
  category.analysis = analysisOf(category).map((block) => (block.quote === oldId ? { ...block, quote: newId } : block));
}

// Takes a quote out of the text.
export function unplaceQuote(category, quoteId) {
  const before = analysisOf(category);
  if (!before.some((b) => b.quote === quoteId)) return false;
  category.analysis = withoutQuotes(before, (id) => id === quoteId);
  return true;
}

// Appends a paragraph (a memo used in the text) after text block k, or
// at the end. Returns the index of the block that holds it.
export function addParagraph(category, value, k = null) {
  const blocks = analysisOf(category);
  const at = k === null || !blocks[k] || blocks[k].quote !== undefined ? blocks.length - 1 : k;
  blocks[at] = text(joinTexts(blocks[at].text, value));
  category.analysis = blocks;
  return at;
}

// Keeps only quotes that still exist (after one is taken out of the report).
export function keepQuotes(category, exists) {
  const blocks = analysisOf(category);
  if (blocks.every((b) => b.quote === undefined || exists(b.quote))) return false;
  category.analysis = withoutQuotes(blocks, (id) => !exists(id));
  return true;
}

// The analysis as plain text, with each quote written by quoteText(id).
export function analysisAsText(category, quoteText) {
  return analysisOf(category).map((b) => (b.quote !== undefined ? quoteText(b.quote) : b.text.trim())).filter(Boolean).join('\n\n');
}
