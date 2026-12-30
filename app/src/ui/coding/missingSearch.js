// What a category still lacks, looked for in every answer that is not in it
// (plan 10, session 3B, 30 Dec 2026). With all answers opened, the app offered
// only the category's own answers over again: four of four simulated students
// then looked for the search in another step, typed the question there once
// more, and had to carry what they found back. Here the question they have just
// written is the search, together with what the category's answers say, and an
// answer that is found gets its code and its place on a property where it stands
// (theoretical sampling in material already collected, Corbin and Strauss 2015).
// It can be searched for in other words without touching the memo (two of four
// simulated students lost theirs by rewording the search in its field).
// ws.missingSearch: { categoryId, text, state, order, near, shown, among, error }.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { codingWords } from '../../core/methods.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { answerLine } from './codebookTab.js';
import { answersLike, comparingWords } from './similarSentences.js';
import { searchFormHtml, wireSearchForm } from './answerSearch.js';
import { choiceHtml } from './propertyAnswers.js';
import { pressHtml } from './readCode/codesToApply.js';
import { wireOwnCode } from './readCode/ownCode.js';

const PAGE = 10; // found answers drawn at once
const MOST_LISTED = 20;
const MOST_CODES = 3; // codes of the category to press on each answer; the others can be typed

export const canSearchFor = (ws) => Boolean(ws.readOne) && ws.hasMeaning;

const listOf = (ws, category) => (ws.missingSearch?.categoryId === category.id ? ws.missingSearch : null);
// Once searched, the words are changed over the list (searchFormHtml).
export const isSearched = (ws, category) => Boolean(listOf(ws, category));
const indexesOf = (ws, category) => ws.answersOfCategory(category).map((id) => ws.indexById.get(id));

export async function searchForMissing(ws, category, text = ws.project.missingIn(category)) {
  const inside = new Set(indexesOf(ws, category));
  const setAside = ws.nonAnswerIndexes();
  const mayFind = (i) => !inside.has(i) && !setAside.has(i) && ws.inSample(ws.answers[i].personId);
  const search = { categoryId: category.id, text, state: 'reading', order: [], near: new Map(), shown: PAGE, among: ws.answers.filter((_, i) => mayFind(i)).length };
  ws.missingSearch = search;
  ws.render();
  const isOpen = () => ws.missingSearch === search && ws.tab === 'saturation';
  const onProgress = (share) => { const line = isOpen() && $('#missingWait', ws.container); if (line) line.textContent = comparingWords(share); };
  try {
    const definition = await ws.readOne(text, () => ws.say('Starting the embedding model for the search.'));
    const { order, near } = await answersLike(ws, [...inside], { definition, mayFind, onProgress });
    Object.assign(search, { state: 'ready', order: order.slice(0, MOST_LISTED), near });
    ws.project.noteSearchedFor(category, search.order.length, text);
    ws.save();
  } catch (error) {
    Object.assign(search, { state: 'failed', error: error?.message ?? String(error) });
  }
  if (!isOpen()) return;
  ws.render();
  ws.say(`${plural(search.order.length, 'answer')} listed, most similar first.`);
}

// ---- beside the question: the category's answers, then those that were found ----

// Where the answer falls on each property.
const placesHtml = (ws, category, id, key) => ws.project.categories.propertiesOf(category).map((property) => `<div class="placeRow"><span class="small" data-own>${esc(property.name)}</span>${choiceHtml(ws, category, property, id, `${key}-${property.id}`)}</div>`).join('');

function ownAnswersHtml(ws, category) {
  const codes = ws.project.categories.allCodes(category);
  const ids = ws.answersOfCategory(category);
  const lineOf = (id) => {
    const { html, who } = answerLine(ws, id, codes.find((code) => ws.project.codes.hasCode(id, code)));
    return `<li class="studentAnswer"><span class="t" data-own>${html}</span> <small>${who}</small></li>`;
  };
  return `<h4>${plural(ids.length, 'answer')} in it now</h4>
    <div class="foundAnswers" data-least-room="400" data-list-key="own|${category.id}"><ol>${ids.map(lineOf).join('')}</ol></div>`;
}

