// Focused coding (Charmaz 2014), round 1 design, option A: after initial
// coding, the researcher chooses the most significant or frequent initial
// codes as focused codes, may group other initial codes under them, and
// then codes the answers that have no focused code yet with only those.
// Initial codes stay on the answers: focused codes are a second layer.
import { sameName } from './names.js';

export class FocusedCodes {
  // chosen: [code], in the order chosen. groupedUnder: { initial code:
  // focused code }. noneFits: [answerId] where no focused code fits.
  constructor({ chosen = [], groupedUnder = {}, noneFits = [] } = {}) {
    this.chosen = [...chosen];
    this.groupedUnder = { ...groupedUnder };
    this.noneFits = new Set(noneFits);
  }

  static fromJSON(json) { return new FocusedCodes(json ?? {}); }

  isFocused(code) { return this.chosen.some((c) => sameName(c, code)); }

  // The focused code an initial code is grouped under, or null.
  groupOf(code) {
    const key = Object.keys(this.groupedUnder).find((k) => sameName(k, code));
    return key === undefined ? null : this.groupedUnder[key];
  }

  // Returns whether anything changed. A grouped code that is chosen stops
  // being grouped.
  choose(code) {
    if (this.isFocused(code)) return false;
    this.ungroup(code);
    this.chosen.push(code);
    return true;
  }

  // An answer marked “None fits” that has a focused code after all is no
  // longer marked, such as when a new code is made a focused code.
  fitsNow(codesOf) {
    for (const id of this.noneFits) if (this.focusedOf(codesOf(id)).length) this.noneFits.delete(id);
  }

  // Returns the codes that were grouped under it (they are ungrouped), or
  // null when it was not a focused code.
  unchoose(code) {
    if (!this.isFocused(code)) return null;
    this.chosen = this.chosen.filter((c) => !sameName(c, code));
    const ungrouped = Object.keys(this.groupedUnder).filter((k) => sameName(this.groupedUnder[k], code));
    for (const k of ungrouped) delete this.groupedUnder[k];
    return ungrouped;
  }

  groupUnder(code, focused) {
    if (!this.isFocused(focused)) throw new Error(`“${focused}” is not a focused code.`);
    if (sameName(code, focused)) throw new Error('A code cannot be grouped under itself.');
    if (this.isFocused(code)) throw new Error(`“${code}” is a focused code itself.`);
    this.ungroup(code);
    this.groupedUnder[code] = this.chosen.find((c) => sameName(c, focused));
  }

  // Returns the focused code it was grouped under, or null.
  ungroup(code) {
    const key = Object.keys(this.groupedUnder).find((k) => sameName(k, code));
    if (key === undefined) return null;
    const focused = this.groupedUnder[key];
    delete this.groupedUnder[key];
    return focused;
  }

  // The focused codes an answer's codes carry, directly or by a group.
  focusedOf(codes) {
    const out = [];
    for (const code of codes) {
      const focused = this.isFocused(code) ? this.chosen.find((c) => sameName(c, code)) : this.groupOf(code);
      if (focused && !out.includes(focused)) out.push(focused);
    }
    return out;
  }

  // The answers still to code with focused codes: none yet, and not
  // marked "None fits".
  remaining(answerIds, codesOf) {
    if (!this.chosen.length) return [];
    return answerIds.filter((id) => !this.noneFits.has(id) && !this.focusedOf(codesOf(id)).length);
  }

  // A renamed or merged code keeps its place.
  moveCode(old, name) {
    const wasFocused = this.isFocused(old);
    this.chosen = this.chosen.filter((c) => !sameName(c, old));
    if (wasFocused && !this.isFocused(name)) this.chosen.push(name);
    for (const [k, v] of Object.entries(this.groupedUnder)) if (sameName(v, old)) this.groupedUnder[k] = this.chosen.find((c) => sameName(c, name)) ?? name;
    const focused = this.ungroup(old);
    if (focused && !sameName(focused, name) && !this.isFocused(name)) this.groupedUnder[name] = focused;
    for (const [k, v] of Object.entries(this.groupedUnder)) if (sameName(k, v)) delete this.groupedUnder[k];
  }

  toJSON() { return { chosen: this.chosen, groupedUnder: this.groupedUnder, noneFits: [...this.noneFits] }; }
}
