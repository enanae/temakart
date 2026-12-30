// One category read as a whole (plan 10, session 3A, 30 Dec 2026). In grounded
// theory a category is what grows, and its answers were only to be read one
// code at a time, in a narrow column beside the grouping board: nowhere could
// the answers of a whole category be held against each other with its
// definition in view (constant comparison, Glaser and Strauss 1967; Charmaz
// 2014). The places are those of Reviewing themes: the names at the left, the
// answers in the middle, what is written about them at the right.
//
// Of six sketches walked with 18 simulated users and three teachers of
// grounded theory, this one keeps the places of the first choice and the
// comparison nobody refused. There is no "Fits" to press on each answer: a
// category is not a box to sort into, and all three teachers turned it down.
//
// Answers that are pressed stand side by side under the others, as two codes do
// on the board. The first one stays while more are held against it, so what
// was noticed while reading is at hand afterwards (four of four simulated
// students of the first version kept student numbers in their heads and
// scrolled back). There each answer is placed on the category's properties.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { groupWords } from '../../core/methods.js';
import { sameName } from '../../core/names.js';
import { placeOf, hasRange } from '../../core/propertyAnswers.js';
import { memoButtonHtml, memoInViewHtml, memoKey } from '../memoBlock.js';
import { hlStyle } from '../highlight.js';
import { besideThemes, themeColumnHtml, wireThemeColumn } from '../themeColumn.js';
import { definitionHtml, propertiesHtml } from './categoryAspects.js';
import { detailsHtml } from './categoryDetails.js';
import { notYet } from './categoryViews.js';
import { codedWords } from './codeAnswers.js';
import { codesFoldHtml, wireCodesFold } from './codesFold.js';
import { markedHtml } from './parts.js';
import { choiceHtml, endName } from './propertyAnswers.js';

const SHOWN = 60; // answers drawn at once: a category of a large project can have hundreds

const openCategoryOf = (ws) => ws.project.categories.byId(ws.themeInWork) ?? ws.project.categories.ordered()[0];

// The answers with a code in the category or in one under it, in the order
// every list of answers starts in: [{ id, codes }].
function answersIn(ws, category) {
  const names = ws.project.categories.allCodes(category);
  return ws.answersByNumber
    .map(({ id }) => ({ id, codes: ws.project.codes.codesOf(id).filter((code) => names.some((name) => sameName(name, code))) }))
    .filter(({ codes }) => codes.length);
}

// The pressed answers that still have a code in the open category.
const pressedIn = (ws, answers) => (ws.answersPressed ?? []).map((id) => answers.find((answer) => answer.id === id)).filter(Boolean);

// Who gave an answer, and to which question where the answers belong to
// several ("Don't know" could be about the benefits or the drawbacks).
function sourceHtml(ws, id, manyQuestions) {
  const i = ws.indexById.get(id);
  const asked = manyQuestions && ws.corpus.questionLabel(ws.answers[i].question);
  return `${esc(ws.studentName(i))}${asked ? ` <span class="askedOf" data-own>${esc(asked)}</span>` : ''}`;
}

const spansQuestions = (ws, answers) => new Set(answers.map(({ id }) => ws.answers[ws.indexById.get(id)].question)).size > 1;

// ---- the answers ----

const wordsOf = (ws, { id, codes }) => [...new Set(codes.map((code) => codedWords(ws, id, code)))].join(' … ');

// Where the answer was placed on the category's properties, in the person's own words.
function placesOf(ws, category, id) {
  return ws.project.categories.propertiesOf(category).map((property) => {
    const placed = placeOf(ws.project.judgements, category, property, id);
    return placed && `${property.name}${placed.place && hasRange(property) ? `: ${endName(property, placed.place)}` : ''}`;
  }).filter(Boolean);
}

function answerHtml(ws, category, answer, { pressed, manyQuestions }) {
  const places = placesOf(ws, category, answer.id);
  return `<button type="button" class="answerOf" data-press-answer="${esc(answer.id)}" data-focus="pressAnswer-${esc(answer.id)}" aria-pressed="${pressed.includes(answer)}">
    <span class="answerWords" data-own>${esc(wordsOf(ws, answer))}</span>
    <span class="small">${sourceHtml(ws, answer.id, manyQuestions)} · <span data-own>${answer.codes.map(esc).join(', ')}</span></span>${places.length ? `
    <span class="small answerPlaces" data-own>${places.map((place) => `<span>${esc(place)}</span>`).join('')}</span>` : ''}</button>`;
}

function answersHtml(ws, category, answers, { pressed, manyQuestions }) {
  const all = ws.wholeCategory === category.id;
  const more = answers.length > SHOWN ? `<button type="button" class="btn small show" id="wholeCategory" data-focus="wholeCategory" aria-expanded="${all}">${all ? 'Show fewer' : `Show all ${answers.length}`}</button>` : '';
  return `<div class="answersOf" data-arrows role="group" aria-label="${esc(`Answers of ${category.name}`)}">${(all ? answers : answers.slice(0, SHOWN)).map((answer) => answerHtml(ws, category, answer, { pressed, manyQuestions })).join('')}</div>${more}`;
}

// ---- the pressed answers, side by side ----

// Where the answer falls on each property of the category.
function placingHtml(ws, category, id) {
  return ws.project.categories.propertiesOf(category).map((property) => `<div class="placeRow"><span class="small" data-own>${esc(property.name)}</span>${choiceHtml(ws, category, property, id, `${property.id}-${id}`)}</div>`).join('');
}

