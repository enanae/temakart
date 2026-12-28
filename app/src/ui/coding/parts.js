// Coding part of an answer (design round 6, 6 December 2026, option A2):
// the answer stays as prose; coded segments get a highlighter mark, and
// sentences can be chosen with a click or the arrow keys, so a part can be
// coded without selecting words by hand. Any words can still be selected
// by dragging; the selection bar then offers Code (selectionBar.js).
import { $$, esc } from '../dom.js';
import { sentenceRanges } from '../../core/closestSentence.js';
import { sameName } from '../../core/names.js';
import { shownHtml } from '../shownText.js';

// How plain pieces of the answer become HTML: each stretch is wrapped in
// its sentence (data-s, for choosing it), and the words of coded segments
// are marked. The pieces come in text order, so each is found in the
// answer's text from where the last one ended (as nearHtml does).
// open: the code (or codes) whose words are marked strongest (the open
// small card, or the codes a list is about). sentences: wrap sentences for
// choosing; off where an answer is only shown. only: mark only the parts
// with that code, or one of those codes. near: { start, end }, a sentence to underline (the sentence of a
// similar answer closest to the answer being coded). pressed: the numbers of
// the sentences pressed in a list where they can be (answersUnderCode.js).
export function partsDecorator(ws, answer, { open = ws.peekCode, sentences: choosing = true, only = null, near = null, pressed = null } = {}) {
  const { text } = answer;
  const sentences = choosing || pressed ? sentenceRanges(text) : [];
  const has = (s, code) => s.codes.some((c) => sameName(c, code));
  const strong = [open ?? []].flat();
  const segments = ws.project.codes.segmentsOf(answer.id).filter((s) => !only || [only].flat().some((code) => has(s, code)));
  // Design round 7, C: on the coding step each part gets its number right
  // after its words, the same number as its row under the answer.
  const numbered = choosing ? partsOf(answer, segments) : [];
  const numberOf = (s) => numbered.indexOf(s) + 1;
  const chosen = choosing && ws.chosen?.answerId === answer.id ? ws.chosen : null; // plan 5, week 3: the part the code field codes
  const cuts = new Set([...(chosen ? [chosen.from, chosen.to] : []), ...sentences.flatMap((s) => [s.start, s.end]), ...segments.flatMap((s) => [s.from, s.to]), ...(near ? [near.start, near.end] : [])]);
  let cursor = 0;
  const sentenceAt = (i) => sentences.findIndex((s) => s.start <= i && i < s.end);
  const stretch = (from, to) => {
    const piece = esc(text.slice(from, to));
    const covering = segments.filter((s) => s.from <= from && to <= s.to);
    const on = covering.some((s) => strong.some((code) => has(s, code)));
    const nums = covering.map(numberOf).filter((n) => n > 0);
    const parts = nums.length ? ` data-parts="${nums.join(' ')}"` : '';
    const coded = covering.length ? `<mark class="coded${covering.length > 1 ? ' coded2' : ''}${on ? ' on' : ''}"${parts}>${piece}</mark>` : piece;
    const marked = near && near.start <= from && to <= near.end ? `<u class="near">${coded}</u>` : coded;
    const ending = numbered.filter((seg) => seg.to === to).map((seg) => partNumber(numberOf(seg))).join('');
    const s = sentenceAt(from);
    const isChosen = chosen && chosen.from <= from && to <= chosen.to;
    const shown = isChosen ? `<span class="chosenPart">${marked}</span>` : marked;
    return (s < 0 ? shown : `<span class="sent${pressed?.has(s) ? ' pressed' : ''}" data-s="${s}">${shown}</span>`) + ending;
  };
  return (piece) => {
    const at = text.indexOf(piece, cursor);
    if (at < 0) return esc(piece);
    const end = at + piece.length;
    cursor = end;
    const inside = [...cuts].filter((c) => c > at && c < end).sort((a, b) => a - b);
    const edges = [at, ...inside, end];
    return edges.slice(1).map((to, k) => stretch(edges[k], to)).join('');
  };
}

// The coded parts of an answer, in text order: segments that are not the
// whole answer. Their place in this list is their number on screen.
export const partsOf = (answer, segments) => segments
  .filter((s) => s.from > 0 || s.to < answer.text.length)
  .sort((a, b) => a.from - b.from || a.to - b.to);

