// Reviewing themes, Braun and Clarke's phase 4.
// Design round 5 (option A) set the two levels; the guidelines round of
// 8 Dec 2026 (double diamond, round 2 lock, direction 1) lays level 1 out
// as columns, one per theme, because the job of this step is to compare
// themes with each other (Tufte: small multiples; Gestalt: common region).
// Backlog 7.8 (28 Dec 2026): the names stand in the column every theme step
// shares (themeColumn.js), the answers of the open one beside them, and what
// is written about it beside those, so all three are in one view.
// The theme in focus shows its answers in boxes of ten (plan 5, week 2). An answer
// is kept with Fits, taken out with Doesn't fit (week 6), and it
// moves to another theme by dragging it to that column or pressing the
// column's number (Shneiderman: direct manipulation). This retired the
// "Theme" dropdown, Next theme and the Move dropdown on every answer.
// Level 2, the themes against the whole dataset, is the step's second view
// (wholeDataset.js).
import { rulesFor } from '../../core/kindRules.js';
import { ROLES } from '../../core/judgements.js';
import { hlName, hlStyle, codeTint, codeTintWords } from '../highlight.js';
import { $, $$, esc } from '../dom.js';
import { cueMotion } from '../motion.js';
import { wireBoard, travelFrom } from '../board.js';
import { keyHandler } from '../keys.js';
import { readBaseHtml } from '../readBase.js';
import { plural } from '../plural.js';

const num = (n) => n.toLocaleString('en-GB');
import { markedHtml } from './parts.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { groupWords } from '../../core/methods.js';
import { memoBlockHtml } from '../memoBlock.js';
import { besideThemes, themeColumnHtml, wireThemeColumn } from '../themeColumn.js';
import { placesAccounts } from '../../core/accounts.js';
import { ITEM, partProgress } from '../../core/parts.js';
import { partStripHtml, partFootHtml, wireParts, openPartOf, setOpenPart } from '../partStrip.js';
import { wholeThemeHtml, wireWholeTheme } from './wholeTheme.js';
import { codesFoldHtml, wireCodesFold } from './codesFold.js';
import { wholeDatasetHtml, wireWholeDataset } from './wholeDataset.js';
import { renderAccountsBoard } from './accountsBoard.js';

const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();

// The answers coded with a theme (its codes and those of themes under it),
// in reading order, each with the theme's codes it has.
export function answersOf(ws, category) {
  const codes = ws.project.categories.allCodes(category);
  return ws.order.map((i) => ws.answers[i].id).flatMap((id) => {
    const own = ws.project.codes.codesOf(id).filter((c) => codes.some((k) => sameName(k, c)));
    return own.length ? [{ id, codes: own }] : [];
  });
}

// Method review RTA-06: in reflexive thematic analysis a theme is reviewed
// by reading its extracts as a whole (Braun and Clarke 2021), so no count
// of answers checked is kept; Fits stays as a way to clear the column.
const wholeReading = (method) => method?.id === 'ta' && method.kind === 'reflexive';

// The themes, in the order they have in every other step.
export function reviewThings(ws) {
  const { project } = ws;
  const whole = wholeReading(project.method);
  return project.categories.top.map((category) => {
    const total = answersOf(ws, category).length;
    const checked = Math.min(total, project.checkedIn(category.id).size);
    // Student counts follow the project's Student counts setting (plan 4, week 3).
    const students = project.countsShown() ? num(ws.categoryStudents(category).size) : '';
    const spoken = [whole ? '' : `${checked} of ${plural(total, 'answer')} checked`, students && plural(ws.categoryStudents(category).size, 'student')].filter(Boolean).join(', ');
    return { id: category.id, checked, total, left: whole ? 0 : total - checked, nameHtml: esc(category.name), count: students, spoken, share: whole ? null : [checked, total], colour: category.colour };
  });
}

// Braun and Clarke's two levels, one view each (segmented control, Apple HIG:
// closely related views of the same things).
const EACH = 'each';
const WHOLE = 'whole';
function headHtml(ws, g) {
  const at = ws.reviewView === WHOLE ? WHOLE : EACH;
  const view = (id, label) => `<button class="${id === at ? 'on' : ''}" data-review-view="${id}" data-focus="reviewView-${id}" aria-pressed="${id === at}">${label}</button>`;
  return `<div class="cmpTop"><div><h2 class="toolHead">Reviewing ${g.many}</h2></div>
    <div class="seg" role="group" data-arrows aria-label="View">${view(EACH, `Each ${g.one}`)}${view(WHOLE, 'Against the whole dataset')}</div></div>`;
}