function pressedHtml(ws, category, { id, codes }, manyQuestions) {
  const answer = ws.answers[ws.indexById.get(id)];
  const student = ws.studentName(ws.indexById.get(id)).toLowerCase();
  const codeHtml = (code) => `<div class="pressedCode"><span class="small" data-own>${esc(code)}</span><button type="button" class="btn small away" data-uncode-answer="${esc(id)}" data-code="${esc(code)}" data-focus="uncodeAnswer-${esc(id)}-${esc(code)}" aria-label="${ws.project.words`Remove code “${esc(code)}”`}">${ws.project.words('Remove code')}</button></div>`;
  return `<div class="pairAnswers" data-pressed="${esc(id)}">
    <p class="small">${sourceHtml(ws, id, manyQuestions)}<button type="button" class="letGo" data-let-go="${esc(id)}" data-focus="letGo-${esc(id)}" aria-label="Close the answer from ${esc(student)}">×</button></p>
    <div data-own>${markedHtml(ws, answer, codes, codes)}</div>
    ${codes.map(codeHtml).join('')}${placingHtml(ws, category, id)}</div>`;
}

function pressedAnswersHtml(ws, category, pressed, manyQuestions) {
  if (!pressed.length) return '';
  const subjects = [...pressed.map(({ id }) => ({ kind: 'answer', ref: id })), { kind: 'category', ref: category.id }];
  return `<section class="pressedAnswers" aria-label="Pressed answers">
    <div class="pressedRow" data-list-key="pressed-${category.id}">${pressed.map((answer) => pressedHtml(ws, category, answer, manyQuestions)).join('')}${pressed.length === 1 ? '<p class="small">Press another answer to compare the two.</p>' : ''}</div>
    <div class="nav">${memoButtonHtml(subjects, ws.project.memos.aboutAll(subjects))}${pressed.length > 2 ? `<span class="small">${pressed.length} answers pressed</span>` : ''}</div>
  </section>`;
}

// ---- what is written about the category ----

// The questions a memo on a category answers (Charmaz 2014: what is
// happening here, and how categories compare).
const CATEGORY_MEMO = { heading: 'Memo', prompt: 'What is happening here? How does it compare with the other categories?' };

function memoHtml(ws, category) {
  const about = { kind: 'category', ref: category.id };
  return memoInViewHtml(about, ws.memosAbout(about), ws.memoDrafts[memoKey(about)] ?? '', CATEGORY_MEMO);
}

function asideHtml(ws, category) {
  const parts = [memoHtml(ws, category), propertiesHtml(ws, category)];
  if (ws.project.method.kind === 'straussian') parts.reverse(); // properties and dimensions are what open coding looks for (Strauss and Corbin 1998)
  return `<div class="cat reviewAside" style="${hlStyle(category.colour)}">
    <div class="name"><input class="catName" value="${esc(category.name)}" data-rename="${category.id}" data-focus="rename-${category.id}" aria-label="Category" autocomplete="off"></div>
    ${definitionHtml(ws, category)}
    ${parts.join('')}
    ${detailsHtml(ws, category, codesFoldHtml(ws, ws.project.categories.allCodes(category)))}
  </div>`;
}

export function eachCategoryHead(ws) {
  const category = openCategoryOf(ws);
  return category ? `<h2 class="toolHead">${plural(answersIn(ws, category).length, 'answer')}<span class="srOnly"> of ${esc(category.name)}</span></h2>` : '';
}

export function eachCategoryHtml(ws) {
  const { categories, method } = ws.project;
  const category = openCategoryOf(ws);
  if (!category) return notYet(ws, 'Here you read all answers of one category together.');
  ws.themeInWork = category.id;
  const answers = answersIn(ws, category);
  const pressed = pressedIn(ws, answers);
  const manyQuestions = spansQuestions(ws, answers);
  const names = categories.ordered().map((c) => ({ id: c.id, nameHtml: esc(c.name), colour: c.colour, depth: categories.depthOf(c), left: 0 }));
  const middle = `<div class="wholeCategory" data-list-key="whole-${category.id}">${answers.length ? answersHtml(ws, category, answers, { pressed, manyQuestions }) : ws.project.words('<p class="small">No answer has its codes yet.</p>')}${pressedAnswersHtml(ws, category, pressed, manyQuestions)}</div>`;
  return besideThemes(themeColumnHtml(names, { label: groupWords(method).Many, openId: category.id }), `<div class="reviewSplit">${middle}${asideHtml(ws, category)}</div>`)
    + '<p data-help="Each category">The answers of all codes in the category, together. Press the ones you want to hold against each other: they stay side by side at the bottom while you read on. There you can place each on the properties of the category, write a memo about them, or remove the code from one that does not belong.</p>';
}

export function wireEachCategory(body, ws) {
  const list = $('.wholeCategory', body);
  if (!list) return;
  const category = openCategoryOf(ws);
  wireThemeColumn(body, (id, focus) => { ws.saveMemoDrafts(); ws.themeInWork = id; ws.answersPressed = []; ws.focusNext(focus); ws.render(); });
  wireCodesFold(body, ws);
  for (const button of $$('[data-press-answer]', list)) button.onclick = () => ws.pressAnswer(button.dataset.pressAnswer);
  for (const button of $$('[data-uncode-answer]', list)) button.onclick = () => ws.uncodeAnswerOf(category, button.dataset.uncodeAnswer, button.dataset.code);
  $('#wholeCategory', list)?.addEventListener('click', () => {
    ws.wholeCategory = ws.wholeCategory === category.id ? null : category.id;
    ws.focusNext('wholeCategory');
    ws.render();
  });
  for (const button of $$('[data-let-go]', list)) button.onclick = () => ws.pressAnswer(button.dataset.letGo);
  // The first one pressed stays at the left (theme-list.css), the last one comes beside it.
  const row = $('.pressedRow', list);
  if (row) row.scrollLeft = row.scrollWidth;
}
