// The app's own small bar for words selected in an answer, in any reading
// step: Code, which goes to the code field with the words chosen, Concordance, every use of the word in context (epic C1), Hide
// this detail (epic B2), and Use as quote, for the report (epic D1). A
// longer selection, up to a few sentences, offers only Use as quote. On a
// phone or tablet, tapping a word selects it and opens the same bar, since
// the system's own selection menu would cover it. U on an answer opens
// the concordance and asks for the word. Code in vivo names a code with
// the selected words and applies it to them (in vivo coding), in every
// step where answers are coded by reading them.
import { keyOf, projectTexts, QUOTE_REMINDER } from '../core/deidentify.js';
import { wordRows } from './shownText.js';
import { inVivoName } from '../core/inVivo.js';
import { openUses } from './concordancePanel.js';
import { corpusToolOn } from '../core/route.js';
import { originalPlace, piecesOfAnswer, placeOfUnit, quotePieces, piecesText, trimmedRange, wordsIn } from '../core/quotes.js';
import { rulesFor } from '../core/kindRules.js';
import { STRATEGY } from '../core/meaningUnits.js';
import { landingPlace } from './coding/readCode/landing.js';

// Design round 64: what M makes in this kind, always said on the button
// (walk change 8): a meaning unit where meaning units are condensed, a
// relevant stretch where the person marks relevant text first (Hsieh and
// Shannon 2005); null where the kind has neither.
export function unitButtonOf(project) {
  const rules = rulesFor(project);
  if (rules.strategy === STRATEGY.MARK_FIRST) return { name: 'Relevant', relevant: true };
  if (rules.condense === 'on') return { name: 'Meaning unit', relevant: false };
  return null;
}

const LONGEST = 80; // words to look up or hide
let workspace = null;
let bar = null;
let words = null; // the part with the word buttons
let noting = null; // the part that asks why this quote, once kept
let selected = null; // what was selected when the bar was placed

const boxOf = (node) => (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)?.closest('.deidText');

// The words of the answer in a piece of the screen. Words for a screen reader
// and the numbers after coded parts stand in the answer but are not its text.
// Until 28 Dec 2026 the numbers were counted, so with two coded parts before
// it, the next part chosen was kept a letter or two too far on.
const NOT_THE_ANSWER = '.srOnly, .partNo';
export function answerWords(piece) {
  for (const other of piece.querySelectorAll(NOT_THE_ANSWER)) other.remove();
  return piece.textContent;
}

// How many characters of the text as shown come before a place in it. A
// placeholder counts as its label.
function shownOffset(box, node, offset) {
  const range = document.createRange();
  range.setStart(box, 0);
  range.setEnd(node, offset);
  return answerWords(range.cloneContents()).length;
}

// Where the selection is in the answer's original text, or null.
function quotePlace(box, range) {
  if (!box.dataset.unit || !workspace.corpus?.units) return null;
  const place = placeOfUnit(workspace.corpus.units, box.dataset.unit);
  if (!place) return null;
  const pieces = piecesOfAnswer(workspace.project.deid, place.answerId, place.personId, place.text);
  const base = shownAt(pieces, place.start);
  const from = originalPlace(pieces, base + shownOffset(box, range.startContainer, range.startOffset));
  const to = originalPlace(pieces, base + shownOffset(box, range.endContainer, range.endOffset), true);
  const trimmed = trimmedRange(place.text, from, to);
  if (trimmed.to <= trimmed.from) return null;
  const shown = piecesText(quotePieces(pieces, trimmed));
  return { answerId: place.answerId, personId: place.personId, ...trimmed, words: wordsIn(shown) };
}

// The place in the shown text of a place in the original text, for a
// paragraph that starts partway into its answer.
function shownAt(pieces, originalAt) {
  let shown = 0;
  for (const piece of pieces) {
    if (piece.to > originalAt) return shown + (piece.label === undefined ? originalAt - piece.from : 0);
    shown += piece.label === undefined ? piece.text.length : piece.label.length;
  }
  return shown;
}

