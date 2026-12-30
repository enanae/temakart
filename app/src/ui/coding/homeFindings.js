// Plan 10, cause 2 (25 Dec 2026): the overview said how much work was done
// and nothing of what was found, so a person back after weeks had to open
// each step to remember it. It now shows the themes in the person's own
// words, each with the quote they chose for it (recognition rather than
// recall, Nielsen 1994). Before there are themes: the codes used last.
//
// What it shows is only what the person chose. No quote is picked for them,
// and nothing is sorted or cut by count (Braun and Clarke 2021: how often a
// theme occurs is not how much it matters).
//
// This changes the decision of 6 Dec that the overview shows no answer text.
// The reason for it still holds (the page opens first and is shown to
// others), so: no answer shows before every word found in De-identify is
// checked, and then only once Show answers is pressed, in this visit. Eight of
// ten simulated users wanted the themes; the data protection officer, the
// supervisor and the education researcher objected to answers shown unasked.
import { aboutCategory } from '../../core/themeTexts.js';
import { $, $$, esc } from '../dom.js';
import { groupWords } from '../../core/methods.js';
import { heldBelow } from '../../core/categoryHolds.js';
import { quotesByCategory } from '../../core/report.js';
import { readsCategories } from './themeList.js';
import { quoteText } from '../../core/quotes.js';
import { usedLast } from '../../core/overview.js';
import { hlStyle } from '../highlight.js';
import { deidCount } from '../stepProgress.js';
import { categorySize } from './categorySize.js';
import { codedWords } from './codeAnswers.js';

const CODES_SHOWN = 6;

const deidentified = (ws) => { const words = deidCount(ws); return Boolean(words) && words.done >= words.of; };
const answersShown = (ws) => Boolean(ws.overviewAnswers) && deidentified(ws);

function quoteHtml(words, who) {
  return words ? `<p class="findQuote" data-own><q>${esc(words)}</q> <small>${who}</small></p>` : '';
}

// The quote chosen last for each theme, its subthemes' quotes included.
function quotesOfThemes(ws) {
  const book = ws.project.categories;
  const newest = new Map();
  for (const { category, quotes } of quotesByCategory(ws.project).groups) {
    const top = book.topOf(category).id;
    for (const quote of quotes) if (!(newest.get(top)?.at > quote.at)) newest.set(top, quote);
  }
  return newest;
}

function themeQuoteHtml(ws, quote) {
  const i = quote ? ws.indexById.get(quote.answerId) : undefined;
  return i === undefined ? '' : quoteHtml(quoteText(ws.project.deid, quote, ws.answer(i).text), ws.answerSourceHtml(i));
}

function themeRow(ws, category, quote) {
  const { categories } = ws.project;
  const holds = [...categories.childrenOf(category).map((c) => c.name), ...category.codes].join(', ');
  const questions = ws.categoryQuestions(category).split(': ').at(-1);
  const meaning = aboutCategory(ws.project.method, category);
  return `<li class="findRow" style="${hlStyle(category.colour)}">
    <p class="findHead"><button class="btn small themeName" data-home-theme="${category.id}" data-focus="homeTheme-${category.id}"><span data-own>${esc(category.name)}</span></button><span class="small">${esc([categorySize(ws, category), questions].filter(Boolean).join(' · '))}</span></p>
    ${meaning ? `<p class="findMeaning" data-own>${esc(meaning)}</p>` : `<p class="small findHolds" data-own>${esc(holds || heldBelow(ws.project, category))}</p>`}
    ${answersShown(ws) ? themeQuoteHtml(ws, quote) : ''}</li>`;
}

function codeRow(ws, { code, answerId }) {
  const i = ws.indexById.get(answerId);
  return `<li class="findRow">
    <p class="findHead"><button class="btn small" data-home-answer="${i}" data-focus="homeCode-${esc(code)}"><span data-own>${esc(code)}</span></button></p>
    ${answersShown(ws) ? quoteHtml(codedWords(ws, answerId, code), ws.answerSourceHtml(i)) : ''}</li>`;
}

// What stands under the list: why no answer shows, or how one gets there.
function noteHtml(ws, themes, quoted) {
  if (!deidentified(ws)) return '<p class="small">Answers show here when every word found in <button class="btn small go" id="homeToDeidentify" data-focus="homeToDeidentify">De-identify</button> is checked.</p>';
  if (themes.length && !quoted) return `<p class="small">Press Use as quote on an answer, then Show answers here: the quote shows under its ${groupWords(ws.project.method).one}.</p>`;
  return '';
}

// Phenomenography: the person puts the categories of description in order
// themselves (Marton and Booth 1997), so the order is theirs, not of making.
const ordersThem = (ws) => ws.project.method?.id === 'phen';

export function findingsHtml(ws) {
  const { project } = ws;
  const themes = project.categories.top;
  const codes = themes.length ? [] : usedLast(project, CODES_SHOWN).filter(({ answerId }) => ws.indexById.has(answerId));
  if (!themes.length && !codes.length) return '';
  const quotes = quotesOfThemes(ws);
  const title = themes.length ? `Your ${groupWords(project.method).many}` : project.words('The codes you used last');
  const rows = themes.length ? themes.map((c) => themeRow(ws, c, quotes.get(c.id))) : codes.map((c) => codeRow(ws, c));
  return `<section class="box homeFindings" aria-labelledby="homeFindingsTitle">
    <div class="findTop"><h3 id="homeFindingsTitle">${title}${themes.length > 1 && !ordersThem(ws) ? ' <span class="small">in the order you made them</span>' : ''}</h3>
      ${deidentified(ws) && (quotes.size || codes.length) ? `<label class="toggle small"><input type="checkbox" id="homeAnswers" data-focus="homeAnswers"${ws.overviewAnswers ? ' checked' : ''}> Show answers</label>` : ''}</div>
    <ul class="findList">${rows.join('')}</ul>
    ${noteHtml(ws, themes, quotes.size)}
  </section>`;
}

export function wireFindings(body, ws) {
  for (const button of $$('[data-home-theme]', body)) button.onclick = () => {
    if (readsCategories(ws)) { ws.readCategory(ws.project.categories.byId(button.dataset.homeTheme)); return; }
    ws.openTheme(button.dataset.homeTheme);
    ws.categoryView = 'board';
    ws.openStepWithTab('categories');
  };
  for (const button of $$('[data-home-answer]', body)) button.onclick = () => ws.go(Number(button.dataset.homeAnswer));
  $('#homeToDeidentify', body)?.addEventListener('click', () => ws.routeNav.open(ws.routeNav.steps.findIndex((step) => step.tool === 'deidentify'), ws));
  $('#homeAnswers', body)?.addEventListener('change', (event) => {
    ws.overviewAnswers = event.target.checked; // for this visit only
    ws.focusNext('homeAnswers');
    ws.render();
  });
}
