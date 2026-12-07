// Design round 30, part 3: which codings were applied from a computer
// suggestion (Suggestions, similar answers, answers close to a code), so
// the chip can show it until the person has looked again, and the
// codebook can count, show and undo them (Schroeder et al. 2025: suggested
// codings must stay visible). Kept by answer id and code name, no text.
const keyOf = (code) => code.trim().toLocaleLowerCase();

export class SuggestedCodings {
  // byAnswer: { answerId: { code in lower case: { at, seen } } }
  constructor(byAnswer = {}) {
    this.byAnswer = {};
    for (const [id, codes] of Object.entries(byAnswer ?? {})) {
      const kept = Object.entries(codes ?? {}).filter(([, v]) => v && Number.isFinite(v.at));
      if (kept.length) this.byAnswer[id] = Object.fromEntries(kept.map(([code, v]) => [code, { at: v.at, seen: Boolean(v.seen) }]));
    }
  }

  static fromJSON(json) { return new SuggestedCodings(json); }

  mark(answerId, code, at = Date.now()) {
    this.byAnswer[answerId] = { ...this.byAnswer[answerId], [keyOf(code)]: { at, seen: false } };
  }

  has(answerId, code) { return Boolean(this.byAnswer[answerId]?.[keyOf(code)]); }

  // Applied from a suggestion and not looked at again since.
  unseen(answerId, code) { return this.byAnswer[answerId]?.[keyOf(code)]?.seen === false; }

  // The person opened the answer and kept its codes: the mark on the chip goes.
  see(answerId) {
    for (const v of Object.values(this.byAnswer[answerId] ?? {})) v.seen = true;
  }

  forget(answerId, code) {
    const codes = this.byAnswer[answerId];
    if (!codes) return;
    delete codes[keyOf(code)];
    if (!Object.keys(codes).length) delete this.byAnswer[answerId];
  }

  // The marks move with a renamed or merged code. An answer that already
  // had `name` from the person keeps it as the person's.
  move(code, name, answerIds, hadName = () => false) {
    if (keyOf(code) === keyOf(name)) return;
    for (const id of answerIds) {
      const from = this.byAnswer[id]?.[keyOf(code)];
      this.forget(id, code);
      if (from && !hadName(id) && !this.has(id, name)) this.byAnswer[id] = { ...this.byAnswer[id], [keyOf(name)]: from };
    }
  }

  // The answers (of answerIds, those with the code) applied from suggestions.
  answersFrom(code, answerIds) { return answerIds.filter((id) => this.has(id, code)); }

  toJSON() { return this.byAnswer; }
}
