// Design round 58 (8 Dec 2026, going back after a change). Twelve method
// experts agreed: a change to a label should turn into work on what was
// done before it. A change reopens earlier units, chosen by the kind's
// rule, and a person decides on each one; the computer never does.
// Reports: design-sketches/going-back/experts/.
//
// Two kinds of change in this part:
// - a code made after answers were read (stored here, with the answers
//   read before it, since reading has no times of its own);
// - a code whose definition or rule changed (worked out from the code
//   card's versions and the coding times, as epic A2 already did).
// Only answer ids are kept, never answer text.
import { sameName } from './names.js';

// Part 3: a theory added after reading began (abductive analysis:
// the earlier surprises are read again through it), and the first sample
// read again with the revised categories (Mayring: after the pilot, the
// material is coded again from the beginning).
// The label of the change that lists the answers after a revision (core/revision.js).
export const REVISION = 'the revision';
export const CHANGE = Object.freeze({ NEW: 'new', DEFINITION: 'definition', THEORY: 'theory', TRIAL: 'trial', PATTERN: 'pattern', TERM: 'term', SPLIT: 'split' });
// What a person decided about one reopened answer.
export const DECISION = Object.freeze({ FITS: 'fits', NOT: 'not this', CODED: 'coded', READ: 'read again' });

// An answer gone through after a split, moved on from without a decision of
// its own: kept beside the project's place, not its content, so that Undo
// brings back work and never a move (workspace/undo.js).
export const goneThroughKey = (changeId, answerId) => `${changeId}|${answerId}`;

const idOf = (what, label, at) => `${what}:${label.toLocaleLowerCase('nb')}:${at}`;

// Whether a change's label is this code: a code made, or one split.
const isAbout = (change, code) => (!change.what || change.what === CHANGE.SPLIT) && sameName(change.label, code);

export class ChangeBook {
  // made: [{ id, at, label, ids: [answer ids], decided: { answerId: decision } }]
  // left: { change id: { at, reason } }: lists the person chose to leave.
  constructor({ made = [], left = {} } = {}) {
    this.made = made.map((c) => ({ ...c, ids: [...c.ids], decided: { ...c.decided } }));
    this.left = { ...left };
  }

  static fromJSON(json) { return new ChangeBook(json ?? {}); }

  // A code made at `at`, after the answers in ids were read.
  madeCode(label, ids, at = Date.now()) {
    if (!ids.length) return null;
    const change = { id: idOf(CHANGE.NEW, label, at), at, label, ids: [...ids], decided: {} };
    this.made.push(change);
    return change;
  }

  // Another kind of change (CHANGE.THEORY, CHANGE.TRIAL) that reopens ids.
  madeOther(what, label, ids, at = Date.now()) {
    if (!ids.length) return null;
    const change = { id: idOf(what, label, at), what, at, label, ids: [...ids], decided: {} };
    this.made.push(change);
    return change;
  }

  madeOf(label) { return this.made.filter((c) => !c.what && sameName(c.label, label)); }

  // Answers of a made code's change still to look at.
  openIds(change) { return change.ids.filter((id) => !(id in change.decided)); }

  decide(changeId, answerId, decision) {
    const change = this.made.find((c) => c.id === changeId);
    if (change && change.ids.includes(answerId)) change.decided[answerId] = decision;
  }

  // Coding an answer with the label counts as deciding it.
  coded(label, answerId) {
    // Coding a first-sample answer again counts for the first sample too.
    // So does recoding an answer whose coded uses a search term change reopened (story B1).
    for (const change of this.made.filter((c) => c.what === CHANGE.TRIAL || c.what === CHANGE.TERM)) if (change.ids.includes(answerId) && !(answerId in change.decided)) change.decided[answerId] = DECISION.CODED;
    for (const change of this.madeOf(label)) if (change.ids.includes(answerId) && !(answerId in change.decided)) change.decided[answerId] = DECISION.CODED;
  }

  leave(changeId, reason, at = Date.now()) { this.left[changeId] = { at, reason: reason.trim() }; }
  takeUp(changeId) { delete this.left[changeId]; }
  isLeft(changeId) { return changeId in this.left; }

  rename(label, name) { for (const c of this.made) if (isAbout(c, label)) c.label = name; }
  forget(label) { this.made = this.made.filter((c) => !isAbout(c, label)); }

  toJSON() { return { made: this.made, left: this.left }; }
}

// Every change with answers still to look at, newest first:
// [{ id, what, label, at, ids (still open), all (how many it reopened),
//   listed (every id it reopened), required }]. A split is counted in every
// kind: the person asked for the list. required: the kind's rule (counted, and the methods
// draft says how many were looked at) or offered (a reading list).
export function openChanges(project, required = true) {
  const out = [];
  for (const change of project.changes.made) {
    if (project.changes.isLeft(change.id)) continue;
    if (!change.what && !project.findCode(change.label)) continue;
    const ids = project.changes.openIds(change).filter((id) => !project.goneThrough?.has(goneThroughKey(change.id, id)));
    if (ids.length) out.push({ id: change.id, listed: change.ids, what: change.what ?? CHANGE.NEW, label: change.what ? change.label : project.findCode(change.label), at: change.at, ids, all: change.ids.length, required: required || change.what === CHANGE.SPLIT });
  }
  for (const code of project.codeNames()) {
    const at = project.codeCards.lastChange(code);
    // The first definition is writing it down, not a change of it.
    if (at === null || project.codeCards.of(code).versions.length < 2) continue;
    const id = idOf(CHANGE.DEFINITION, code, at);
    if (project.changes.isLeft(id)) continue;
    const ids = project.codedBeforeChange(code);
    if (ids.length) out.push({ id, what: CHANGE.DEFINITION, label: code, at, ids, all: ids.length, required });
  }
  return out.sort((a, b) => b.at - a.at);
}

// How a change is named in the list of steps and the Read list.
export function changeName({ what, label }) {
  if (what === CHANGE.THEORY) return `Since you added the theory “${label}”`;
  if (what === CHANGE.TRIAL) return label === REVISION ? 'Revision' : 'The first sample, coded again';
  if (what === CHANGE.PATTERN) return `Since the rerun of “${label}”`;
  if (what === CHANGE.TERM) return label ? `Since the search term “${label}” changed` : 'Since a search term changed';
  if (what === CHANGE.SPLIT) return `Since “${label}” was split`;
  return what === CHANGE.NEW ? `Since “${label}” was made` : `Since “${label}” changed`;
}
