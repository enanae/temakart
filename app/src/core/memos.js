// Memos: dated notes the researcher writes on a code, a category, an answer
// or the whole project, so her reasoning is kept where it happened (epic
// A3; the memo habit of grounded theory and reflexive thematic analysis).
// What is written is never changed; a memo is continued with a new part under
// it (29 Dec 2026), so it grows and its dates tell how the thinking moved. A memo can be about more than
// one thing, such as how two codes relate (round 1 design, option A):
// `about` is the first, `also` the others.
import { sameName } from './names.js';

// interview: a student's whole interview (familiarisation), ref = personId.
export const MEMO_KINDS = Object.freeze(['code', 'category', 'answer', 'interview', 'project']);

// Everything a memo is about, first the one it was written from.
export const subjectsOf = (memo) => [memo.about, ...(memo.also ?? [])];

// Backlog 5.4: a memo that came in from another coder's coding file keeps
// its author (by); a memo written in this browser has none. ' · by Name',
// or '' for your own.
export const byLine = (memo) => (memo.by ? ` · by ${memo.by}` : '');

// A memo and what was written to continue it, as one: { id, parts }, parts
// oldest first. memos: newest first; the memo worked on last comes first.
export function wholeMemos(memos) {
  const whole = new Map();
  for (const memo of memos) {
    const id = memo.continues ?? memo.id;
    if (!whole.has(id)) whole.set(id, { id, parts: [] });
    whole.get(id).parts.unshift(memo);
  }
  return [...whole.values()];
}

export class MemoBook {
  // memos: [{ id, at, about: { kind, ref }, also?: [{ kind, ref }], text,
  // discussed?, reflexive?, continues? }], oldest first. continues: the id of
  // the memo this is a later part of. reflexive: an entry in the
  // reflexive journal, about the researcher's own position (RTA-05). discussed: true when the memo records a
  // discussion with a colleague, such as a supervisor or co-author
  // (design round 60; expert review Q14, P7).
  // ref: the code's name, the category's id, the answer's id, or null.
  // by: the other coder's name, on a memo brought in from their file.
  constructor({ memos = [], next = 1 } = {}) {
    this.memos = memos.map((m) => ({ ...m, about: { ...m.about }, ...(m.also?.length ? { also: m.also.map((a) => ({ ...a })) } : {}) }));
    this.next = next;
  }

  static fromJSON(json) { return new MemoBook(json ?? {}); }

  // also: more things the memo is about, besides `about`.
  add(about, text, at = Date.now(), also = [], { discussed = false, reflexive = false, continues = null } = {}) {
    const clean = text.trim();
    if (!clean) throw new Error('Write the memo first.');
    for (const one of [about, ...also]) if (!MEMO_KINDS.includes(one.kind)) throw new Error(`A memo cannot be about “${one.kind}”.`);
    const memo = { id: `m${this.next++}`, at, about: { kind: about.kind, ref: about.ref ?? null }, text: clean };
    if (also.length) memo.also = also.map((a) => ({ kind: a.kind, ref: a.ref ?? null }));
    if (discussed) memo.discussed = true;
    if (reflexive) memo.reflexive = true;
    const first = continues && this.byId(continues);
    if (first) memo.continues = first.continues ?? first.id;
    this.memos.push(memo);
    return memo;
  }

  // Backlog 5.4: a memo from a coding file goes in as it was written, with
  // its date and author. A memo already here (same date and text) is not
  // added twice. Returns the memo, or null when it was here.
  bringIn({ about, also = [], text, at, by = '', discussed = false, reflexive = false }) {
    const clean = String(text ?? '').trim();
    if (!clean || !Number.isFinite(at)) return null;
    if (this.memos.some((m) => m.at === at && m.text === clean)) return null;
    const memo = this.add(about, clean, at, also, { discussed, reflexive });
    if (by) memo.by = by;
    this.memos.sort((a, b) => a.at - b.at); // oldest first, as written
    return memo;
  }

  // Memos about one thing, alone or with others, newest first.
  about(kind, ref = null) {
    const same = kind === 'code' ? (r) => r !== null && sameName(r, ref) : (r) => r === ref;
    return this.memos.filter((m) => subjectsOf(m).some((a) => a.kind === kind && same(a.ref))).reverse();
  }

  // Memos about every one of these, such as the two codes compared, newest first.
  aboutAll(subjects) {
    const [first = { kind: 'project', ref: null }, ...others] = subjects;
    return others.reduce((memos, one) => { const about = new Set(this.about(one.kind, one.ref)); return memos.filter((m) => about.has(m)); }, this.about(first.kind, first.ref));
  }

  byId(id) { return this.memos.find((memo) => memo.id === id) ?? null; }

  newestFirst() { return [...this.memos].reverse(); }

  // Expert review RTA-05: the reflexive journal, oldest first.
  get journal() { return this.memos.filter((m) => m.reflexive); }

  get size() { return this.memos.length; }

  // A renamed or merged code takes its memos with it.
  moveCode(code, name) {
    for (const memo of this.memos) for (const one of subjectsOf(memo)) if (one.kind === 'code' && sameName(one.ref, code)) one.ref = name;
  }

  toJSON() { return { memos: this.memos, next: this.next }; }
}
