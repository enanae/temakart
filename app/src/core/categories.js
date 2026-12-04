// Categories group a researcher's codes, after coding. Each says what makes
// it different from the others, and pairs of categories can say what
// separates them (the lines on the map). Categories wear the theme
// highlighter colours, six at most at once, as in the style guide.
// Codes are referred to by name, so nothing here holds interview text.
import { HIGHLIGHTERS } from './themes.js';

export const MAX_CATEGORIES = HIGHLIGHTERS.length;

import { sameName } from './names.js';
const pairKey = (a, b) => [a, b].sort().join('|');

export class CategoryBook {
  // categories: [{ id, name, colour, codes: [name], difference }]
  // pairs: { "idA|idB": text }
  constructor({ categories = [], pairs = {}, next = 1 } = {}) {
    this.categories = categories.map((c) => ({ ...c, codes: [...c.codes] }));
    this.pairs = { ...pairs };
    this.next = next;
  }

  static fromJSON(json) { return new CategoryBook(json ?? {}); }

  byId(id) { return this.categories.find((c) => c.id === id); }

  categoryOf(code) { return this.categories.find((c) => c.codes.some((k) => sameName(k, code))) ?? null; }

  // Codes not in any category, in the order given.
  loose(allCodes) { return allCodes.filter((code) => !this.categoryOf(code)); }

  // Throws with a message for the person when the name is empty or taken,
  // or when six categories are already in use.
  create(name) {
    this.checkName(name);
    if (this.categories.length >= MAX_CATEGORIES) throw new Error(`Six categories at most, one per highlighter colour. Move codes into the ones you have, or remove one first.`);
    const colour = HIGHLIGHTERS.find((h) => !this.categories.some((c) => c.colour === h));
    const category = { id: `c${this.next++}`, name: name.trim(), colour, codes: [], difference: '' };
    this.categories.push(category);
    return category;
  }

  rename(category, name) {
    this.checkName(name, category);
    category.name = name.trim();
  }

  checkName(name, except = null) {
    if (!name.trim()) throw new Error('Give the category a name first.');
    if (this.categories.some((c) => c !== except && sameName(c.name, name))) throw new Error(`There is already a category called “${name.trim()}”.`);
  }

  // Returns what restore() needs to put the category back.
  remove(category) {
    const index = this.categories.indexOf(category);
    this.categories.splice(index, 1);
    const pairs = Object.fromEntries(Object.entries(this.pairs).filter(([key]) => key.split('|').includes(category.id)));
    for (const key of Object.keys(pairs)) delete this.pairs[key];
    return { category, index, pairs };
  }

  restore({ category, index, pairs }) {
    // Codes moved elsewhere since the removal go back to this category.
    for (const code of category.codes) {
      const other = this.categoryOf(code);
      if (other) other.codes = other.codes.filter((k) => !sameName(k, code));
    }
    this.categories.splice(Math.min(index, this.categories.length), 0, category);
    Object.assign(this.pairs, pairs);
  }

  // toId: a category id, or null to make the code loose again.
  move(code, toId) {
    const from = this.categoryOf(code);
    if (from) from.codes = from.codes.filter((k) => !sameName(k, code));
    if (toId) this.byId(toId).codes.push(code);
  }

  // A renamed code stays where it was.
  renameCode(code, name) {
    const category = this.categoryOf(code);
    if (category) category.codes = category.codes.map((k) => (sameName(k, code) ? name : k));
  }

  // A merged code leaves its category. The code it joins keeps its own
  // place, or takes the merged code's place when it had none.
  mergeCode(from, into) {
    const place = this.categoryOf(from);
    this.move(from, null);
    if (place && !this.categoryOf(into)) place.codes.push(into);
  }

  setDifference(category, text) { category.difference = text; }

  pairText(a, b) { return this.pairs[pairKey(a.id, b.id)] ?? ''; }

  setPair(a, b, text) {
    if (text.trim()) this.pairs[pairKey(a.id, b.id)] = text.trim();
    else delete this.pairs[pairKey(a.id, b.id)];
  }

  // Every pair of categories, in order: [{ a, b, text }].
  allPairs() {
    return this.categories.flatMap((a, i) => this.categories.slice(i + 1).map((b) => ({ a, b, text: this.pairText(a, b) })));
  }

  // The students in a category: anyone with one of its codes.
  // answersWith(code) -> answer ids; studentOf(answerId) -> student.
  students(category, answersWith, studentOf) {
    return new Set(category.codes.flatMap((code) => answersWith(code)).map(studentOf));
  }

  toJSON() { return { categories: this.categories, pairs: this.pairs, next: this.next }; }
}
