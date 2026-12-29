// A quote in the text being written (design B, 29 Dec 2026: 7 of the 13
// simulated users who write chose it, none refused it). Folded, it is the
// words and the student's number, so the page reads as one text. Pressed, it
// opens where it stands: the whole answer with the quoted words marked, to
// see what was said around them and to change what is quoted (details on
// demand: Shneiderman 1996).
import { $, $$, esc } from '../dom.js';
import { hlStyle } from '../highlight.js';
import { groupNamesOf, studentLine } from '../quoteSource.js';
import { checkWordsHtml, coveredIn, ownHtml, piecesHtml } from '../shownText.js';
import { QUOTE_REMINDER } from '../../core/deidentify.js';
import { holds, placeOf, stretchesOf, withSentence, withoutSentence } from '../../core/quotedParts.js';
import { piecesOfAnswer, quotePieces, quotedWords } from '../../core/quotes.js';
import { sentencesHtml, wireSentences } from './sentences.js';

export const quotePiecesOf = (ws, answer, quote) => quotePieces(piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text), quote);

const keyOf = (holder, quoteId) => `${holder.id}|${quoteId}`;
export const openQuoteInText = (ws, holder, quoteId) => { ws.quoteOpen = keyOf(holder, quoteId); };
const isOpen = (ws, holder, quote) => ws.quoteOpen === keyOf(holder, quote.id);

function foldedHtml(ws, holder, quote, answer, known) {
  const pieces = quotePiecesOf(ws, answer, quote);
  return `<button class="quoteFold" data-open-quote="${quote.id}" data-cat="${esc(holder.id)}" data-focus="quote-${esc(holder.id)}-${quote.id}" aria-expanded="false" title="Show the whole answer, or change what is quoted"><span data-own>“${piecesHtml(pieces).trim()}”</span> <span class="small quoteBy">(Student ${known.numbers.get(answer.personId)})</span></button>${checkWordsHtml(ws, coveredIn(pieces), `${holder.id}-${quote.id}`)}`;
}

function openedHtml(ws, holder, quote, answer, known) {
  const number = known.numbers.get(answer.personId);
  const groups = groupNamesOf(ws).map((name) => `${esc(name)}: ${esc(answer.background?.[name] || '(none)')}`);
  const who = [studentLine(number, answer.personId, ws.corpus.questionLabel(answer.question)), ...groups].join(' · ');
  const pieces = quotePiecesOf(ws, answer, quote);
  return `<div class="quoteOpened" role="group" aria-label="Quote from student ${number}">
    ${sentencesHtml(ws, answer, { held: stretchesOf(quote), label: `The whole answer of student ${number}`, key: `opened-${quote.id}` })}
    <p class="small">${who}</p>
    ${quote.note ? `<p class="small why">Why this quote: ${ownHtml(ws, quote.note)}</p>` : ''}
    <p class="small quoteReminder">Press a sentence to add it or leave it out. ${QUOTE_REMINDER}</p>${checkWordsHtml(ws, coveredIn(pieces), `${holder.id}-${quote.id}`)}
    <div class="nav"><button class="btn small" data-fold-quote="${quote.id}" data-cat="${esc(holder.id)}" data-focus="fold-${esc(holder.id)}-${quote.id}">Done</button>
      <button class="btn small show" data-open="${quote.id}" data-focus="answer-${esc(holder.id)}-${quote.id}">Open the answer</button>
      <button class="btn small away" data-unplace="${quote.id}" data-cat="${esc(holder.id)}" data-focus="unplace-${esc(holder.id)}-${quote.id}">Remove from the text</button></div></div>`;
}

export function quoteInTextHtml(ws, holder, quote, known) {
  const answer = known.byId.get(quote.answerId);
  if (!answer) return '<p class="small placedQuote">This quote is from an answer that is not in the file you have open.</p>';
  const flash = ws.reportFlash === keyOf(holder, quote.id) ? ' flash' : '';
  const draw = isOpen(ws, holder, quote) ? openedHtml : foldedHtml;
  return `<div class="placedQuote${flash}" data-placed="${quote.id}" style="${hlStyle(holder.colour)}">${draw(ws, holder, quote, answer, known)}</div>`;
}

// Other words of the answer are quoted. Nothing is left of the quote when its
// last sentence is pressed, so that press changes nothing and says why.
function change(ws, holder, quote, answer, place, focus) {
  if (!place) {
    ws.say('The last sentence of a quote stays. Remove from the text removes the whole quote.');
    return;
  }
  const words = quotedWords(quotePiecesOf(ws, answer, place));
  const id = ws.project.changeQuoteIn(holder, quote.id, place, { who: ws.quoteWho?.(answer.id) ?? `answer ${answer.id}`, words });
  openQuoteInText(ws, holder, id);
  ws.focusNext(`opened-${id}-${focus}`);
  ws.changed();
}

// The page goes back to where it was before the quote was opened. Opened with
// the mouse in the middle of writing, the cursor goes back into the text: on the
// quote, the next words typed would be keys of the app (29 Dec 2026, a
// simulated user). Opened with the keyboard, the quote has the focus again.
function fold(ws, holderId, quoteId) {
  const { scroll, byMouse } = ws.quoteOpenedFrom ?? {};
  ws.quoteOpen = null;
  if (!byMouse) ws.focusNext(`quote-${holderId}-${quoteId}`);
  ws.render();
  if (byMouse) ws.focusText(holderId);
  if (scroll !== undefined) globalThis.scrollTo?.(0, scroll);
}

// holderOf(id): the theme or finding whose text a quote stands in.
export function wireQuotesInText(body, ws, known, holderOf) {
  for (const button of $$('[data-open-quote]', body)) button.onclick = (event) => {
    const holder = holderOf(button.dataset.cat);
    const quote = ws.project.quotes.byId(button.dataset.openQuote);
    openQuoteInText(ws, holder, quote.id);
    ws.quoteOpenedFrom = { scroll: globalThis.scrollY ?? 0, byMouse: event.detail > 0 };
    ws.focusNext(`fold-${holder.id}-${quote.id}`);
    ws.render();
    $(`[data-placed="${quote.id}"] .quoteOpened`, body)?.scrollIntoView({ block: 'nearest' });
  };
  for (const box of $$('.quoteOpened', body)) {
    const done = $('[data-fold-quote]', box);
    const holder = holderOf(done.dataset.cat);
    const quote = ws.project.quotes.byId(done.dataset.foldQuote);
    const answer = known.byId.get(quote.answerId);
    done.onclick = () => fold(ws, holder.id, quote.id);
    box.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.stopPropagation(); fold(ws, holder.id, quote.id); } });
    wireSentences(box, {
      textOf: () => answer.text,
      press: (_, sentence) => change(ws, holder, quote, answer, holds(stretchesOf(quote), sentence) ? withoutSentence(answer.text, quote, sentence) : withSentence(answer.text, quote, sentence), sentence.from),
      wordsLabel: 'Quote only these words',
      words: (_, place) => change(ws, holder, quote, answer, placeOf(answer.text, [place]), place.from),
    });
  }
}
