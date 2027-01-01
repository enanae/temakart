// Plan 10, cause 1 (25 Dec 2026): codes were grouped, and themes defined,
// from their names alone. The answers now stand beside them: on the grouping
// board the pressed code's answers, in Names and definitions the open
// theme's (constant comparison, Charmaz 2014: data with codes, codes with
// categories; external cognition, Zhang and Norman 1994: what a decision
// needs is in view, not remembered). They stay in place while other themes
// are opened, so one code can be held against several.
import { placedQuotes } from '../../core/analysis.js';
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { hlName } from '../highlight.js';
import { answerLine } from './codebookTab.js';
import { mergeAndKeepHtml } from './mergeInto.js';
import { showsAnswersUnder } from './answersUnderCode.js';
import { codeCounts } from './codeCount.js';
import { memoButtonHtml } from '../memoBlock.js';
import { groupWords } from '../../core/methods.js';
import { rulesFor } from '../../core/kindRules.js';
import { sameName } from '../../core/names.js';
import { piecesOfAnswer, quotePieces, piecesText, quoteText } from '../../core/quotes.js';

export const SHOWN = 20; // answers drawn at once: a code of a large project can have hundreds
const SHOWN_PER_CODE = 5; // in a theme, so its first codes do not hide the rest

// The code whose answers show: the one pressed last, as long as it exists;
// before any press, the first code in no theme or in a theme, so
// the place is never empty and nothing moves when a code is pressed.
export function codeRead(ws, { loose, inThemes }) {
  const names = ws.project.codesToGroup();
  return names.find((code) => ws.codeRead && sameName(code, ws.codeRead)) ?? loose[0] ?? inThemes[0] ?? null;
}

// The words the code stands on in one answer: the coded part, or the whole
// answer, as they show in the project (placeholders included).
export function codedWords(ws, id, code) {
  const i = ws.indexById.get(id);
  if (i === undefined) return '';
  const answer = ws.answer(i);
  const part = ws.project.codes.segmentWith(id, code);
  const pieces = piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text);
  return piecesText(part ? quotePieces(pieces, part) : pieces).trim();
}

// The answers that show best why a code was given, first: those where only a
// part is coded (that part is what shows), then those with the fewest codes,
// since the words of an answer with many codes may belong to another one.
function clearestFirst(ws, code) {
  const { codes } = ws.project;
  const rank = (id) => (codes.segmentWith(id, code) ? 0 : codes.codesOf(id).length);
  return ws.answersWithCode(code).map((id) => [id, rank(id)]).sort((a, b) => a[1] - b[1]).map(([id]) => id);
}

// Each code of the open theme with some words from its answers under it:
// its example answer where one is chosen, otherwise the clearest one whose
// words no code above it shows already, so neighbours do not repeat each other.
export function codesWithWords(ws, codes, codeItem) {
  const shown = new Set();
  return codes.map((code) => {
    const words = wordsFor(ws, code, shown);
    shown.add(words);
    return codeWithWords(words, codeItem(ws, code));
  }).join('');
}

// The words that show best why the code was given: of its example, where one is chosen.
export const clearestWords = (ws, code) => wordsFor(ws, code, new Set());

function wordsFor(ws, code, shown) {
  const ids = clearestFirst(ws, code);
  const { example } = ws.project.codeCards.of(code);
  if (ids.includes(example)) return codedWords(ws, example, code);
  for (const id of ids) {
    const words = codedWords(ws, id, code);
    if (words && !shown.has(words)) return words;
  }
  return ids.length ? codedWords(ws, ids[0], code) : '';
}

function codeWithWords(words, chip) {
  return `<div class="codeWithWords">${chip}${words ? `<span class="codeWords small" data-own>${esc(words)}</span>` : ''}</div>`;
}

// In Names and definitions a quote for the theme is chosen from these answers,
// and taken back on the same button (backlog 14.3). One that stands in the
// analysis text is taken out there, where its place in the text is seen.
function quoteButton(ws, id, code, theme) {
  const quote = ws.quoteOf(id, code, theme);
  if (quote && placedQuotes(theme).includes(quote.id)) return '<span class="small doneMark">In the text</span>';
  return `<button class="btn small${quote ? ' away' : ''}" data-quote-answer="${esc(id)}" data-quote-code="${esc(code)}" data-focus="quoteAnswer-${esc(id)}-${esc(code)}">${quote ? 'Remove the quote' : 'Use as quote'}</button>`;
}

// The parts of an answer that have the code, in their own words; empty when
// the whole answer has it.
function codedPartsHtml(ws, id, code) {
  const { text, personId } = ws.answer(ws.indexById.get(id));
  const parts = ws.project.codes.segmentsOf(id).filter((s) => s.codes.some((c) => sameName(c, code)));
  return parts.map((part) => esc(quoteText(ws.project.deid, { ...part, answerId: id, personId }, text))).join(' … ');
}