// What is selected inside one answer's text, or null.
function selection() {
  const current = document.getSelection();
  if (!current || current.isCollapsed || !current.rangeCount) return null;
  const range = current.getRangeAt(0);
  const box = boxOf(range.startContainer);
  if (!box || box !== boxOf(range.endContainer)) return null;
  const part = range.cloneContents();
  const text = answerWords(part).trim();
  if (!text) return null;
  const isWords = text.length <= LONGEST && !text.includes('\n') && !part.querySelector('.placeholder');
  const quote = quotePlace(box, range);
  if (!isWords && !quote) return null;
  const tools = workspace.partTools;
  const codable = Boolean(quote && tools && box.closest('.quote') && quote.answerId === tools.answerId);
  if (codable) Object.assign(quote, tools.meant(quote)); // the same place for the bar's tools and the code field
  return { words: isWords ? text : null, quote, codable, rect: range.getBoundingClientRect(), range: range.cloneRange(), box, answer: box.closest('[tabindex], button') };
}

// Round 6, T1: the bar never covers the lines after the chosen words. It
// opens above them; with no room above, or on a touch screen (thumb
// reach), it opens under the answer's text instead.
function moveTo(rect, answerBox = null) {
  bar.style.left = `${Math.max(8, Math.min(rect.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - bar.offsetWidth - 8))}px`;
  const above = rect.top - bar.offsetHeight - 6;
  const touch = window.matchMedia('(pointer:coarse)').matches;
  const below = (answerBox?.getBoundingClientRect().bottom ?? rect.bottom) + 6;
  bar.style.top = `${(above >= 8 && !touch ? above : below) + window.scrollY}px`;
}

function place() {
  if (!noting.hidden) return; // the why box stays until closed
  selected = workspace && selection();
  bar.hidden = !selected;
  if (!selected) return;
  words.querySelectorAll('[data-words]').forEach((b) => { b.hidden = !selected.words; });
  bar.querySelector('#barUses').hidden ||= !corpusToolOn(workspace.project, 'concordance');
  bar.querySelector('#useQuote').hidden = !selected.quote;
  // With a mouse the first letter typed goes to the code field, a click
  // chooses a sentence, and the line above the field keeps a quote: the bar
  // holds only what is for these words, so it covers less of the text.
  const touch = window.matchMedia('(pointer:coarse)').matches;
  if (selected.codable && !touch) bar.querySelector('#useQuote').hidden = true;
  bar.querySelector('#barCode').hidden = !selected.codable || !touch;
  // The bar outlives a change of method, so its hints take the method's words here.
  const inVivo = bar.querySelector('#barInVivo');
  inVivo.title = workspace.project.words('Name a code with these words and apply it to them');
  inVivo.hidden = !selected.codable || !inVivoName(selected.words);
  bar.querySelector('#barSentence').hidden = !selected.codable || !touch || workspace.partTools.isWhole(selected.quote);
  const unit = selected.codable ? unitButtonOf(workspace.project) : null;
  const unitButton = bar.querySelector('#barUnit');
  unitButton.title = workspace.project.words('Make the selection a unit of its own, with no code yet');
  unitButton.hidden = !unit || workspace.partTools.isWhole(selected.quote);
  if (unit) unitButton.firstChild.textContent = `${unit.name} `;
  const toDecide = Boolean(uncheckedRow(selected.words));
  bar.querySelector('#barNotIdentifying').hidden = !toDecide;
  if (toDecide) for (const b of words.children) if (!['barHide', 'barNotIdentifying'].includes(b.id)) b.hidden = true;
  if (selected.codable && !toDecide) workspace.partTools.choose(selected.quote, selected.range);
  bar.hidden = [...words.children].every((button) => button.hidden);
  bar.dataset.words = selected.words ?? '';
  bar.returnTo = selected.answer;
  moveTo(selected.rect, selected.box);
}

function hideDetail() {
  const { project } = workspace;
  if (!bar.dataset.words) return;
  const row = project.hideDetail(bar.dataset.words, projectTexts(project, workspace.corpus.units));
  bar.hidden = true;
  document.getSelection()?.removeAllRanges();
  workspace.say(`Replaced: it shows as ${project.deid.labelsOf(row.key)[0]} in every answer. You can undo it in De-identify.`);
  workspace.changed();
}

function showUses() {
  bar.hidden = true;
  const words = bar.dataset.words;
  document.getSelection()?.removeAllRanges();
  openUses(workspace, words, bar.returnTo ?? document.querySelector('.quote'));
}

// The quote's owner, as the audit trail names it.
function whoWrote(answerId) {
  return workspace.quoteWho?.(answerId) ?? `answer ${answerId}`;
}