function codingHtml(ws, category, i, k) {
  const { id } = ws.answers[i];
  const codes = ws.project.categories.allCodes(category);
  const has = codes.filter((code) => ws.project.codes.hasCode(id, code));
  const others = codes.filter((code) => !has.includes(code)).slice(0, Math.max(0, MOST_CODES - has.length));
  const ownCode = ws.codingMissing === i
    ? `<form class="newTheme codeHere" data-code-missing="${i}"><input class="field" data-focus="missing-${k}-own" placeholder="${esc(codingWords(ws.project.method, 'readCode').field)}" aria-label="Code for ${esc(ws.studentName(i).toLowerCase())}" autocomplete="off" enterkeyhint="done"><button class="btn small make" type="submit">Apply code</button><p class="formError" role="alert"></p></form>`
    : `<button type="button" class="btn small" data-own-code="${i}" data-focus="missing-${k}-new">New code</button>`;
  const places = has.length ? placesHtml(ws, category, id, `missing-${k}`) : '';
  return `<div class="applyCodes">${[...has, ...others].map((code, n) => pressHtml(ws, i, code, `missing-${k}-${n}`)).join('')}${ownCode}</div>${places}`;
}

function foundHtml(ws, category, search, i, k) {
  const answer = ws.answers[i];
  const text = shownHtml(ws.project, answer, partsDecorator(ws, answer, { open: null, sentences: false, near: search.near.get(i) ?? null }));
  return `<li class="studentAnswer"><span class="t" data-own>${text}</span> <small>${ws.answerSourceHtml(i)}</small>${codingHtml(ws, category, i, k)}</li>`;
}

function foundAnswersHtml(ws, category, search) {
  if (search.state === 'reading') return `<p class="small" id="missingWait" role="status">${comparingWords(0)}</p>`;
  if (search.state === 'failed') return `<p class="small" role="alert">The search stopped: ${esc(search.error)}. Press Search to try again.</p>`;
  if (!search.order.length) return '<p class="small">No answers to search.</p>';
  const left = search.order.length - search.shown;
  const more = left > 0 ? `<button type="button" class="btn small show" id="moreMissing" data-focus="moreMissing">Show ${left} more</button>` : '';
  return `<p class="small">The ${search.order.length} most similar, among ${plural(search.among, 'other answer')}. Some will not fit, and others that fit may not be listed.</p>
    <div class="foundAnswers" data-least-room="400" data-list-key="missing|${category.id}|${esc(search.text)}"><ol>${search.order.slice(0, search.shown).map((i, k) => foundHtml(ws, category, search, i, k)).join('')}</ol>${more}</div>`;
}

export function besideMissingHtml(ws, category) {
  const search = listOf(ws, category);
  return search ? `${searchFormHtml(search.text)}${foundAnswersHtml(ws, category, search)}` : ownAnswersHtml(ws, category);
}

const foundAs = (category) => `an answer found for what is missing in “${category.name}”`;

// The code goes into the category with the answer: it was looked for there.
function codeFor(ws, category, i, name) {
  const code = ws.codeFound(i, name, foundAs(category));
  if (code === null) return null;
  if (!ws.project.categories.categoryOf(code)) ws.project.categories.move(code, category.id);
  ws.project.noteAddedTo(category, ws.answers[i].id);
  ws.codingMissing = null;
  return code;
}

export function wireMissingSearch(body, ws, category) {
  const redraw = (focus) => {
    ws.focusNext(focus);
    ws.changed();
    // Its place on a property comes under the code, and is seen without scrolling.
    ws.container.querySelector(`[data-focus="${CSS.escape(focus)}"]`)?.closest('li')?.scrollIntoView?.({ block: 'nearest' });
  };
  wireSearchForm(body, (text) => searchForMissing(ws, category, text));
  for (const button of $$('[data-apply]', body)) button.onclick = () => {
    const i = Number(button.dataset.apply);
    const { code, focus } = button.dataset;
    if (button.getAttribute('aria-pressed') === 'true') { ws.removeFound(i, code, focus, foundAs(category)); return; }
    codeFor(ws, category, i, code);
    redraw(focus);
    ws.say(`Coded “${code}”.`);
  };
  for (const button of $$('[data-own-code]', body)) button.onclick = () => {
    ws.codingMissing = Number(button.dataset.ownCode);
    ws.focusNext(button.dataset.focus.replace(/new$/, 'own'));
    ws.render();
  };
  const form = $('[data-code-missing]', body);
  if (form) {
    const index = Number(form.dataset.codeMissing);
    const field = $('.field', form);
    wireOwnCode(ws, { form, field, error: $('.formError', form), index, apply: (name) => codeFor(ws, category, index, name), done: () => redraw(field.dataset.focus.replace(/own$/, '0')) });
  }
  $('#moreMissing', body)?.addEventListener('click', () => {
    const search = listOf(ws, category);
    ws.focusNext(`missing-${search.shown}-0`);
    search.shown = search.order.length;
    ws.render();
  });
}