// codedOnly: of an answer coded in parts, only those parts. quotingFor: the
// theme a quote chosen here is for.
export function answersHtml(ws, code, most, { quotingFor = null, codedOnly = false, clearest = false } = {}) {
  const lines = (clearest ? clearestFirst(ws, code) : ws.answersWithCode(code)).slice(0, most).map((id) => ({ id, line: answerLine(ws, id, code) })).filter(({ line }) => line);
  return lines.map(({ id, line }) => `<div class="focusAnswer"><span class="t">${(codedOnly && codedPartsHtml(ws, id, code)) || line.html}</span> <small>${line.who}</small>${quotingFor ? quoteButton(ws, id, code, quotingFor) : ''}</div>`).join('');
}

// How often two codes were given to the same answer: one pair of answers that
// sound alike says little about whether the codes say the same.
export function haveBoth(ws, one, other) {
  const haveOther = new Set(ws.answersWithCode(other));
  const both = ws.answersWithCode(one).filter((id) => haveOther.has(id)).length;
  return ws.project.words(both ? `${plural(both, 'answer')} ${both === 1 ? 'has' : 'have'} both codes.` : 'No answer has both codes.');
}

function whereHtml(ws, code, themes) {
  const g = groupWords(ws.project.method);
  if (!themes.length) return `In no ${g.one} yet`;
  const names = themes.map((c) => hlName(c)).join(', ');
  const canShare = rulesFor(ws.project).parents === 'many' && ws.chosenCode === code && ws.project.categories.ordered().length > themes.length;
  return `In ${names}${canShare ? `. For one more ${g.one}, open it and press Also here.` : ''}`;
}

// Two codes pressed together are compared where they were pressed, and merged
// there if their answers say the same (28 Dec 2026: that two codes are one
// is noticed while grouping, and could only be mended on another step). They
// stand side by side with room to read, and keeping both is a result as good
// as merging: with merging as the only button, three simulated users merged 5
// pairs that say different things (backlog 17.3).
// The same view opens from a code's own page (codebookTab.js), which says above
// it which code is held against which.
export function twoCodesHtml(ws, codes, { above = '', className = '', withAnswers = true } = {}) {
  const [first, second] = codeCounts(ws, codes).map(({ code }) => code);
  const about = (code) => ws.project.codeCards.of(code).definition.trim();
  const shownOf = (code) => { const all = ws.answersWithCode(code).length; return all > SHOWN ? ` <span class="small">${SHOWN} of ${plural(all, 'answer')} shown</span>` : ''; };
  const listHtml = (code) => (withAnswers ? `<div class="pairList" data-list-key="pair-${esc(code)}" data-own>${about(code) ? `<p class="small pairAbout">${esc(about(code))}</p>` : ''}${answersHtml(ws, code, SHOWN, { clearest: true }) || ws.project.words('<p class="small">No answer has this code yet.</p>')}</div>` : '');
  const part = (code) => `<div class="pairAnswers"><h2><span data-own>${esc(code)}</span>${withAnswers ? shownOf(code) : ''}</h2>${listHtml(code)}</div>`;
  return `<section class="focusView codeAnswers pressed twoCodes${className}" aria-label="${ws.project.words('The two codes compared')}">
    ${above}${part(first)}${part(second)}
    <div class="thingHead"><p class="small">${withAnswers ? haveBoth(ws, first, second) : ''}${ws.project.keptBoth.of(first, second) ? ' You compared them before and kept both.' : ''}</p>${pairMemoHtml(ws, first, second)}</div>
    <div class="codePairs" data-arrows role="group" aria-label="${ws.project.words('What to do with the two codes')}"><button type="button" class="btn small" id="keepBoth" data-focus="keepBoth" data-arrow-cell>Keep both</button>${mergeAndKeepHtml(first, second)}</div>
  </section>`;
}

// A memo on how two codes relate, or why both were kept.
function pairMemoHtml(ws, first, second) {
  const pair = [first, second].map((code) => ({ kind: 'code', ref: code }));
  return memoButtonHtml(pair, ws.project.memos.aboutAll(pair));
}

// The two codes kept a moment ago, while both exist.
const justKept = (ws) => (ws.justKept?.every((code) => ws.project.findCode(code)) ? ws.justKept : null);

// Right after Keep both the two lists are gone and the reason is still
// fresh (backlog 23.3). It is offered, not asked for: 11 of 12 simulated
// users did not want to have to give one.
function justKeptHtml(ws, pair) {
  if (!pair) return '';
  return `<div class="justKept"><p class="small">Kept both <span data-own>“${esc(pair[0])}” and “${esc(pair[1])}”</span>.</p>${pairMemoHtml(ws, ...pair)}</div>`;
}

