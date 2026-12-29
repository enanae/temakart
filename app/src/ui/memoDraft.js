// The memo being written: what it is about, its words and its marks. One for
// the whole project, so a thought begun in one place is there in the next.
//
// Memos written "from where you are" (28 Dec 2026, backlog 21.3, 23.3 and
// 16.2): the memo place used to start with the whole project, and four of
// four test users meant the answer in front of them. Until something is
// written or chosen the memo now follows what is open; from the first word it
// stays with what it was about.
import { sameName } from '../core/names.js';
import { subjectsOf } from '../core/memos.js';

const PROJECT = Object.freeze({ kind: 'project', ref: null });

export const sameSubject = (a, b) => a.kind === b.kind && (a.kind === 'code' ? sameName(a.ref ?? '', b.ref ?? '') : (a.ref ?? null) === (b.ref ?? null));
// The whole project is what is left when nothing is chosen.
const chosen = (subjects) => subjects.filter(({ kind }) => kind !== 'project');

export function sameThings(some, others) {
  const [these, those] = [chosen(some), chosen(others)];
  return these.length === those.length && these.every((one) => those.some((other) => sameSubject(one, other)));
}

export class MemoDraft {
  constructor() { this.clear(); }

  clear() {
    this.about = []; // [{ kind, ref }]; empty: the whole project
    this.byHand = false; // what it is about was chosen, so it no longer follows the screen
    this.start = ''; // words the memo opens with, which are nothing written yet
    this.text = '';
    this.next = ''; // the step to start at next time, for a memo about the project
    this.reflexive = false;
    this.discussed = false;
    this.continues = null; // the id of the earlier memo this is a new part of
  }

  get hasWords() { return this.text.trim() !== '' && this.text.trim() !== this.start.trim(); }

  get begun() { return this.byHand || this.hasWords; }

  // Whether it is about these, and nothing else.
  isAbout(subjects) { return sameThings(this.about, subjects); }

  holds(subject) { return this.about.some((one) => sameSubject(one, subject)); }

  // Something else is open now. Returns whether the memo went along.
  follow(subjects) {
    if (this.begun || this.isAbout(subjects)) return false;
    this.about = chosen(subjects);
    return true;
  }

  // Asked for on one thing, such as a button beside it.
  startOn(subjects, { start = '', byHand = true } = {}) {
    this.clear();
    this.about = chosen(subjects);
    this.start = start;
    this.text = start;
    this.byHand = byHand;
  }

  // A new part of an earlier memo, about the same.
  continueMemo(memo) {
    this.startOn(subjectsOf(memo));
    this.continues = memo.continues ?? memo.id;
  }

  add(subject) {
    if (!this.holds(subject)) this.about.push(subject);
    this.byHand = true;
  }

  remove(index) {
    this.about.splice(index, 1);
    this.byHand = true;
  }

  // labelOf(subject): how the audit trail names it. Throws when nothing is written.
  writeTo(project, labelOf) {
    const [first = PROJECT, ...also] = this.about;
    const words = this.about.length ? this.about.map(labelOf).join(' and ') : 'the project';
    const next = this.about.length ? null : this.next || null;
    project.writeMemo(first, this.text, words, also, { next, discussed: this.discussed, reflexive: this.reflexive, continues: this.continues });
    this.clear();
  }
}

const drafts = new WeakMap();
export function memoDraftOf(project) {
  if (!drafts.has(project)) drafts.set(project, new MemoDraft());
  return drafts.get(project);
}
