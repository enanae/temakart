// Theories you bring (abductive analysis, Timmermans and Tavory 2012): each
// theory the researcher reads with, and what it would lead her to expect.
// An answer can be marked surprising for one or more of them; the surprise
// is where new theory starts, so the report lists surprises per theory.

// The Read list's prefix for a theory's surprising answers (expert review A6).
export const SURPRISE_SCOPE = 'surprise:';

export class TheoryBook {
  // theories: [{ id, name, predicts, at }], in the order they were added.
  // surprises: { answerId: [theoryId] }. whys: { answerId: { theoryId:
  // text } }, expert review A7: why the answer does not fit the theory, in
  // a line (alternative casing, Timmermans and Tavory 2012).
  constructor({ theories = [], surprises = {}, whys = {}, next = 1 } = {}) {
    this.theories = theories.map((t) => ({ ...t }));
    this.surprises = Object.fromEntries(Object.entries(surprises).map(([answer, ids]) => [answer, [...ids]]));
    this.whys = Object.fromEntries(Object.entries(whys ?? {}).filter(([, w]) => w && typeof w === 'object')
      .map(([answer, w]) => [answer, Object.fromEntries(Object.entries(w).filter(([, text]) => typeof text === 'string' && text.trim()))]));
    this.next = next;
  }

  // Why the answer does not fit the theory, '' when not written.
  whyOf(answerId, theoryId) { return this.whys[answerId]?.[theoryId] ?? ''; }

  // Returns whether the text changed.
  setWhy(answerId, theoryId, text) {
    const clean = text.trim();
    if (clean === this.whyOf(answerId, theoryId)) return false;
    const w = { ...(this.whys[answerId] ?? {}) };
    if (clean) w[theoryId] = clean; else delete w[theoryId];
    if (Object.keys(w).length) this.whys[answerId] = w; else delete this.whys[answerId];
    return true;
  }

  static fromJSON(json) { return new TheoryBook(json ?? {}); }

  // Expert review A6: the Read list's choice for one theory's surprises.
  static scopeOf(theoryId) { return `${SURPRISE_SCOPE}${theoryId}`; }

  get size() { return this.theories.length; }

  byId(id) { return this.theories.find((t) => t.id === id) ?? null; }

  add(name, predicts = '', at = Date.now()) {
    const clean = name.trim();
    if (!clean) throw new Error('Name the theory first.');
    const same = this.theories.find((t) => t.name.toLowerCase() === clean.toLowerCase());
    if (same) throw new Error(`You already have “${same.name}”.`);
    const theory = { id: `t${this.next++}`, name: clean, predicts: predicts.trim(), at };
    this.theories.push(theory);
    return theory;
  }

  // Returns what changed, in words, or null when nothing did.
  update(id, { name, predicts }) {
    const theory = this.byId(id);
    if (!theory) return null;
    const cleanName = name.trim();
    if (!cleanName) throw new Error('A theory needs a name.');
    if (this.theories.some((t) => t.id !== id && t.name.toLowerCase() === cleanName.toLowerCase())) throw new Error(`You already have “${cleanName}”.`);
    const changes = [];
    if (cleanName !== theory.name) changes.push(`renamed “${theory.name}” to “${cleanName}”`);
    if (predicts.trim() !== theory.predicts) changes.push(`changed what “${cleanName}” predicts`);
    theory.name = cleanName;
    theory.predicts = predicts.trim();
    return changes.length ? changes.join(' and ') : null;
  }

  // Takes the theory and its surprises away; returns the theory.
  remove(id) {
    const theory = this.byId(id);
    if (!theory) return null;
    this.theories = this.theories.filter((t) => t.id !== id);
    for (const [answer, ids] of Object.entries(this.surprises)) {
      const left = ids.filter((t) => t !== id);
      if (left.length) this.surprises[answer] = left; else delete this.surprises[answer];
      this.setWhy(answer, id, '');
    }
    return theory;
  }

  isSurprising(answerId, theoryId) { return (this.surprises[answerId] ?? []).includes(theoryId); }

  // The theories an answer surprises, in the theories' order.
  surprisedBy(answerId) {
    const ids = this.surprises[answerId] ?? [];
    return this.theories.filter((t) => ids.includes(t.id));
  }

  // Returns whether the answer is now marked surprising for the theory.
  toggleSurprise(answerId, theoryId) {
    if (!this.byId(theoryId)) throw new Error('No such theory.');
    const ids = this.surprises[answerId] ?? [];
    const on = !ids.includes(theoryId);
    const left = on ? [...ids, theoryId] : ids.filter((t) => t !== theoryId);
    if (left.length) this.surprises[answerId] = left; else delete this.surprises[answerId];
    if (!on) this.setWhy(answerId, theoryId, '');
    return on;
  }

  // The answers that surprise one theory.
  surprisesFor(theoryId) {
    return Object.entries(this.surprises).filter(([, ids]) => ids.includes(theoryId)).map(([answer]) => answer);
  }

  get surprisingAnswers() { return Object.keys(this.surprises).length; }

  toJSON() { return { theories: this.theories, surprises: this.surprises, whys: this.whys, next: this.next }; }
}
