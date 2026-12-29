// One thing kept for a code on an answer, by answer id and code name. No
// interview text is kept here.
const keyOf = (code) => code.trim().toLocaleLowerCase();

export class PerAnswerAndCode {
  // byAnswer: { answerId: { code in lower case: value } }
  constructor(byAnswer = {}) {
    this.byAnswer = Object.fromEntries(Object.entries(byAnswer).map(([id, values]) => [id, { ...values }]));
  }

  static fromJSON(json) { return new this(json ?? {}); }

  mark(answerId, code, value) {
    this.byAnswer[answerId] = { ...this.byAnswer[answerId], [keyOf(code)]: value };
  }

  at(answerId, code) { return this.byAnswer[answerId]?.[keyOf(code)] ?? null; }

  forget(answerId, code) {
    const values = this.byAnswer[answerId];
    if (!values) return;
    delete values[keyOf(code)];
    if (!Object.keys(values).length) delete this.byAnswer[answerId];
  }

  // The answers' values move from `code` to `name`. An answer that already
  // had `name` keeps its own.
  move(code, name, answerIds) {
    if (keyOf(code) === keyOf(name)) return;
    for (const id of answerIds) {
      const from = this.at(id, code);
      const own = this.at(id, name);
      this.forget(id, code);
      if (own !== null) continue;
      if (from !== null) this.mark(id, name, from);
    }
  }

  toJSON() { return this.byAnswer; }
}