function wireViews(body, ws) {
  for (const button of $$('[data-review-view]', body)) button.onclick = () => { ws.reviewView = button.dataset.reviewView; ws.focusNext(button.dataset.focus); ws.render(); };
}

function renderWhole(body, ws, g) {
  body.innerHTML = `<div class="focusedStep reviewStep">${headHtml(ws, g)}${wholeDatasetHtml(ws)}</div>`;
  wireViews(body, ws);
  wireWholeDataset(body, ws);
}

function memoHtml(ws, theme) {
  const about = { kind: 'category', ref: theme.id };
  return `<section class="box reviewMemo" aria-labelledby="reviewMemoTitle">
      <h3 id="reviewMemoTitle" class="srOnly">Memo on ${esc(theme.name)}</h3>
      ${memoBlockHtml(about, ws.memosAbout(about), ws.memoWriting, { heading: `Memo: does “${theme.name}” hold together?` })}
    </section>`;
}

const openThemeOf = (ws) => {
  const book = ws.project.categories;
  const open = book.byId(ws.themeInWork);
  return open ? book.topOf(open) : book.top[0];
};

// What is written about the open theme, beside its answers.
const asideHtml = (ws, theme) => (wholeReading(ws.project.method) ? wholeThemeHtml(ws, theme)
  : `<div class="reviewAside" style="${hlStyle(theme.colour)}"><h3>${hlName(theme)}</h3>${codesFoldHtml(ws, ws.project.categories.allCodes(theme))}${memoHtml(ws, theme)}</div>`);

export function renderReviewTab(body, ws) {
  const { project } = ws;
  // Design round 57: where the kind judges whole students, place whole accounts here.
  if (placesAccounts(project.method)) { renderAccountsBoard(body, ws); return; }
  const book = project.categories;
  const g = groupWords(project.method);
  const themes = book.top;
  if (!themes.length) {
    // Design round 24: say what the step needs and offer the step that makes it.
    body.innerHTML = `<h2 class="toolHead">Reviewing ${g.many}</h2>${ws.project.countsShown() ? readBaseHtml(ws) : ''}${readyLineHtml(ws, `Reviewing checks each of your ${g.many} against its coded answers. You have no ${g.many} yet.`)}`;
    wireReadyLine(body, ws);
    return;
  }
  if (ws.reviewView === WHOLE) { renderWhole(body, ws, g); return; }
  const theme = openThemeOf(ws);
  ws.themeInWork = theme.id;
  // An answer checked on this visit stays where it was, marked, so that
  // nothing moves under the pointer and the decision can be looked at
  // again (layout stability, 8 Dec).
  if (!body.querySelector('.reviewBoard')) ws.reviewKept = new Map();
  body.innerHTML = `<div class="focusedStep reviewStep">
    ${headHtml(ws, g)}${ws.project.countsShown() ? readBaseHtml(ws) : ''}
    <p data-help="">${ws.project.method?.id === 'ta' ? 'Braun and Clarke’s phase 4. ' : ''}First check that the answers of each ${g.one} fit together, then check the ${g.many} against every answer opened for coding. Press a ${g.one} to check its answers; every ${g.one} stays in view beside them, to move an answer to. Keep an answer with Fits, remove it from the ${g.one} with Doesn’t fit (its codes stay in the codebook), or move the answer to another ${g.one} by dragging it to its name.</p>
    <p class="keyLine small">Keys on an answer: Y fits, N doesn’t fit (removes the codes of this ${g.one} from the answer), ${allowsBorderline(ws) ? 'B borderline, ' : ''}1 to ${Math.min(9, themes.length)} moves it to that ${g.one}.</p>
    ${besideThemes(themeColumnHtml(reviewThings(ws), { label: g.Many, marks: wholeReading(project.method) ? '' : 'Checked', openId: theme.id, keys: 9 }), `<div class="reviewSplit">${panelHtml(ws, theme)}${asideHtml(ws, theme)}</div>`)}
  </div>`;
  wireViews(body, ws);
  wire(body, ws, themes);
  wireWholeTheme(body, ws, theme);
  wireCodesFold(body, ws);
}