function useAsQuote() {
  const { quote, rect } = selected;
  const kept = workspace.project.chooseQuote(quote, { who: whoWrote(quote.answerId), words: quote.words });
  document.getSelection()?.removeAllRanges();
  workspace.changed();
  const count = workspace.project.quotes.size;
  noting.querySelector('#quoteSaid').textContent = `Kept as a quote for the report (${count} ${count === 1 ? 'quote' : 'quotes'} so far).`;
  const why = noting.querySelector('#quoteWhy');
  why.value = kept.note;
  noting.dataset.quote = kept.id;
  words.hidden = true;
  noting.hidden = false;
  bar.hidden = false;
  moveTo(rect);
  why.focus();
  workspace.say('Kept as a quote for the report. You can write why you chose it, or press Escape.');
}

function hideNote() {
  noting.hidden = true;
  words.hidden = false;
  bar.hidden = true;
}

// Going on to other work closes the question, also on the way to another
// step, where it used to stay open over the next screen.
function leaveNote({ target }) {
  if (noting.hidden || bar.contains(target)) return;
  keepNote();
  hideNote();
}

// However it is closed, what is written is kept, as a memo is.
function closeNote() {
  const { returnTo } = bar;
  keepNote();
  hideNote();
  if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
  else document.querySelector('.quote')?.focus({ preventScroll: true });
}

// The tab is closed while the note is open (typedFields.js).
export function keepOpenNote() {
  if (noting && !noting.hidden) keepNote();
}

function keepNote() {
  const quote = workspace.project.quotes.byId(noting.dataset.quote);
  const text = noting.querySelector('#quoteWhy').value;
  if (quote && workspace.project.noteQuote(quote.id, text, whoWrote(quote.answerId))) {
    workspace.say('Your note on the quote is saved.');
    workspace.changed();
  }
}

// Design round 64: the selected words (or chosen sentences) become a
// meaning unit of their own, or are marked relevant, with no code yet.
// From the bar's button or the M key. Returns whether there was a selection.
function makeUnit() {
  const unit = unitButtonOf(workspace.project);
  if (!unit || !selected?.codable) return false;
  makeUnitOf(workspace, selected.quote);
  return true;
}

// place: { answerId, from, to }. A meaning unit stays chosen, to be condensed
// and coded; after a relevant part the next one is looked for.
export function makeUnitOf(ws, { answerId, from, to }) {
  const { relevant } = unitButtonOf(ws.project);
  ws.project.makeUnit(answerId, from, to, { relevant });
  bar.hidden = true;
  document.getSelection()?.removeAllRanges();
  if (relevant) { ws.chosen = null; ws.part = null; }
  ws.say(relevant ? ws.project.words('Marked relevant. Code it now, or later in Answers no code fits.') : 'A meaning unit of its own. Condense it and code it under the answer.');
  ws.focusNext(landingPlace(ws) ?? 'quote');
  ws.changed();
}

export function openUnit() {
  if (!bar || !workspace || !noting.hidden) return false;
  selected = selection();
  if (makeUnit()) return true;
  if (!workspace.chosen || !unitButtonOf(workspace.project)) return false;
  makeUnitOf(workspace, workspace.chosen);
  return true;
}

// The words selected in the answer become the part the code field codes
// (readCode/chosenPart.js), also before the bar has opened.
export function takeSelection() {
  if (!workspace || !noting || !noting.hidden) return;
  const now = selection();
  if (now?.codable) workspace.partTools.choose(now.quote, now.range);
}

// Code: one field codes the whole answer and its parts, so the bar's
// button goes there, with the words chosen (plan 5, week 3).
function toCodeField() {
  bar.hidden = true;
  workspace.partTools?.toField();
}

// Plan 5, week 3: a word De-identify found and nobody has decided on is
// decided where it stands. Pressing it selects it; the bar then holds the
// two decisions and no others.
function pressUnchecked(event) {
  const word = event.target.closest?.('.deidText .notChecked');
  if (!word || word.closest('button') || !workspace) return;
  const range = document.createRange();
  range.setStart(word, 0);
  range.setEndBefore(word.querySelector('.srOnly') ?? word.lastChild);
  const now = document.getSelection();
  now.removeAllRanges();
  now.addRange(range);
}

const uncheckedRow = (text) => (text ? wordRows(workspace).find((row) => row.key === keyOf(text) && !workspace.project.deid.isChecked(row.key)) : undefined);

