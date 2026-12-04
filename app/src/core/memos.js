// Memos: dated notes the researcher writes on a code, a category, an answer
// or the whole project, so her reasoning is kept where it happened (epic
// A3; the memo habit of grounded theory and reflexive thematic analysis).
// A memo is never changed after it is written; a new one is added instead,
// so the dates tell how the thinking moved.
import { sameName } from './names.js';

export const MEMO_KINDS = Object.freeze(['code', 'category', 'answer', 'project']);

export class MemoBook {
  // memos: [{ id, at, about: { kind, ref }, text }], oldest first.
  // ref: the code's name, the category's id, the answer's id, or null.
  constructor({ memos = [], next = 1 } = {}) {
    this.memos = memos.map((m) => ({ ...m, about: { ...m.about } }));
    this.next = next;
  }

  static fromJSON(json) { return new MemoBook(json ?? {}); }

  add(about, text, at = Date.now()) {
    const clean = text.trim();
    if (!clean) throw new Error('Write the memo first.');
    if (!MEMO_KINDS.includes(about.kind)) throw new Error(`A memo cannot be about “${about.kind}”.`);
    const memo = { id: `m${this.next++}`, at, about: { kind: about.kind, ref: about.ref ?? null }, text: clean };
    this.memos.push(memo);
    return memo;
  }

  // Memos about one thing, newest first.
  about(kind, ref = null) {
    const same = kind === 'code' ? (r) => r !== null && sameName(r, ref) : (r) => r === ref;
    return this.memos.filter((m) => m.about.kind === kind && same(m.about.ref)).reverse();
  }

  newestFirst() { return [...this.memos].reverse(); }

  get size() { return this.memos.length; }

  // A renamed or merged code takes its memos with it.
  moveCode(code, name) {
    for (const memo of this.memos) if (memo.about.kind === 'code' && sameName(memo.about.ref, code)) memo.about.ref = name;
  }

  toJSON() { return { memos: this.memos, next: this.next }; }
}