function reviewedIn(ws, theme) {
  const { project } = ws;
  const answers = answersOf(ws, theme);
  const checked = project.checkedIn(theme.id);
  const borderline = new Set(project.borderlineOf(theme.id));
  // An answer whose last code of this theme was taken off on this visit
  // keeps its place, marked, until the next visit (stillness).
  const had = new Map(answers.map((a) => [a.id, a]));
  const decisionOn = ({ id }) => ws.reviewKept.get(`${theme.id}|${id}`)
    ?? (checked.has(id) ? (borderline.has(id) ? 'borderline' : 'fits') : null);
  // In one order that does not follow the work, so a box holds the same answers every time.
  const listed = ws.answersByNumber.map((a) => a.id)
    .filter((id) => had.has(id) || ws.reviewKept.get(`${theme.id}|${id}`) === 'out')
    .map((id) => had.get(id) ?? { id, codes: [] })
    .map((a) => ({ ...a, decision: decisionOn(a) }));
  return { total: answers.length, checked: answers.filter((a) => checked.has(a.id)).length, listed };
}

const partKey = (theme) => `review:${theme.id}`;

// Reflexive thematic analysis reads a theme's answers as a whole (Braun and
// Clarke 2021), so the boxes say where you are and never how many are done.
function partViewOf(ws, theme, listed) {
  const states = listed.map((a) => (a.decision ? ITEM.DONE : ITEM.LEFT));
  return { unit: 'answer', verb: wholeReading(ws.project.method) ? '' : 'checked', states, at: openPartOf(ws, partKey(theme), states) };
}

// What else is known of the open theme's answers, on the line that counts them.
const factsOf = (ws, theme) => [
  ws.project.countsShown() ? ws.ofStudents(ws.categoryStudents(theme).size) : '',
  allowsBorderline(ws) ? `${ws.project.borderlineOf(theme.id).length} borderline` : '',
  ws.categoryQuestions(theme),
].filter(Boolean);

function panelHtml(ws, theme) {
  const { listed } = reviewedIn(ws, theme);
  const view = partViewOf(ws, theme, listed);
  const { from, to } = partProgress(view.states, view.at);
  const beside = factsOf(ws, theme).map((fact) => `<span>${fact}</span>`).join('');
  const moving = ws.reviewMoving ? movingHtml(ws, ws.project.categories.byId(ws.reviewMoving.to), ws.reviewMoving) : '';
  return `<section class="reviewPanel" data-col="${theme.id}" style="${hlStyle(theme.colour)}" aria-label="${esc(`Answers of ${theme.name}`)}">
    ${moving}
    ${listed.length ? `${partStripHtml(view, { beside })}<ol class="reviewList">${listed.slice(from, to).map((a, k) => cardHtml(ws, theme, a, k)).join('')}</ol>${partFootHtml(view)}`
      : '<p class="small reviewDone">No answers yet.</p>'}
  </section>`;
}

// A drop on a theme with more than one code asks which code the answer's
// code joins, in the column's own head.
function movingHtml(ws, theme, moving) {
  const codes = ws.project.categories.allCodes(theme);
  return `<div class="reviewChoose" role="group" aria-label="Choose the code it moves to">
    <span class="small">Move ${esc(ws.studentName(ws.indexById.get(moving.answerId)))}’s answer to</span>${codes.map((c, k) => `<button class="btn small" data-move-to="${esc(c)}" data-focus="moveTo-${k}">${esc(c)}</button>`).join('')}
    <button class="btn small" data-move-cancel data-focus="moveCancel">Cancel</button></div>`;
}

// Design round 57: Marton (1986) keeps borderline answers aside.
const allowsBorderline = (ws) => rulesFor(ws.project).roles.includes(ROLES.BORDERLINE);