// The grouping board's third column.
export function codeAnswersHtml(ws, code) {
  if (!code) return '';
  const picked = ws.pickedCodes();
  const two = ws.codesCompared();
  if (two) return twoCodesHtml(ws, two);
  const kept = justKept(ws);
  const keptBeside = ws.project.keptBoth.with(code);
  const count = ws.project.codes.answersWith(code).length;
  const all = ws.codeReadAll === code;
  const about = { kind: 'code', ref: code };
  const pressed = ws.chosenCode === code || ws.pickedCodes().includes(code);
  return `<section class="focusView codeAnswers${pressed ? ' pressed' : ''}" aria-labelledby="codeAnswersTitle">
    ${justKeptHtml(ws, kept)}
    <h2 id="codeAnswersTitle" data-own>${esc(code)}</h2>
    <p class="small codeWhere">${whereHtml(ws, code, ws.project.categories.categoriesOf(code))}${ws.project.countsShown() ? ` · ${plural(count, 'answer')}` : ''}</p>
    <div class="nav">${count && showsAnswersUnder(ws) ? `<button class="btn small go" id="openTheCode" data-focus="openTheCode">${ws.project.words('Rename, merge or split')}</button>` : ''}${kept ? '' : memoButtonHtml([about], ws.memosAbout(about))}</div>
    ${keptBeside.length ? `<p class="small codeWhere">Compared with <span data-own>${keptBeside.map((other) => `“${esc(other)}”`).join(', ')}</span>, kept both</p>` : ''}
    ${picked.length === 1 ? ws.project.words('<p class="small codeWhere">Press another code to compare the two.</p>') : ''}
    <div class="focusAnswers" data-least-room="240"><div class="answersRead" data-own>${answersHtml(ws, code, all ? Infinity : SHOWN) || ws.project.words('<p class="small">No answer has this code yet.</p>')}</div>
    ${count > SHOWN ? `<button class="btn small show" id="codeAnswersAll" data-focus="codeAnswersAll" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${count}`}</button>` : ''}</div>
  </section>`;
}

export function wireCodeAnswers(body, ws) {
  $('#keepBoth', body)?.addEventListener('click', () => ws.keepBothCodes(...ws.codesCompared()));
  $('#openTheCode', body)?.addEventListener('click', () => ws.openCodeFromGrouping($('#codeAnswersTitle', body).textContent));
  $('#codeAnswersAll', body)?.addEventListener('click', () => {
    const code = $('#codeAnswersTitle', body).textContent;
    ws.codeReadAll = ws.codeReadAll === code ? null : code;
    ws.focusNext('codeAnswersAll');
    ws.render();
  });
}

// ---- Names and definitions: the answers behind the name being written ----

export function themeAnswersHtml(ws, category) {
  const codes = ws.project.categories.allCodes(category).filter((code) => ws.project.codes.answersWith(code).length);
  return `<h3>Its answers</h3>
    <div class="focusAnswers" data-own>${codes.map((code) => {
    const count = ws.project.codes.answersWith(code).length;
    const all = Boolean(ws.codesShownWhole?.has(code));
    const toggle = count > SHOWN_PER_CODE ? `<button class="btn small show" data-code-whole="${esc(code)}" data-focus="codeWhole-${esc(code)}" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${count}`}</button>` : '';
    return `<h4>${esc(code)}</h4>${answersHtml(ws, code, all ? Infinity : SHOWN_PER_CODE, { quotingFor: category })}${toggle}`;
  }).join('') || ws.project.words`<p class="small">No answer has a code in “${esc(category.name)}” yet.</p>`}</div>`;
}

// Only this panel is drawn again when a code's answers are all shown, so what
// is being typed beside it keeps its focus.
export function wireThemeAnswers(body, ws, category) {
  const panel = $('#themeAnswers', body);
  if (!panel) return;
  panel.addEventListener('click', (event) => {
    const button = event.target.closest('[data-quote-answer]');
    if (button) ws.quoteAnswer(button.dataset.quoteAnswer, button.dataset.quoteCode, category, button.dataset.focus);
    const whole = event.target.closest('[data-code-whole]')?.dataset.codeWhole;
    if (whole) showWhole(whole);
  });
  function showWhole(code) {
    const shown = (ws.codesShownWhole ??= new Set());
    if (!shown.delete(code)) shown.add(code);
    panel.innerHTML = themeAnswersHtml(ws, category);
    $$('[data-code-whole]', panel).find((button) => button.dataset.codeWhole === code)?.focus();
  }
}