const partNumber = (n) => `<sup class="partNo" data-part="${n}" aria-label="part ${n}">${n}</sup>`;

// An answer as it shows in a list (Reviewing themes, constant comparison,
// the two-coder walk and the rest): its coded segments carry the
// highlighter mark, as on the coding step, so the reader sees which words
// hold a code wherever the answer appears. open: the code or codes the
// list is about, marked strongest. Nothing to choose here, so sentences
// are not wrapped.
// only: just the parts with these codes are marked (charting, plan 6 week 2).
export const markedHtml = (ws, answer, open = null, only = null) => shownHtml(ws.project, answer, partsDecorator(ws, answer, { open, only, sentences: false }));

// Compare coders (design round 7): one answer with both coders' coded
// segments, yours with the highlighter mark, your partner's underlined.
// Codes on the whole answer are left out of the text (the code lists say
// "whole answer"). places: { mine, theirs } segments.
export function twoCodingsHtml(ws, answer, { mine, theirs }) {
  const { text } = answer;
  const part = (s) => s.from > 0 || s.to < text.length;
  const a = mine.filter(part);
  const b = theirs.filter(part);
  const cuts = new Set([...a, ...b].flatMap((s) => [s.from, s.to]));
  let cursor = 0;
  const covers = (list, from, to) => list.some((s) => s.from <= from && to <= s.to);
  const stretch = (from, to) => {
    let html = esc(text.slice(from, to));
    if (covers(b, from, to)) html = `<span class="theirs">${html}</span>`;
    return covers(a, from, to) ? `<mark class="coded">${html}</mark>` : html;
  };
  return shownHtml(ws.project, answer, (piece) => {
    const at = text.indexOf(piece, cursor);
    if (at < 0) return esc(piece);
    const end = at + piece.length;
    cursor = end;
    const edges = [at, ...[...cuts].filter((c) => c > at && c < end).sort((x, y) => x - y), end];
    return edges.slice(1).map((to, k) => stretch(edges[k], to)).join('');
  });
}

// Where segments sit in an answer, in words: "whole answer", "sentence 2",
// "part of sentences 2 to 3". '' for no segments.
export function placeWords(answer, segments) {
  if (!segments.length) return '';
  if (segments.some((s) => s.from <= 0 && s.to >= answer.text.length)) return 'whole answer';
  return segments.map((s) => {
    const [first, last] = sentencesCovering(answer, s.from, s.to) ?? [0, 0];
    const which = first === last ? `sentence ${first + 1}` : `sentences ${first + 1} to ${last + 1}`;
    return isWholeSentences(answer, s.from, s.to) ? which : `part of ${which}`;
  }).join(' and ');
}

export const sentencesOf = (answer) => sentenceRanges(answer.text);

// Selects sentences i..j of the answer on screen (as if the person had
// dragged over them), so the selection bar offers Code for them.
export function selectSentences(root, i, j) {
  const [a, b] = [Math.min(i, j), Math.max(i, j)];
  const spans = $$('.quote [data-s]', root).filter((el) => {
    const s = Number(el.dataset.s);
    return s >= a && s <= b;
  });
  if (!spans.length) return false;
  const range = document.createRange();
  range.setStartBefore(spans[0]);
  range.setEndAfter(spans.at(-1));
  const selection = document.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

// The sentences that cover characters from..to: [first, last] indexes.
export function sentencesCovering(answer, from, to) {
  const sentences = sentencesOf(answer);
  const first = sentences.findIndex((s) => s.end > from);
  let last = sentences.length - 1;
  while (last > 0 && sentences[last].start >= to) last--;
  return first < 0 ? null : [first, Math.max(first, last)];
}

// Whether from..to is exactly whole sentences.
export function isWholeSentences(answer, from, to) {
  const sentences = sentencesOf(answer);
  return sentences.some((s) => s.start === from) && sentences.some((s) => s.end === to);
}

// A drag that stops inside a word takes the whole word, so a coded part
// never cuts a word in two.
export function snapToWords(text, from, to) {
  const inWord = (i) => /[\p{L}\p{N}'’-]/u.test(text[i] ?? '');
  while (from > 0 && inWord(from - 1) && inWord(from)) from -= 1;
  while (to < text.length && inWord(to - 1) && inWord(to)) to += 1;
  return { from, to };
}
