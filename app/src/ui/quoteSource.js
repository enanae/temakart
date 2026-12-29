// Whose words a quote is, on one line under it. The line is also the way to
// the whole answer, so a list of quotes carries no "Open the answer" under
// every one of them (version 1.3; round 24: the buttons were louder than
// the quotes).
import { esc } from './dom.js';

// The background columns named beside a quote.
export const groupNamesOf = (ws) => ws.hidden ?? ws.shown ?? [];

// attributes: what the press opens, e.g. data-open-answer="R12".
export const quoteSourceHtml = (who, attributes) => `<button class="quoteWho small" ${attributes}>${who} <span aria-hidden="true">›</span><span class="srOnly">, open the answer</span></button>`;

// Who said it (HTML), and to which question (corpus.questionLabel; '' with
// one question). The question is the survey's own words, so it is data
// (data-own, screenLoad), not words the app asks people to read.
export const sourceLine = (who, question) => [who, question && `<span data-own>${esc(question)}</span>`].filter(Boolean).join(' · ');

export const studentLine = (number, personId, question = '') => sourceLine(`Student ${number} · ${esc(personId)} in your data file`, question);
