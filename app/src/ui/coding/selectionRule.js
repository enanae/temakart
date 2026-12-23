// Mayring's selection criterion and level of abstraction, at the top of the
// step that holds the categories, and their revision after a first part of
// the answers (Mayring 2014). Plan 6, week 4 (15 of 18 simulated users, 6 of
// 7 experts): the criterion, the level and the categories are revised where
// they stand, with the wording from before under each field (external
// cognition: old and new are compared on the screen, not from memory).
//
// The criterion is written before reading because it comes from the research
// question (plan 2 B5, method experts, 12 Dec); the label says so, so a
// student does not look for it in answers not yet read.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { isReadForCoding } from '../../core/readForCoding.js';
import { FIRST_PART, REVISION_STATE, revisionOpen, goThroughAgain, leaveUnchanged } from '../../core/revision.js';

const KINDS = new Set(['mayringInductive']);
const { FIRST, REVISE, DUE, REVISED } = REVISION_STATE;

// Design round A4 (Lane A, 9 Dec): while the first sample is coded the two
// fields are a first version, drawn dashed; once it is coded they ask to be
// revised, and say so when they are. The mark sits above the fields, so
// nothing moves when it changes.
const MARKS = {
  [FIRST]: ['draftRule', 'First version · revise after the first sample'],
  [REVISE]: ['reviseRule', 'Revise now: the first sample is coded'],
  [DUE]: ['reviseRule', 'Not revised yet'],
  [REVISED]: ['revisedRule', 'Revised after the first part of the answers'],
};
const TOO_EARLY = ['draftRule', 'First version · revise after 10 to 50 % of the answers'];

const openedIds = (ws) => ws.answers.map(({ id }) => id).filter((id) => isReadForCoding(ws.project, id));
const tooEarly = (ws, state) => state === DUE && openedIds(ws).length < FIRST_PART * ws.answers.length;

// The wording the answers were coded with. It stands there before anything is
// changed, so nothing moves while the person writes.
function beforeHtml({ project }, field) {
  const now = project.selection[field];
  const old = project.selectionBefore[field] ?? now;
  if (revisionOpen(project)) return old ? `<p class="small wordingBefore"><b>Version used so far</b><br>${esc(old)}</p>` : '';
  return old !== now ? `<p class="small wordingBefore"><b>Earlier version</b><br>${esc(old)}</p>` : '';
}

// What ends the revision: the answers are gone through again, or nothing
// needed changing.
function settleHtml(ws) {
  if (!revisionOpen(ws.project)) return '';
  const opened = openedIds(ws).length;
  return `<div class="settleRevision" role="group" aria-labelledby="settleWhy">
    <p class="small" id="settleWhy">Revise the categories below too. After a change, the answers are coded again from the beginning (Mayring 2014).</p>
    <div class="nav"><button class="btn small go" id="goAgain" data-focus="goAgain">Go through the ${plural(opened, 'opened answer')} again</button><button class="btn small" id="noChange" data-focus="noChange">Nothing to change</button></div></div>`;
}

export function selectionHtml(ws) {
  if (!KINDS.has(ws.project.method?.kind)) return '';
  const { criterion, abstraction } = ws.project.selection;
  const state = ws.project.selectionState;
  const early = tooEarly(ws, state);
  const [look, mark] = early ? TOO_EARLY : MARKS[state] ?? ['', ''];
  const beside = !early && ['criterion', 'abstraction'].some((field) => beforeHtml(ws, field));
  return `<div class="selectionRule ${look}${beside ? ' withBefore' : ''}">${mark ? `<p class="ruleMark small">${mark}</p>` : ''}
    <label class="small" for="selCriterion">Selection criterion: what in the answers is relevant to your research question</label>
    <textarea class="field" id="selCriterion" data-focus="selCriterion" data-selection="criterion" rows="2" placeholder="For example: every statement about what working across disciplines meant to the student">${esc(criterion)}</textarea>${early ? '' : beforeHtml(ws, 'criterion')}
    <label class="small" for="selAbstraction">Level of abstraction: how general a category should be</label>
    <input class="field" id="selAbstraction" data-focus="selAbstraction" data-selection="abstraction" placeholder="For example: concrete benefits, not general attitudes" value="${esc(abstraction)}" autocomplete="off">${early ? '' : beforeHtml(ws, 'abstraction')}
    ${early ? '' : settleHtml(ws)}
    <p data-help="Selection criterion">Mayring (2014) writes the selection criterion from the research question before reading, so categories are formed only from the material relevant to it. It is a first version: revise it after the first sample.</p>
  </div>`;
}

export function wireSelection(body, ws) {
  for (const field of $$('[data-selection]', body)) {
    field.onchange = () => {
      if (!ws.project.setSelection(field.dataset.selection, field.value)) return;
      // A change after a settled revision opens a new one. While one is open
      // nothing is redrawn, so the button being pressed stays where it is.
      if (revisionOpen(ws.project) && !$('#goAgain', body)) ws.changed(); else ws.save();
    };
  }
  $('#goAgain', body)?.addEventListener('click', () => {
    const change = goThroughAgain(ws.project, openedIds(ws));
    if (change) ws.readChange(change); else ws.changed();
    ws.say('The answers you have opened are listed to go through again.');
  });
  $('#noChange', body)?.addEventListener('click', () => {
    leaveUnchanged(ws.project);
    ws.say('The criterion, the level of abstraction and the categories are left as they were.');
    ws.changed();
  });
}
