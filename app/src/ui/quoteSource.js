// Whose words a quote is, on one line under it. The line is also the way to
// the whole answer, so a list of quotes carries no "Open the answer" under
// every one of them (version 1.3; round 24: the buttons were louder than
// the quotes).
import { esc } from './dom.js';

// attributes: what the press opens, e.g. data-open-answer="R12".
export const quoteSourceHtml = (who, attributes) => `<button class="quoteWho small" ${attributes}>${who} <span aria-hidden="true">›</span><span class="srOnly">, open the answer</span></button>`;

export const studentLine = (number, personId) => `Student ${number} · ${esc(personId)} in your data file`;
