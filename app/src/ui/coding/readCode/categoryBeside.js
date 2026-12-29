// The category an answer is read for, beside that answer (29 Dec 2026). In
// grounded theory it is the category that grows, and each new answer is
// compared with what it says so far (constant comparison, Glaser and Strauss
// 1967). Its properties, memo and question stood on three other steps, and 4
// of 4 simulated students kept them in their heads (external cognition, Zhang
// and Norman 1994). It opens by itself while the answers chosen for a category
// are read, and from its heading in Your codes.
//
// There is no "nothing new" to press: asked at every answer it becomes a habit
// that looks like saturation (7 of 19 simulated users, and Glaser's side of
// three simulated experts). What is new shows by being written down.
import { $, $$, esc } from '../../dom.js';
import { plural } from '../../plural.js';
import { keepAnswer } from '../../keepDraft.js';
import { hlName } from '../../highlight.js';
import { groupWords, propertiesLabel } from '../../../core/methods.js';
import { SAMPLE } from '../../../core/theoreticalSampling.js';
import { continueMemoHtml, memoButtonHtml, wholeMemoHtml } from '../../memoBlock.js';
import { wholeMemos } from '../../../core/memos.js';
import { answerLine } from '../codebookTab.js';
import { choiceHtml, wirePlaces } from '../propertyAnswers.js';
import { wireProperties } from '../categoryAspects.js';
import { keepTyped } from '../../typedFields.js';
import { PLACES, hasRange } from '../../../core/propertyAnswers.js';

const EARLIER = 5; // answers shown before "Show all"

// Methods whose categories have properties; elsewhere a theme's heading in the
// list stays a heading.
export const opensCategories = (ws) => Boolean(propertiesLabel(ws.project.method));

// The category the answers are read for just now, or null.
function sampledCategory({ project }) {
  return project.codingPattern === SAMPLE ? project.categories.byId(project.codingSample?.categoryId) ?? null : null;
}

// The category open beside the answer, or null. One that was closed stays
// closed until another sample is chosen or its heading is pressed.
export function besideCategory(ws) {
  if (!opensCategories(ws)) return null;
  const opened = ws.besideCategory && ws.project.categories.byId(ws.besideCategory);
  const sampled = sampledCategory(ws);
  return opened || (sampled && ws.closedCategory !== sampled.id ? sampled : null);
}

export function categoryBesideHtml(ws, category, back) {
  const parts = [memoHtml(ws, category), propertiesHtml(ws, category)];
  if (ws.project.method.kind === 'straussian') parts.reverse(); // properties and dimensions are what open coding looks for (Strauss and Corbin 1998)
  return `<section class="codeBeside categoryBeside" aria-labelledby="besideTitle">
    <button class="btn small back" id="besideBack" data-focus="besideBack"><span aria-hidden="true">←</span> ${back}</button>
    <h2 id="besideTitle" tabindex="-1" data-focus="besideTitle">${hlName(category)}</h2>
    ${sampleHtml(ws, category)}
    <label class="besideField"><b>Definition</b>
      <textarea class="field" data-diff="${category.id}" data-focus="diff-${category.id}" rows="2" placeholder="What this ${groupWords(ws.project.method).one} is, in your words">${esc(category.difference)}</textarea></label>
    ${looseCodesHtml(ws)}
    ${parts.join('')}
    ${earlierHtml(ws, category)}
    ${codesHtml(ws, category)}
  </section>`;
}

