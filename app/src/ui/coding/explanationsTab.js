// Abductive analysis (plan 8 part 3, option A2): one step for what the
// surprises lead to. Left: your possible explanations, written as Peirce's
// inference has it (if this were so, the surprise would be a matter of
// course). Right, for the one chosen: first the surprising answers it would
// explain, then other answers, one at a time, that it fits or that contradict
// it (Timmermans and Tavory 2012: look for the negative cases). The answers an
// explanation was made from never count as its test.
import { $, $$, esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { keyHandler, kbd } from '../keys.js';
import { EVIDENCE, OUTCOME, UNCLEAR, triedOn, leftToTry, codesOfSurprises } from '../../core/explanations.js';

const VIEW = Object.freeze({ SURPRISES: 'surprises', OTHERS: 'others' });
const SCOPE = Object.freeze({ SAME: 'same', ANY: 'any', CODE: 'code:' });
const ROLE_NAMES = { [EVIDENCE.CONTRADICTS]: 'Contradicts', [UNCLEAR]: 'Cannot tell', [EVIDENCE.SUPPORTS]: 'Fits' };
const LISTED = 5;

export function renderExplanationsTab(body, ws) {
  const state = stateOf(ws);
  const chosen = chosenOf(ws, state);
  body.innerHTML = `<div class="relateGrid explainStep">
    <section class="relateLeft" aria-labelledby="explainTitle">${leftHtml(ws, state, chosen)}</section>
    <section class="relateRight" aria-label="Answers">${rightHtml(ws, state, chosen)}</section></div>`;
  wire(body, ws, state, chosen);
  wireReadyLine(body, ws);
}

const stateOf = (ws) => (ws.explaining ??= { id: null, view: VIEW.SURPRISES, scope: null, skipped: new Set(), editing: false, all: false });

const chosenOf = (ws, state) => ws.project.explanations.byId(state.id) ?? ws.project.explanations.explanations.at(-1) ?? null;

// The surprising answers of the file, in the blind order.
const surprisesIn = (ws) => ws.order.map((i) => ws.answers[i].id).filter((id) => ws.project.theories.surprisedBy(id).length);

// The ones the chosen explanation explains come first, as they were when it
// was opened: an answer ticked now stays where it is.
function explainedFirst(state, ids, chosen) {
  if (!state.first || state.first.id !== chosen?.id) state.first = { id: chosen?.id, from: [...(chosen?.from ?? [])] };
  const { from } = state.first;
  return [...ids.filter((id) => from.includes(id)), ...ids.filter((id) => !from.includes(id))];
}

function leftHtml(ws, state, chosen) {
  const { explanations } = ws.project.explanations;
  return `<h2 class="toolHead" id="explainTitle">Possible explanations</h2>
    <p data-help="">Abduction goes from a surprise to a guess that would explain it (Peirce; Timmermans and Tavory 2012). Write one or more, then look for answers that contradict them, first where the explanation should hold but may not. Answers you wrote it from do not count as a test. Press Cannot tell when an answer says nothing either way, and Skip to leave it for later.</p>
    ${explanations.length ? `<ul class="theoryList">${explanations.map((e) => cardHtml(ws, state, e, e === chosen)).join('')}</ul>` : ''}
    <form class="theoryAdd" id="explainAdd"><label for="explainText"><b>What would explain the surprises?</b></label>
      <textarea class="field" id="explainText" data-focus="explainText" ${keepTyped()} rows="3" placeholder="If … were so, it would be expected that …"></textarea>
      <div class="nav"><button class="btn make" type="submit">Add explanation</button></div>
      <p class="formError" id="explainError" role="alert"></p></form>`;
}

function cardHtml(ws, state, explanation, isChosen) {
  const { id, text } = explanation;
  if (isChosen && state.editing) return `<li class="theory"><label class="srOnly" for="explainEdit">Possible explanation</label>
    <textarea class="field" id="explainEdit" data-focus="explainEdit" ${keepTyped(id)} rows="3">${esc(text)}</textarea>
    <div class="nav"><button class="btn small make" id="explainSave" ${usesTyped('explainEdit')}>Save</button><button class="btn small" id="explainCancel" ${usesTyped('explainEdit')}>Cancel</button></div></li>`;
  const outcome = { [OUTCOME.KEPT]: 'Kept', [OUTCOME.DROPPED]: 'Dropped' }[explanation.outcome];
  const head = `<button class="explainPick" data-explain="${id}" data-focus="explain-${id}" aria-pressed="${isChosen}"><span data-own>${esc(text)}</span></button>
    <span class="small">${outcome ? `<b>${outcome}</b> · ` : ''}${tallyText(ws.project, explanation)}</span>`;
  return `<li class="theory${isChosen ? ' chosen' : ''}">${head}${isChosen ? decisionHtml(ws.project, explanation) : ''}</li>`;
}

// "Explains 4 surprising answers · fits 6, contradicts 2".
export function tallyText(project, explanation) {
  const { supports, contradicts } = triedOn(project, explanation);
  const explains = explanation.from.length ? `Explains ${plural(explanation.from.length, 'surprising answer')}` : 'Explains no surprising answer yet';
  return `${explains} · ${supports.length + contradicts.length ? `tested: ${supports.length} fit, ${contradicts.length} contradict` : 'not tested yet'}`;
}

function decisionHtml(project, explanation) {
  const against = triedOn(project, explanation).contradicts.length;
  const press = (outcome, text) => `<button class="btn small${explanation.outcome === outcome ? ' decide on' : ''}" data-outcome="${outcome}" data-focus="outcome-${outcome}" aria-pressed="${explanation.outcome === outcome}">${text}</button>`;
  return `${against ? '<p class="small">Some answers contradict it: change it, drop it or keep it. If you limit it, edit it and test it again.</p>' : ''}
    <div class="nav"><button class="btn small" id="explainReword" data-focus="explainReword">Edit</button>${press(OUTCOME.KEPT, 'Keep')}${press(OUTCOME.DROPPED, 'Drop')}<button class="btn small away" id="explainRemove" data-focus="explainRemove">Remove</button></div>
    ${explanation.outcome || against ? `<label class="whyNote"><span class="small">Why</span><textarea class="field" id="explainWhy" data-focus="explainWhy" rows="2">${esc(explanation.why)}</textarea></label>` : ''}`;
}

function rightHtml(ws, state, chosen) {
  const surprises = surprisesIn(ws);
  if (!surprises.length) return readyLineHtml(ws, 'You have marked no answers as surprising yet. Mark them while you read and code.', { tab: 'code' });
  if (!chosen) return `<h3>Surprising answers</h3>${surprisesHtml(ws, surprises, null, state)}`;
  const tab = (view, text) => `<button class="${state.view === view ? 'on' : ''}" data-view="${view}" data-focus="view-${view}" aria-pressed="${state.view === view}">${text}</button>`;
  return `<div class="seg" role="group" aria-label="Which answers">${tab(VIEW.SURPRISES, 'Surprising answers')}${tab(VIEW.OTHERS, 'Test on other answers')}</div>
    ${state.view === VIEW.SURPRISES ? surprisesHtml(ws, surprises, chosen, state) : othersHtml(ws, state, chosen)}`;
}

function answerHtml(ws, id, foot, note = '') {
  const i = ws.indexById.get(id);
  return `<li><p class="small">${ws.answerSourceHtml(i)}${note}</p><p class="quote relateQuote" data-own>${markedHtml(ws, ws.answers[i])}</p>${foot}</li>`;
}

function surprisesHtml(ws, ids, chosen, state) {
  const { theories } = ws.project;
  const sorted = explainedFirst(state, ids, chosen);
  const shown = state.all ? sorted : sorted.slice(0, LISTED);
  const items = shown.map((id) => {
    const whys = theories.surprisedBy(id).map((t) => `<span data-own>${esc([t.name, theories.whyOf(id, t.id)].filter(Boolean).join(': '))}</span>`).join('; ');
    const on = chosen?.from.includes(id);
    return answerHtml(ws, id, chosen ? `<button class="btn small${on ? ' decide on' : ''}" data-explains="${esc(id)}" data-focus="explains-${esc(id)}" aria-pressed="${on}">Explains this answer</button>` : '', ` · Surprising for ${whys}`);
  }).join('');
  return `<ul class="relateList">${items}</ul>${moreHtml(shown.length, ids.length)}`;
}

const moreHtml = (shown, of) => (shown < of ? `<button class="btn small show" id="explainAll" data-focus="explainAll">Show all ${of}</button>` : '');

// The code the scope asks for, as leftToTry takes it.
const codeOf = (scope) => (scope === SCOPE.SAME ? null : scope === SCOPE.ANY ? '' : scope.slice(SCOPE.CODE.length));

function othersHtml(ws, state, chosen) {
  const order = ws.order.map((i) => ws.answers[i].id);
  // The nearest cases first, and any answer where no other has the same codes.
  state.scope ??= leftToTry(ws.project, chosen, order, codeOf(SCOPE.SAME)).length ? SCOPE.SAME : SCOPE.ANY;
  const left = leftToTry(ws.project, chosen, order, codeOf(state.scope));
  const next = left.find((id) => !state.skipped.has(id));
  const card = next ? nextHtml(ws, next) : `<p>${left.length ? 'You have skipped the remaining ones.' : state.scope === SCOPE.SAME && !codesOfSurprises(ws.project, chosen).length ? 'First choose the surprising answers it explains, or choose other answers above.' : 'No more answers here. Choose others above.'}</p>`;
  return `${scopeHtml(ws, state, left.length)}${card}${testedHtml(ws, state, chosen)}`;
}

function scopeHtml(ws, state, n) {
  const option = (value, text) => `<option value="${esc(value)}"${state.scope === value ? ' selected' : ''}>${esc(text)}</option>`;
  return `<label class="questionScope small">Test on <select class="field small" id="explainScope" data-focus="explainScope">
    ${option(SCOPE.SAME, 'Answers with the same codes')}${option(SCOPE.ANY, 'Any answers, in random order')}
    <optgroup label="Answers with one code">${ws.project.codes.names().map((code) => option(`${SCOPE.CODE}${code}`, code)).join('')}</optgroup></select> <span role="status">${n} left</span></label>`;
}

function nextHtml(ws, id) {
  const button = (role, key) => `<button class="btn small" data-try="${role}" data-focus="try-${role}"${key ? ` aria-keyshortcuts="${key}"` : ''}>${ROLE_NAMES[role]}${key ? ` ${kbd(key)}` : ''}</button>`;
  const i = ws.indexById.get(id);
  return `<div class="recodeCard" data-answer="${esc(id)}"><p class="small">${ws.answerSourceHtml(i)}</p>
    <p class="quote recodeQuote" tabindex="-1" data-focus="explainQuote" data-own>${markedHtml(ws, ws.answers[i])}</p>
    <div class="nav" role="group" aria-label="The explanation and this answer">${button(EVIDENCE.SUPPORTS, 'Y')}${button(EVIDENCE.CONTRADICTS, 'N')}${button(UNCLEAR, '')}
      <button class="btn small go" id="explainSkip" data-focus="explainSkip" aria-keyshortcuts="J">Skip ${kbd('J')}</button></div></div>`;
}

// What it was tested on, the contradicting answers first; Remove asks again.
function testedHtml(ws, state, chosen) {
  const tried = triedOn(ws.project, chosen);
  const rows = Object.entries({ [EVIDENCE.CONTRADICTS]: tried.contradicts, [UNCLEAR]: tried.unclear, [EVIDENCE.SUPPORTS]: tried.supports })
    .flatMap(([role, ids]) => ids.filter((id) => ws.indexById.has(id)).map((id) => ({ role, id })));
  if (!rows.length) return '';
  const shown = state.all ? rows : rows.slice(0, LISTED);
  const undo = (id) => `<button class="btn small away" data-untry="${esc(id)}" data-focus="untry-${esc(id)}">Remove</button>`;
  return `<h3>Tested on</h3><ul class="relateList">${shown.map(({ role, id }) => answerHtml(ws, id, undo(id), ` · <b>${ROLE_NAMES[role]}</b>`)).join('')}</ul>${moreHtml(shown.length, rows.length)}`;
}

function wire(body, ws, state, chosen) {
  const { project } = ws;
  const on = (selector, act) => { for (const el of $$(selector, body)) el.onclick = () => act(el); };
  const redraw = (focus) => { ws.focusNext(focus); ws.render(); };
  const saved = (focus, said) => { ws.focusNext(focus); ws.changed(); ws.say(said); };
  const label = (id) => ws.studentName(ws.indexById.get(id));

  $('#explainAdd', body).onsubmit = (event) => {
    event.preventDefault();
    try {
      const made = project.addExplanation($('#explainText', body).value);
      Object.assign(state, { id: made.id, view: VIEW.SURPRISES, skipped: new Set(), all: false });
      saved(`explain-${made.id}`, 'Explanation added. Now choose the surprising answers it explains.');
    } catch (error) {
      $('#explainError', body).textContent = error.message;
      $('#explainText', body).focus();
    }
  };
  on('[data-explain]', (el) => { Object.assign(state, { id: el.dataset.explain, skipped: new Set(), editing: false, all: false }); redraw(el.dataset.focus); });
  on('[data-view]', (el) => { Object.assign(state, { view: el.dataset.view, all: false, first: null }); redraw(el.dataset.focus); });
  on('#explainAll', () => { state.all = true; redraw(`view-${state.view}`); });
  if (!chosen) return;
  wireChosen({ body, state, chosen, project, on, redraw, saved });

  on('[data-explains]', (el) => {
    const now = project.toggleExplains(chosen.id, el.dataset.explains, label(el.dataset.explains));
    saved(el.dataset.focus, now ? 'Marked as explained.' : 'No longer marked as explained.');
  });
  on('[data-untry]', (el) => { project.tryExplanation(chosen.id, el.dataset.untry, null, label(el.dataset.untry)); saved('explainQuote', 'Removed. The answer can be tested again.'); });
  const scope = $('#explainScope', body);
  if (scope) scope.onchange = () => { state.scope = scope.value; redraw('explainScope'); };
  const id = $('.recodeCard', body)?.dataset.answer;
  if (!id) return;
  const judge = (role) => { project.tryExplanation(chosen.id, id, role, label(id)); saved('explainQuote', `${ROLE_NAMES[role]}.`); };
  const skip = () => { state.skipped.add(id); redraw('explainQuote'); };
  on('[data-try]', (el) => judge(el.dataset.try));
  on('#explainSkip', skip);
  document.onkeydown = keyHandler({ yes: () => judge(EVIDENCE.SUPPORTS), no: () => judge(EVIDENCE.CONTRADICTS), next: skip });
}

function wireChosen({ body, state, chosen, project, on, redraw, saved }) {
  const stopEditing = () => { state.editing = false; };
  on('#explainReword', () => { state.editing = true; redraw('explainEdit'); });
  on('#explainCancel', () => { stopEditing(); redraw('explainReword'); });
  on('#explainSave', () => {
    const changed = project.rewordExplanation(chosen.id, $('#explainEdit', body).value);
    stopEditing();
    saved('explainReword', changed ? 'Saved.' : 'Nothing changed.');
  });
  on('#explainRemove', () => { project.removeExplanation(chosen.id); saved('explainText', 'Explanation removed.'); });
  on('[data-outcome]', (el) => {
    const outcome = chosen.outcome === el.dataset.outcome ? null : el.dataset.outcome;
    project.decideExplanation(chosen.id, outcome);
    saved(outcome ? 'explainWhy' : el.dataset.focus, outcome ? 'Saved. Write why.' : 'Reopened.');
  });
  const why = $('#explainWhy', body);
  if (why) why.onchange = () => { if (project.whyExplanation(chosen.id, why.value)) saved('explainWhy', 'Saved.'); };
}
