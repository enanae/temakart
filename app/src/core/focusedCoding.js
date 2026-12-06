// Focused coding (Charmaz 2014), round 1 design, option A: after initial
// coding, the researcher raises the initial codes that carry the most
// weight, folds other initial codes into them, and then sifts the answers
// that carry no focused code yet with only the raised codes. Initial codes
// stay on the answers: focused codes are a second layer over them.
import { sameName } from './names.js';

export class FocusedCodes {
  // raised: [code], in the order raised. folded: { initial code: raised
  // code }. noneFits: [answerId] sifted and given no focused code.
  constructor({ raised = [], folded = {}, noneFits = [] } = {}) {
    this.raised = [...raised];
    this.folded = { ...folded };
    this.noneFits = new Set(noneFits);
  }

  static fromJSON(json) { return new FocusedCodes(json ?? {}); }

  isRaised(code) { return this.raised.some((r) => sameName(r, code)); }

  foldedInto(code) {
    const key = Object.keys(this.folded).find((k) => sameName(k, code));
    return key === undefined ? null : this.folded[key];
  }

  // Returns whether anything changed. A folded code that is raised stops
  // being folded.
  raise(code) {
    if (this.isRaised(code)) return false;
    this.unfold(code);
    this.raised.push(code);
    return true;
  }

  // Returns the codes that were folded into it; they are unfolded too.
  lower(code) {
    if (!this.isRaised(code)) return null;
    this.raised = this.raised.filter((r) => !sameName(r, code));
    const unfolded = Object.keys(this.folded).filter((k) => sameName(this.folded[k], code));
    for (const k of unfolded) delete this.folded[k];
    return unfolded;
  }

  fold(code, into) {
    if (!this.isRaised(into)) throw new Error(`“${into}” is not a focused code.`);
    if (sameName(code, into)) throw new Error('A code cannot be folded into itself.');
    if (this.isRaised(code)) throw new Error(`“${code}” is a focused code; lower it first.`);
    this.unfold(code);
    this.folded[code] = this.raised.find((r) => sameName(r, into));
  }

  // Returns the focused code it was folded into, or null.
  unfold(code) {
    const key = Object.keys(this.folded).find((k) => sameName(k, code));
    if (key === undefined) return null;
    const into = this.folded[key];
    delete this.folded[key];
    return into;
  }

  // The focused codes an answer's initial codes carry, raised or folded.
  focusedOf(codes) {
    const out = [];
    for (const code of codes) {
      const focused = this.isRaised(code) ? this.raised.find((r) => sameName(r, code)) : this.foldedInto(code);
      if (focused && !out.includes(focused)) out.push(focused);
    }
    return out;
  }

  // The answers still to sift: no focused code, and not marked "None fits".
  queue(answerIds, codesOf) {
    if (!this.raised.length) return [];
    return answerIds.filter((id) => !this.noneFits.has(id) && !this.focusedOf(codesOf(id)).length);
  }

  // A renamed or merged code keeps its place in the layer.
  moveCode(old, name) {
    const wasRaised = this.isRaised(old);
    this.raised = this.raised.filter((r) => !sameName(r, old));
    if (wasRaised && !this.isRaised(name)) this.raised.push(name);
    for (const [k, v] of Object.entries(this.folded)) if (sameName(v, old)) this.folded[k] = this.raised.find((r) => sameName(r, name)) ?? name;
    const into = this.unfold(old);
    if (into && !sameName(into, name) && !this.isRaised(name)) this.folded[name] = into;
    for (const [k, v] of Object.entries(this.folded)) if (sameName(k, v)) delete this.folded[k];
  }

  toJSON() { return { raised: this.raised, folded: this.folded, noneFits: [...this.noneFits] }; }
}