// What is looked for, how far the reading has come, and the way back to the
// judgement it is read for.
function sampleHtml(ws, category) {
  if (sampledCategory(ws) !== category) return '';
  const { ids, again } = ws.project.codingSample;
  const known = ids.filter((id) => ws.indexById.has(id));
  const at = known.indexOf(ws.answer(ws.current).id) + 1;
  const read = again ? at : known.filter((id) => ws.project.readAnswers.has(id)).length;
  const missing = ws.project.missingIn(category);
  const step = ws.stepAwayWithTab('saturation');
  return `<div class="besideSample">${missing ? `<p><b>Still missing:</b> <span data-own>${esc(missing)}</span></p>` : ''}
      <div class="nav"><span class="small">${at ? `Answer ${at} of ${known.length}` : plural(known.length, 'answer')} ${again ? 'coded with it' : 'chosen for it'}</span>
      ${step ? `<button class="btn small${read >= known.length ? ' go' : ''}" id="besideJudge" data-focus="besideJudge" title="Opens “${esc(step)}”">Judge saturation</button>` : ''}</div></div>`;
}

const memoHtml = (ws, category) => {
  const about = { kind: 'category', ref: category.id };
  const all = ws.memosAbout(about);
  // The memo worked on last; the button says how many there are. A memo that
  // only says what is missing stands above already, and comes here only to be
  // continued while there is no other (2 of 4 simulated students wrote in it,
  // looking for their own).
  const asked = ws.project.notSaturated[category.id]?.memo;
  const onlyAsks = ({ parts }) => parts.length === 1 && parts[0].id === asked;
  const whole = wholeMemos(all);
  const latest = whole.find((memo) => !onlyAsks(memo)) ?? whole[0];
  const saidAbove = Boolean(latest) && onlyAsks(latest);
  return `<div class="memos"><div class="memoHead"><b>Memos</b>${saidAbove ? continueMemoHtml(latest) : ''}${memoButtonHtml([about], all, { open: false })}</div>${latest && !saidAbove ? `<ul class="memoList"><li>${wholeMemoHtml(latest)}</li></ul>` : ''}</div>`;
};

function propertiesHtml(ws, category) {
  const { method, categories } = ws.project;
  const { id } = ws.answer(ws.current);
  const row = (property, k) => `<div class="besideProperty"><span data-own>${esc(property.name)}</span>
      ${choiceHtml(ws, category, property, id, `beside-${k}`)}
      ${hasRange(property) ? '' : ws.besideRange === property.id ? rangeFieldsHtml(category, property) : `<button class="btn small" data-beside-range="${property.id}" data-focus="besideRange-${property.id}">Add a range</button>`}</div>`;
  return `<div class="besideProperties" role="group" aria-labelledby="besideProperties"><b id="besideProperties">${propertiesLabel(method)}</b>
      ${categories.propertiesOf(category).map(row).join('')}
      <form class="besideNew"><input class="field small" data-prop-beside="${category.id}" data-focus="besideProp-${category.id}" placeholder="New property" aria-label="New property of “${esc(category.name)}”" ${keepTyped(id)} autocomplete="off" enterkeyhint="done"></form>
      <p class="formError" id="propError-${category.id}" role="alert"></p></div>`;
}

// A code made while reading for the category does not belong to it by itself:
// the person says so, here where they see both (2 of 4 simulated students found
// their new codes outside the category later).
const inNoCategory = (ws) => {
  const { codes, categories } = ws.project;
  return categories.loose(codes.codesOf(ws.answer(ws.current).id));
};

const looseCodesHtml = (ws) => inNoCategory(ws).map((code, k) => `<p class="small besideLoose">“<span data-own>${esc(code)}</span>” is in no category yet <button class="btn small" data-move-here="${esc(code)}" data-focus="moveHere-${k}">Move here</button></p>`).join('');

const rangeFieldsHtml = (category, property) => `<div class="besideRange">${['from', 'to'].map((end) => `<input class="field small" value="${esc(property[end])}" data-prop="${property.id}" data-prop-field="${end}" data-cat="${category.id}" data-focus="prop-${property.id}-${end}" placeholder="${end}" aria-label="Range of “${esc(property.name)}” ${end}" autocomplete="off">`).join('')}</div>`;

