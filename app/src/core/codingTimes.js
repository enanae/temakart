// When each answer got each code, so a codebook change can show which
// answers were coded before it (epic A2). Kept by answer id and code name;
// no interview text. Codes from before this was kept have no time, and
// count as coded before any change.
const keyOf = (code) => code.trim().toLocaleLowerCase();

export class CodingTimes {
  // byAnswer: { answerId: { code in lower case: milliseconds } }
  constructor(byAnswer = {}) {
    this.byAnswer = Object.fromEntries(Object.entries(byAnswer).map(([id, times]) => [id, { ...times }]));
  }

  static fromJSON(json) { return new CodingTimes(json ?? {}); }

  mark(answerId, code, at = Date.now()) {
    this.byAnswer[answerId] = { ...this.byAnswer[answerId], [keyOf(code)]: at };
  }

  at(answerId, code) { return this.byAnswer[answerId]?.[keyOf(code)] ?? null; }

  forget(answerId, code) {
    const times = this.byAnswer[answerId];
    if (!times) return;
    delete times[keyOf(code)];
    if (!Object.keys(times).length) delete this.byAnswer[answerId];
  }

  // The answers' time moves from `code` to `name`. An answer that already
  // had `name` keeps its own time.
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