// kept: what was decided on it ('fits', 'borderline' or 'out'); the card
// stays with its buttons, the chosen one marked (stillness). An answer kept
// earlier can still be removed with Doesn't fit. The choices are one Tab
// stop, so ten answers are twenty presses of Tab at most.
function cardHtml(ws, theme, { id, codes, decision: kept }, k) {
  const i = ws.indexById.get(id);
  const tags = kept === 'out' ? `<span class="small">Not in this ${groupWords(ws.project.method).one} any more</span>` : codes.map((code) => `<span class="code"${codeTint(ws.project.categories, code)}>${esc(code)}${codeTintWords(ws.project.categories, code)}${ws.project.codes.onWhole(id, code) ? '' : '<span class="small"> (part)</span>'}</span>`).join('');
  return `<li class="reviewCard answerCard${kept ? ' decided' : ''}" tabindex="0" draggable="${kept !== 'out'}" data-answer="${esc(id)}" data-theme="${theme.id}" data-focus="card-${theme.id}-${k}" aria-label="${esc(`Answer from ${ws.studentName(i)}`)}">
    <p class="small">${ws.answerSourceHtml(i)}</p>
    <p class="quote" data-own>${markedHtml(ws, ws.answers[i], ws.project.categories.allCodes(theme))}</p>
    <span class="reviewTags">${tags}</span><span class="reviewActs" role="group" data-arrows aria-label="Does the answer fit?">${kept === 'out' ? '' : kept
      ? `<button class="btn small${kept === 'fits' ? ' on' : ''}" disabled aria-pressed="${kept === 'fits'}" data-focus="fits-${theme.id}-${k}" aria-keyshortcuts="Y">Fits <kbd class="keyHint" aria-hidden="true">Y</kbd></button>${notFitHtml(theme, id, k)}${allowsBorderline(ws) ? `<button class="btn small${kept === 'borderline' ? ' on' : ''}" disabled aria-pressed="${kept === 'borderline'}" data-focus="border-${theme.id}-${k}" aria-keyshortcuts="B">Borderline <kbd class="keyHint" aria-hidden="true">B</kbd></button>` : ''}`
      : `<button class="btn small" data-fits="${esc(id)}" data-focus="fits-${theme.id}-${k}" aria-keyshortcuts="Y">Fits <kbd class="keyHint" aria-hidden="true">Y</kbd></button>${notFitHtml(theme, id, k)}${allowsBorderline(ws) ? `<button class="btn small" data-borderline="${esc(id)}" data-focus="border-${theme.id}-${k}" aria-keyshortcuts="B">Borderline <kbd class="keyHint" aria-hidden="true">B</kbd></button>` : ''}`}</span></li>`;
}

const notFitHtml = (theme, id, k) => `<button class="btn small" data-not-fit="${esc(id)}" data-focus="notfit-${theme.id}-${k}" aria-keyshortcuts="N">Doesn’t fit <kbd class="keyHint" aria-hidden="true">N</kbd></button>`;

// Moves an answer's codes of one theme to another theme: at once when that
// theme has one code, else its column asks which code.
// how: 'hand' (dropped or pressed where it lands) or 'key' (digit keys).
function moveTo(ws, from, answerId, to, how = 'key') {
  const { project } = ws;
  const book = project.categories;
  if (from.id === to.id) return;
  const codes = book.allCodes(to);
  if (!codes.length) { ws.say(`“${to.name}” has no code to move to.`); return; }
  if (codes.length === 1) { finishMove(ws, from, answerId, codes[0], how); return; }
  ws.reviewMoving = { from: from.id, answerId, to: to.id, how };
  ws.focusNext('moveTo-0');
  ws.render();
}

function finishMove(ws, from, answerId, code, how = 'key') {
  const { project } = ws;
  const label = ws.studentName(ws.indexById.get(answerId));
  const own = answersOf(ws, from).find((a) => a.id === answerId)?.codes ?? [];
  let target = code;
  for (const c of own) target = project.reviewMove(from, answerId, c, code, label);
  ws.reviewMoving = null;
  // Lane D: moved with a key, the answer travels from its old column to the
  // new one; dropped or pressed there (round 67), it is only marked there.
  // It is marked at the theme's name in the column.
  const card = document.querySelector(`.reviewCard[data-answer="${CSS.escape(answerId)}"][data-theme="${CSS.escape(from.id)}"]`);
  let to = project.categories.categoryOf(target);
  while (to?.parent) to = project.categories.byId(to.parent);
  to = to?.id;
  if (to) cueMotion(`.columnTheme[data-col="${CSS.escape(to)}"] .btn`, { from: travelFrom(how, card) });
  ws.changed();
  ws.say(`Moved the answer to “${target}”.`);
}