function codesHtml(ws, category) {
  const codes = ws.project.categories.allCodes(category);
  return codes.length ? `<b>${ws.project.words('Codes')}</b><div class="answerCodes" role="group" aria-label="Codes in ${esc(category.name)}">${codes.map((code) => `<button class="code" data-code-row="${esc(code)}" data-focus="codeRow-${esc(code)}" data-own>${esc(code)}</button>`).join('')}</div>` : '';
}

function earlierHtml(ws, category) {
  const here = ws.answer(ws.current).id;
  const codeIn = (id) => ws.project.categories.allCodes(category).find((code) => ws.project.codes.hasCode(id, code));
  const ids = ws.answersOfCategory(category).filter((id) => id !== here);
  if (!ids.length) return '';
  const shown = ws.besideAll ? ids : ids.slice(0, EARLIER);
  const lines = shown.map((id) => answerLine(ws, id, codeIn(id))).filter(Boolean).map(({ html, who }) => `<div class="focusAnswer"><span class="t">${html}</span> <small>${who}</small></div>`).join('');
  const more = ids.length > EARLIER ? `<button class="btn small show" id="besideAll" data-focus="besideAll" aria-expanded="${Boolean(ws.besideAll)}">${ws.besideAll ? 'Show fewer' : `Show all ${ids.length}`}</button>` : '';
  return `<b>Earlier answers</b><div class="answersRead" data-own>${lines}</div>${more}`;
}

const draw = (ws, focus) => { ws.focusNext(focus); keepAnswer(() => ws.render()); };

export function openCategoryBeside(ws, category) {
  ws.besideCode = null;
  ws.besideCategory = category.id;
  ws.besideAll = false;
  draw(ws, 'besideTitle');
}

function closeCategoryBeside(ws, category) {
  ws.besideCategory = null;
  ws.closedCategory = category.id;
  draw(ws, `categoryRow-${category.id}`);
}

export function wireCategoryBeside(body, ws) {
  for (const button of $$('[data-category-row]', body)) button.onclick = () => openCategoryBeside(ws, ws.project.categories.byId(button.dataset.categoryRow));
  const section = $('.categoryBeside', body);
  const category = besideCategory(ws);
  if (!section || !category) return;
  $('#besideBack', section).onclick = () => closeCategoryBeside(ws, category);
  $('#besideJudge', section)?.addEventListener('click', () => { ws.saturationRow = null; ws.judgeRow = category.id; ws.saturationInView = null; ws.focusNext(`judge-${category.id}`); ws.openStepWithTab('saturation'); });
  $('#besideAll', section)?.addEventListener('click', () => { ws.besideAll = !ws.besideAll; draw(ws, 'besideAll'); });
  const definition = $('[data-diff]', section);
  definition.oninput = () => ws.writeDifference(category, definition.value);
  definition.onchange = () => ws.noteDifference(category);
  wireProperties(section, ws);
  wirePlaces(section, ws);
  for (const button of $$('[data-beside-range]', section)) button.onclick = () => { ws.besideRange = button.dataset.besideRange; draw(ws, `prop-${ws.besideRange}-from`); };
  for (const input of $$('[data-prop-field="to"]', section)) input.addEventListener('change', () => {
    const k = ws.project.categories.propertiesOf(category).findIndex(({ id }) => id === input.dataset.prop);
    ws.besideRange = null;
    draw(ws, `place-beside-${k}-${PLACES.FROM}`); // the range is there: where does this answer fall?
  });
  for (const button of $$('[data-move-here]', section)) button.onclick = () => keepAnswer(() => ws.moveCode(button.dataset.moveHere, category.id, null, { travel: false }));
  const fresh = $('[data-prop-beside]', section);
  $('.besideNew', section).onsubmit = (event) => {
    event.preventDefault();
    if (!fresh.value.trim()) return;
    try {
      keepAnswer(() => ws.addProperty(category, fresh.value, { shownBy: ws.answer(ws.current).id }));
    } catch (error) {
      $(`#propError-${category.id}`, section).textContent = error.message;
    }
  };
}