function markNotIdentifying() {
  const row = uncheckedRow(selected?.words);
  if (!row) return;
  workspace.project.markNotIdentifying(row);
  bar.hidden = true;
  document.getSelection()?.removeAllRanges();
  workspace.say('Marked as not identifying, in every answer. You can undo it in De-identify.');
  workspace.changed();
}

// In vivo coding: the selected words are the code's name. Pressed again on
// the same words, it says they already have that code.
function codeInVivo() {
  const name = inVivoName(selected.words);
  if (!name) return;
  const { code, added } = workspace.codePart(selected.quote, name, { inVivo: true });
  bar.hidden = true;
  document.getSelection()?.removeAllRanges();
  workspace.say(added ? workspace.project.words`Applied the in vivo code “${code}”.` : `These words already have “${code}”.`);
}

function widenToSentences() {
  workspace.partTools?.widen(selected.quote);
}

// A tap on a touch screen selects the word under the finger.
function selectWordAt(event) {
  if (event.pointerType !== 'touch' || !event.target.closest?.('.deidText')) return;
  const caret = document.caretRangeFromPoint?.(event.clientX, event.clientY);
  const node = caret?.startContainer;
  if (!node || node.nodeType !== Node.TEXT_NODE) return;
  const text = node.textContent;
  let start = caret.startOffset;
  let end = start;
  while (start > 0 && /[\p{L}\p{N}-]/u.test(text[start - 1])) start -= 1;
  while (end < text.length && /[\p{L}\p{N}-]/u.test(text[end])) end += 1;
  if (start === end) return;
  const range = document.createRange();
  range.setStart(node, start);
  range.setEnd(node, end);
  const selection = document.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}


function button(label, className, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = `btn small ${className}`;
  b.textContent = label;
  b.addEventListener('mousedown', (event) => event.preventDefault()); // keep the selection
  b.addEventListener('click', onClick);
  return b;
}

// Called by each workspace as it opens; the latest one gets the bar.
export function wireSelectionBar(ws) {
  workspace = ws;
  if (bar) return;
  bar = document.createElement('div');
  bar.className = 'selectionBar';
  bar.hidden = true;
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Selected words');
  words = document.createElement('div');
  words.className = 'selectionWords';
  const concordance = button('Concordance', 'show', showUses);
  concordance.title = 'Every use of this word, with the words around it';
  concordance.dataset.words = '';
  concordance.id = 'barUses';
  const hide = button('Replace with a placeholder', 'make', hideDetail);
  hide.dataset.words = '';
  hide.id = 'barHide';
  const notIdentifying = button('Not identifying', 'decide', markNotIdentifying);
  notIdentifying.id = 'barNotIdentifying';
  const quote = button('Use as quote', 'make', useAsQuote);
  quote.id = 'useQuote';
  quote.title = 'Keep these words as a quote for the report';
  const code = button('Code', 'make', toCodeField);
  code.id = 'barCode';
  code.title = 'Code the selection (C)';
  const inVivo = button('Code in vivo', 'make', codeInVivo);
  inVivo.id = 'barInVivo';
  const sentence = button('Whole sentence', 'show', widenToSentences);
  sentence.id = 'barSentence';
  sentence.title = 'Choose the whole sentence these words are in';
  const unitButton = button('Meaning unit ', 'make', makeUnit);
  unitButton.id = 'barUnit';
  words.append(unitButton, code, inVivo, sentence, concordance, hide, notIdentifying, quote);
  noting = document.createElement('form');
  noting.className = 'quoteNote';
  noting.hidden = true;
  noting.innerHTML = `<p class="small" id="quoteSaid" role="status"></p>
    <p class="small quoteReminder">${QUOTE_REMINDER}</p>
    <label class="small" for="quoteWhy">Why this quote? (optional)</label>
    <input class="field" id="quoteWhy" autocomplete="off">
    <div class="nav"><button class="btn small go" type="submit">Save note</button><button class="btn small" type="button" id="quoteDone">Close</button></div>`;
  noting.addEventListener('submit', (event) => { event.preventDefault(); closeNote(); });
  noting.querySelector('#quoteDone').onclick = closeNote;
  noting.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); closeNote(); } });
  bar.append(words, noting);
  document.body.append(bar);
  let timer = null;
  document.addEventListener('selectionchange', () => { clearTimeout(timer); timer = setTimeout(place, 120); });
  document.addEventListener('pointerup', selectWordAt);
  document.addEventListener('click', pressUnchecked);
  document.addEventListener('click', leaveNote);
}
