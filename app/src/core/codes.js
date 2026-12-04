// Codes: short labels a researcher gives answers while reading on her own,
// before any grouping. An answer can have several codes. Codes are kept by
// answer id, so a saved code book never holds interview text.

import { sameName } from './names.js';

export class CodeBook {
  // byAnswer: { answerId: [code, ...] }
  constructor(byAnswer = {}) {
    this.byAnswer = new Map(Object.entries(byAnswer).map(([id, codes]) => [id, [...codes]]));
  }

  static fromJSON(json) { return new CodeBook(json ?? {}); }

  codesOf(answerId) { return this.byAnswer.get(answerId) ?? []; }

  // All codes, in the spelling first used.
  names() {
    const names = [];
    for (const codes of this.byAnswer.values()) {
      for (const code of codes) if (!names.some((n) => sameName(n, code))) names.push(code);
    }
    return names;
  }

  // An existing code with the same name, whatever its capitals, is reused.
  // Returns the code as stored, or null when the answer already has it.
  add(answerId, name) {
    const typed = name.trim();
    if (!typed) throw new Error('Type a code first.');
    const code = this.names().find((n) => sameName(n, typed)) ?? typed;
    const codes = this.codesOf(answerId);
    if (codes.some((c) => sameName(c, code))) return null;
    this.byAnswer.set(answerId, [...codes, code]);
    return code;
  }

  remove(answerId, code) {
    const left = this.codesOf(answerId).filter((c) => !sameName(c, code));
    if (left.length) this.byAnswer.set(answerId, left); else this.byAnswer.delete(answerId);
  }

  // The code as stored, or null when no answer has it.
  find(name) { return this.names().find((n) => sameName(n, name)) ?? null; }

  // Gives every answer with `code` the new name instead. The name may only
  // differ in capitals; a name another code has needs merge().
  rename(code, name) {
    const typed = name.trim();
    if (!typed) throw new Error('Give the code a name first.');
    const other = this.find(typed);
    if (other && !sameName(other, code)) throw new Error(`There is already a code called “${other}”. Merge the two codes instead.`);
    this.replace(code, typed, this.answersWith(code));
    return typed;
  }

  // Every answer with `from` gets `into` instead. Returns how many answers
  // changed.
  merge(from, into) {
    if (sameName(from, into)) throw new Error('Choose another code to merge with.');
    const ids = this.answersWith(from);
    this.replace(from, this.find(into) ?? into.trim(), ids);
    return ids.length;
  }

  // Moves the chosen answers from `code` to `to`, which may be new.
  move(code, to, answerIds) {
    const typed = to.trim();
    if (!typed) throw new Error('Give the new code a name first.');
    if (sameName(code, typed)) throw new Error('Choose a different name for the new code.');
    const has = new Set(this.answersWith(code));
    const ids = answerIds.filter((id) => has.has(id));
    if (!ids.length) throw new Error('Choose at least one answer to move.');
    this.replace(code, this.find(typed) ?? typed, ids);
    return ids;
  }

  // In each answer, `code` becomes `name`, kept in place and never twice.
  replace(code, name, answerIds) {
    for (const id of answerIds) {
      const codes = this.codesOf(id);
      const at = codes.findIndex((c) => sameName(c, code));
      if (at < 0) continue;
      const next = [...codes];
      if (codes.some((c, k) => k !== at && sameName(c, name))) next.splice(at, 1);
      else next[at] = name;
      this.byAnswer.set(id, next);
    }
  }

  answersWith(code) {
    return [...this.byAnswer].filter(([, codes]) => codes.some((c) => sameName(c, code))).map(([id]) => id);
  }

  // How many students have each code, most first. studentOf(answerId).
  countsByStudent(studentOf) {
    return this.names()
      .map((code) => ({ code, students: new Set(this.answersWith(code).map(studentOf)).size }))
      .sort((a, b) => b.students - a.students || a.code.localeCompare(b.code));
  }

  toJSON() { return Object.fromEntries(this.byAnswer); }
}
