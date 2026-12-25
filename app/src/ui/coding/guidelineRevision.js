// Mayring's coding guideline, revised after the trial coding (2014, step D5).
// The guideline is his table: category, definition, anchor example and coding
// rule side by side, written in place (design round 25 Dec: 10 of 18 simulated
// users and two of three teachers chose it; with the entries one at a time,
// overlapping definitions were not seen). Below the table stands the one
// question that ends the revision: whether the changes make earlier codings
// wrong (step D6.1). The research question (step D1) stays above it, because
// the definitions are judged against it.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { quoteText } from '../../core/quotes.js';
import { CHANGE } from '../../core/changes.js';
import { isReadForCoding } from '../../core/readForCoding.js';
import { revisesGuideline, guidelineRevisionDue, codeAgainFromTheBeginning, keepEarlierCodings } from '../../core/revision.js';

const openedIds = (ws) => ws.answers.map(({ id }) => id).filter((id) => isReadForCoding(ws.project, id));

export const guidelineDue = (ws) => guidelineRevisionDue(ws.project, ws.sampleAnswers());

export function researchQuestionHtml(ws) {
  if (!revisesGuideline(ws.project.method)) return '';
  const due = guidelineDue(ws);
  return `<div class="selectionRule${due ? ' reviseRule' : ''}">${due ? '<p class="ruleMark small">Revise now: the first sample is coded</p>' : ''}
    <label class="small" for="researchQuestion">Research question</label>
    <input class="field" id="researchQuestion" data-focus="researchQuestion" placeholder="For example: how do students describe working across disciplines?" value="${esc(ws.project.selection.question)}" autocomplete="off">
    ${due ? '<p class="small">Check each definition and coding rule against the research question, then answer the question below the table.</p>' : ''}</div>`;
}

export function wireResearchQuestion(body, ws) {
  const field = $('#researchQuestion', body);
  if (field) field.onchange = () => { if (ws.project.setSelection('question', field.value)) ws.save(); };
}

// The answers coded before a category's definition or rule was changed: what
// the question below the table is about.
function changedWords(ws, code) {
  const change = ws.project.openChanges().find(({ what, label }) => what === CHANGE.DEFINITION && label === code);
  return change ? `Changed · ${plural(change.ids.length, 'answer')} coded before the change` : '';
}

function exampleHtml(ws, code) {
  const { example } = ws.project.codeCards.of(code);
  const i = ws.indexById.get(example);
  if (i === undefined) return `<button class="btn small" data-choose-example="${esc(code)}" data-focus="example-${esc(code)}">Choose an anchor example</button>`;
  const { text, personId } = ws.answer(i);
  return `<p class="small anchorWords">${esc(quoteText(ws.project.deid, { answerId: example, from: 0, to: text.length, personId }, text))}</p>`;
}

function fieldHtml(ws, code, field, name, empty) {
  return `<textarea class="field" rows="3" data-code="${esc(code)}" data-guideline="${field}" data-focus="${field}-${esc(code)}" aria-label="${name}: ${esc(code)}" placeholder="${empty}">${esc(ws.project.codeCards.of(code)[field])}</textarea>`;
}

function rowHtml(ws, code) {
  return `<tr><th scope="row"><button class="btn small" data-entry="${esc(code)}" data-focus="book-${esc(code)}" data-own title="Open the whole entry">${esc(code)}</button><span class="small changedSince">${changedWords(ws, code)}</span></th>
    <td data-label="Definition">${fieldHtml(ws, code, 'definition', 'Definition', 'No definition yet')}</td>
    <td data-label="Anchor example">${exampleHtml(ws, code)}</td>
    <td data-label="Coding rule">${fieldHtml(ws, code, 'rule', 'Coding rule', 'For borderline answers: when does it count, and when not?')}</td></tr>`;
}

export function guidelineTableHtml(ws) {
  return `<table class="guidelineTable"><thead><tr class="small"><th scope="col">Category</th><th scope="col">Definition</th><th scope="col">Anchor example</th><th scope="col">Coding rule</th></tr></thead>
    <tbody>${ws.project.codeNames().map((code) => rowHtml(ws, code)).join('')}</tbody></table>`;
}

export function codeAgainHtml(ws) {
  return `<div class="codeAgain" role="group" aria-labelledby="codeAgainQuestion"><p id="codeAgainQuestion"><b>Do your changes make earlier codings wrong?</b></p>
    <div class="nav"><button class="btn small go" id="codeAgain" data-focus="codeAgain">Yes, go through the ${plural(openedIds(ws).length, 'answer')} again from the beginning</button><button class="btn small go" id="keepCodings" data-focus="keepCodings">No, code the remaining answers</button></div></div>`;
}

const FIRST_ROUND = 'First sample';

function openEntry(ws, code, panel = null) {
  ws.entryOpen = true;
  ws.chooseBookCode(code);
  if (panel) ws.showBookPanel(panel, 'example-0');
}

export function wireGuidelineTable(body, ws) {
  for (const area of $$('[data-guideline]', body)) {
    const { code, guideline: field } = area.dataset;
    area.oninput = () => ws.draftCard(code, field, area.value);
    area.onchange = () => {
      ws.noteCard(code, field);
      $('.changedSince', area.closest('tr')).textContent = changedWords(ws, code); // in place: a redraw would take the field being pressed next
    };
  }
  for (const button of $$('[data-entry]', body)) button.onclick = () => openEntry(ws, button.dataset.entry);
  for (const button of $$('[data-choose-example]', body)) button.onclick = () => openEntry(ws, button.dataset.chooseExample, 'example');
  $('#codeAgain', body)?.addEventListener('click', () => {
    ws.project.startRound(FIRST_ROUND);
    const change = codeAgainFromTheBeginning(ws.project, openedIds(ws));
    ws.readChange(change);
    ws.say('The answers you have opened are listed to go through again.');
  });
  $('#keepCodings', body)?.addEventListener('click', () => {
    ws.project.startRound(FIRST_ROUND);
    keepEarlierCodings(ws.project);
    ws.codeRemaining();
  });
}

// The whole entry of one category is open instead of the table.
export const BACK_TO_TABLE = '<button class="btn small" id="backToTable" data-focus="backToTable">Back to all categories</button>';

export function wireBackToTable(body, ws) {
  $('#backToTable', body)?.addEventListener('click', () => {
    ws.entryOpen = false;
    ws.bookPanel = null;
    ws.focusNext(`book-${ws.shownCode()}`);
    ws.render();
  });
}
