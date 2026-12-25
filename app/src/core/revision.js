// Plan 6, week 4 (teacher of Mayring's inductive category formation): the
// revision of the selection criterion, the level of abstraction and the
// categories, after a first part of the answers. Mayring 2014 revises them
// after 10 to 50 % of the material, and where the category system changes,
// "the material has to be coded again from the beginning" (p. 13). The
// wording before the revision is kept, and the answers opened so far are
// listed to go through again.
import { CHANGE, REVISION } from './changes.js';
import { METHOD } from './project/shared.js';
import { isReadForCoding } from './readForCoding.js';

export const FIRST_PART = 0.1; // of the answers, before a revision is due

export const REVISION_STATE = Object.freeze({ FIRST: 'first', REVISE: 'revise', DUE: 'due', REVISED: 'revised' });

const { FIRST, REVISE, DUE, REVISED } = REVISION_STATE;
const REVISED_PARTS = 'the selection criterion, the level of abstraction and the categories';
const revises = (method) => method?.id === 'qca' && method.kind === 'mayringInductive';
const hasCodes = (project) => project.codes.byAnswer.size > 0;

// Where the revision stands: 'first' while the first sample is coded,
// 'revise' once it is, 'due' when there was no first sample, 'revised'
// afterwards; null where there is nothing to revise.
export function revisionState(project) {
  if (!revises(project.method)) return null;
  const { firstSample: sample } = project;
  if (sample && !sample.done) return FIRST;
  if (sample) return Math.max(project.selectionAt ?? 0, project.revisedAt ?? 0) > (sample.doneAt ?? 0) ? REVISED : REVISE;
  if (!hasCodes(project)) return null;
  return project.revisedAt || rewritten(project) || project.round > 1 ? REVISED : DUE;
}

const rewritten = (project) => Object.keys(project.selectionBefore).length > 0;

// Keeps the wording a field had when the coding began, once: a second
// change in the same revision does not overwrite it.
export function keepWording(project, field) {
  if (!revises(project.method) || !hasCodes(project) || project.activeSample) return;
  if (project.revisedAt && !(project.selectionAt > project.revisedAt)) project.selectionBefore = {};
  project.selectionBefore[field] ??= project.selection[field];
}

// Whether what has been revised still has to be settled: read again, or
// left as it stands.
export function revisionOpen(project) {
  const state = revisionState(project);
  if (state === REVISE || state === DUE) return true;
  return state === REVISED && rewritten(project) && project.selectionAt > (project.revisedAt ?? 0);
}

// Lists the answers opened so far to go through again with the revised
// categories. A list from an earlier revision that is not finished gives way
// to this one. Returns the change (core/changes.js), or null.
export function goThroughAgain(project, ids, revised = REVISED_PARTS) {
  for (const old of project.changes.made) {
    const unfinished = old.what === CHANGE.TRIAL && project.changes.openIds(old).length > 0;
    if (unfinished && !project.changes.isLeft(old.id)) project.changes.leave(old.id, 'gone through again from the beginning after a revision');
  }
  project.revisedAt = Date.now();
  const change = project.changes.madeOther(CHANGE.TRIAL, REVISION, ids, project.revisedAt);
  project.history.add(`Revised ${revised}; ${ids.length} ${ids.length === 1 ? 'answer is' : 'answers are'} listed to go through again from the beginning`, METHOD);
  return change && project.openChanges().find(({ id }) => id === change.id);
}

// The answers being gone through again after a revision or a recoded first
// sample, as an open change, or null.
export const goingThroughAgain = (project) => project.openChanges?.().find(({ what, required }) => what === CHANGE.TRIAL && required) ?? null;

export function leaveUnchanged(project) {
  project.revisedAt = Date.now();
  project.history.add(`Looked at ${REVISED_PARTS} after a first part of the answers, and left them as they were`, METHOD);
}

// Mayring's deductive analysis: the coding guideline is revised after the
// trial coding, and the answers are coded again from the beginning only "if
// the changes of the coding guideline make prior category assignments false"
// (2014, p. 98, steps D5 and D6.1). The researcher decides which it is.
export const revisesGuideline = (method) => method?.id === 'dca' && method.kind === 'mayringDeductive';

// Due once every answer of the first sample has been opened. sample: its answers.
export function guidelineRevisionDue(project, sample) {
  return revisesGuideline(project.method) && Boolean(project.activeSample) && hasCodes(project)
    && sample.length > 0 && sample.every(({ id }) => isReadForCoding(project, id));
}

// The changed and the new categories' own lists give way to the researcher's one answer
// for the whole guideline.
function leaveChangedCategories(project, reason) {
  for (const change of project.openChanges()) if ([CHANGE.DEFINITION, CHANGE.NEW].includes(change.what)) project.changes.leave(change.id, reason);
}

// The changes make earlier codings wrong: every opened answer is listed.
// Returns the change (core/changes.js).
export function codeAgainFromTheBeginning(project, ids) {
  leaveChangedCategories(project, 'coded again from the beginning after the revision');
  project.codeRemainingAnswers();
  return goThroughAgain(project, ids, 'the coding guideline');
}

// Earlier codings stand: the coding goes on with the remaining answers.
export function keepEarlierCodings(project) {
  leaveChangedCategories(project, 'the changes to the coding guideline do not make earlier codings wrong');
  project.revisedAt = Date.now();
  project.history.add('Revised the coding guideline; its changes do not make earlier codings wrong, so these are kept', METHOD);
  project.codeRemainingAnswers();
}

// What was decided, for the methods draft: { ids, left } when the answers
// were listed to code again (left: not gone through, also where the list
// was left unfinished), { kept: true } when not, null before that.
export function guidelineDecision(project) {
  if (!project.revisedAt) return null;
  const again = project.changes.made.findLast(({ what, label }) => what === CHANGE.TRIAL && label === REVISION);
  return again ? { ids: again.ids, left: project.changes.openIds(again).length } : { kept: true };
}