// After a decision the answer leaves its column; focus goes to the same
// place in the column, which is now the next answer.
function wire(body, ws, themes) {
  const { project } = ws;
  const book = project.categories;
  const label = (id) => ws.studentName(ws.indexById.get(id));
  const themeOf = (el) => book.byId(el.closest('[data-col]').dataset.col);
  const done = (focus, said) => { ws.focusNext(focus); ws.changed(); ws.say(said); };
  // A decided answer stays in place, marked; focus goes on to the next
  // answer below it.
  const keep = (card, decision, said) => {
    ws.reviewKept.set(`${card.dataset.theme}|${card.dataset.answer}`, decision);
    const next = card.nextElementSibling?.querySelector('[data-fits]') ? card.nextElementSibling : null;
    const atEnd = !card.nextElementSibling && $('#partNext', body);
    done(next?.dataset.focus ?? (atEnd ? 'partNext' : card.dataset.focus), said);
  };
  const fits = (card) => {
    const theme = themeOf(card);
    project.reviewFits(theme, card.dataset.answer, label(card.dataset.answer));
    keep(card, 'fits', 'Kept: it fits.');
  };
  for (const button of $$('[data-fits]', body)) button.onclick = () => fits(button.closest('.reviewCard'));
  const borderline = (card) => {
    project.reviewBorderline(themeOf(card), card.dataset.answer, label(card.dataset.answer));
    keep(card, 'borderline', 'Kept aside as borderline.');
  };
  for (const button of $$('[data-borderline]', body)) button.onclick = () => borderline(button.closest('.reviewCard'));
  // Week 6 (inspection cause 5): the answer does not fit the theme, so the
  // theme's codes come off it; the codes stay in the codebook. One button
  // beside Fits replaced an × on each code tag, which read as deleting the
  // code (cognitive walkthrough B-F9).
  const notFit = (card) => {
    const theme = themeOf(card);
    const own = answersOf(ws, theme).find((a) => a.id === card.dataset.answer)?.codes ?? [];
    project.reviewNotFit(theme, card.dataset.answer, own, label(card.dataset.answer));
    keep(card, 'out', `Not in “${theme.name}” any more. Its codes stay in the codebook.`);
  };
  for (const button of $$('[data-not-fit]', body)) button.onclick = () => notFit(button.closest('.reviewCard'));
  const focusTheme = openThemeOf(ws);
  wireParts(body, partViewOf(ws, focusTheme, reviewedIn(ws, focusTheme).listed), (at) => {
    setOpenPart(ws, partKey(focusTheme), at);
    ws.focusNext(`card-${focusTheme.id}-0`);
    ws.render();
  });
  wireThemeColumn(body, (id, focus) => { ws.themeInWork = id; ws.focusNext(focus); ws.render(); });
  const moving = ws.reviewMoving;
  if (moving) {
    for (const button of $$('[data-move-to]', body)) button.onclick = () => finishMove(ws, book.byId(moving.from), moving.answerId, button.dataset.moveTo, moving.how);
    const cancel = () => { ws.reviewMoving = null; ws.render(); };
    $('[data-move-cancel]', body)?.addEventListener('click', cancel);
    $('.reviewChoose', body)?.addEventListener('keydown', (event) => { if (event.key === 'Escape') { event.preventDefault(); cancel(); } });
  }
  // Cards: keys and dragging.
  for (const card of $$('.reviewCard', body)) {
    // Round 76: Y fits, as on every screen that asks whether something fits.
    const keys = keyHandler({
      yes: () => fits(card),
      no: () => (card.querySelector('[data-not-fit]') ? notFit(card) : false),
      borderline: () => (allowsBorderline(ws) ? borderline(card) : false),
      choice: (_, n) => {
        if (n > Math.min(9, themes.length)) return false;
        ws.focusNext(card.dataset.focus);
        moveTo(ws, themeOf(card), card.dataset.answer, themes[n - 1]);
      },
    });
    card.onkeydown = (event) => {
      if (event.target !== card) return;
      const decided = card.classList.contains('decided');
      if (!decided || /^[n1-9]$/i.test(event.key)) keys(event);
    };
  }
  // Round 67: drag, press or Space to pick up; one board behaviour.
  wireBoard(body, {
    cards: '.reviewCard[draggable="true"]',
    cols: '.reviewCol[data-col]',
    colId: (col) => col.dataset.col,
    fromId: (card) => card?.dataset.theme,
    nameOf: (col) => book.byId(col.dataset.col).name,
    nameButton: '[data-theme-in]',
    put: (card, to, how) => { ws.focusNext(card.dataset.focus); moveTo(ws, themeOf(card), card.dataset.answer, book.byId(to), how); },
    say: (text) => ws.say(text),
  });
}
