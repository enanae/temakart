// Codes: short labels a researcher gives answers while reading on her own,
// before any grouping. An answer can have several codes. Codes are kept by
// answer id, so a saved code book never holds interview text.

const sameName = (a, b) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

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
