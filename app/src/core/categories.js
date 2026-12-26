// Categories group a researcher's codes, after coding. Each says what makes
// it different from the others, and pairs of categories can say what
// separates them (the lines on the map). Categories wear the theme
// highlighter colours. There are ten (six until version 1.3: ten categories
// then shared five or six, and two that shared one looked related); from
// the eleventh top-level category on, a colour is used again (the least
// used one), so a run with many named patterns is not cut off.
// Codes are referred to by name, so nothing here holds interview text.
// Levels (design round 5, option A): a category can be grouped under
// another, up to three levels of categories above the codes (Elo and
// Kyngäs's subcategories, generic and main categories; Braun and Clarke's
// subthemes, themes and overarching themes; King's hierarchical template).
// A category below the top wears its top category's colour.
import { HIGHLIGHTERS } from './themes.js';

export const MAX_LEVELS = 3;

import { sameName } from './names.js';
const pairKey = (a, b) => [a, b].sort().join('|');
const key = (code) => code.trim().toLocaleLowerCase();
// Writes down the numbers a category had by place (design round 51).
function numbered(category) {
  if (category.numbers) return;
  category.numbers = Object.fromEntries(category.codes.map((c, k) => [key(c), k + 1]));
  category.nextValue = category.codes.length + 1;
}

// The code's number in its category (a variable's value number, design
// round 51): 1 for the first value; null when the code is not in it.
export function valueNumberOf(category, code) {
  if (category.numbers) return category.numbers[key(code)] ?? null;
  const at = category.codes.findIndex((k) => sameName(k, code));
  return at < 0 ? null : at + 1;
}

export const isOrdinal = (category) => category?.measurement === 'ordinal';

export class CategoryBook {
  // categories: [{ id, name, colour, codes: [name], difference, parent,
  //   structural?, added?, sameLevel?, properties? }]
  // properties (grounded theory, design round 44): [{ id, name, from, to,
  //   at }], a category's characteristics, each with its dimension as a
  //   range from one end to the other (Strauss and Corbin 1990; Corbin and
  //   Strauss 2015; Charmaz 2014). at: when it was added, so the saturation
  //   table can say when a category last gained a property.
  // parent: the id of the category it is grouped under, or null.
  // definition: a theme's definition, apart from its central idea, which is
  //   its difference (reflexive thematic analysis; core/themeTexts.js).
  // pairs: { "idA|idB": text }
  // order: top-level category ids, least to most inclusive (the
  // phenomenographic outcome space; Marton and Booth 1997, Åkerlind 2005).
  // In phenomenography, difference is the referential aspect (what it is
  // seen as), structural the structural aspect (what is discerned and in
  // focus), added what a level takes in that the levels below do not, and
  // sameLevel puts a category beside the one below it, not above.
  // numbers, nextValue, measurement (design round 51): in quantitative
  //   content analysis a category is a variable and its codes its values.
  //   numbers: { code in lower case: value number }; a value keeps its
  //   number, and a number is never used again (nextValue), so a data file
  //   exported earlier keeps its meaning (as SPSS value labels, Neuendorf
  //   2017, ch. 5). The codes stay in number order. A category without
  //   numbers numbers its codes by place, as before round 51; the first
  //   change writes those numbers down. measurement: 'ordinal' when the
  //   values are in order (Stevens 1946), else absent (nominal).
  // dimensions (design round 45): Åkerlind's dimensions of variation, rows
  // across the outcome space: [{ id, name, cells: { categoryId: text } }].
  constructor({ categories = [], pairs = {}, next = 1, order = [], dimensions = [], definitionsApart = false } = {}) {
    this.categories = categories.map((c) => ({ ...c, codes: [...c.codes], parent: c.parent ?? null, ...(c.properties ? { properties: c.properties.map((p) => ({ ...p })) } : {}), ...(c.numbers ? { numbers: { ...c.numbers } } : {}), ...(c.analysis ? { analysis: c.analysis.map((b) => ({ ...b })) } : {}) }));
    this.pairs = { ...pairs };
    this.next = next;
    this.order = [...order];
    this.definitionsApart = definitionsApart; // core/themeTexts.js
    this.dimensions = dimensions.filter((d) => d && typeof d.name === 'string').map((d) => ({ id: String(d.id), name: d.name, cells: { ...(d.cells ?? {}) } }));
    this.separateColours();
  }

  // ---- dimensions of variation (Åkerlind 2005, 2012) ----
  addDimension(name) {
    const clean = String(name ?? '').trim();
    if (!clean) throw new Error('Name the dimension first.');
    if (this.dimensions.some((d) => sameName(d.name, clean))) throw new Error(`There is already a dimension called “${clean}”.`);
    const dimension = { id: `d${this.next++}`, name: clean, cells: {} };
    this.dimensions.push(dimension);
    return dimension;
  }

  dimensionById(id) { return this.dimensions.find((d) => d.id === id) ?? null; }

  setDimensionCell(dimension, categoryId, text) {
    const clean = String(text ?? '');
    if (clean.trim()) dimension.cells[categoryId] = clean; else delete dimension.cells[categoryId];
  }

  removeDimension(dimension) { this.dimensions = this.dimensions.filter((d) => d !== dimension); }

  // ---- the outcome space ----
  // The top-level categories, least inclusive first.
  outcomeOrder() {
    const top = this.top;
    const placed = this.order.map((id) => top.find((c) => c.id === id)).filter(Boolean);
    return [...placed, ...top.filter((c) => !placed.includes(c))];
  }

  // Levels from the lowest: [{ level, categories }].
  levels() {
    const out = [];
    for (const category of this.outcomeOrder()) {
      if (out.length && category.sameLevel) out.at(-1).categories.push(category);
      else out.push({ level: out.length + 1, categories: [category] });
    }
    return out;
  }

  // step: -1 one place lower, +1 one place higher. Returns whether it moved.
  moveInOrder(category, step) {
    const order = this.outcomeOrder();
    const at = order.indexOf(category);
    const to = at + step;
    if (at < 0 || to < 0 || to >= order.length) return false;
    [order[at], order[to]] = [order[to], order[at]];
    this.order = order.map((c) => c.id);
    if (to === 0) category.sameLevel = false; // the lowest has nothing below it
    if (at === 0) order[0].sameLevel = false;
    return true;
  }

  setAspect(category, field, text) {
    if (!['difference', 'structural', 'added'].includes(field)) throw new Error(`No such field: ${field}`);
    category[field] = text;
  }

  static fromJSON(json) { return new CategoryBook(json ?? {}); }

  byId(id) { return this.categories.find((c) => c.id === id); }

  categoryOf(code) { return this.categories.find((c) => c.codes.some((k) => sameName(k, code))) ?? null; }

  // Design round 57: in kinds whose rules let a label sit in more than one
  // place (parents: 'many'), a code can be in several categories.
  categoriesOf(code) { return this.categories.filter((c) => c.codes.some((k) => sameName(k, code))); }

  // ---- levels ----
  parentOf(category) { return category.parent ? this.byId(category.parent) ?? null : null; }

  childrenOf(category) { return this.categories.filter((c) => c.parent === (category?.id ?? null)); }

  get top() { return this.childrenOf(null); }

  // 0 at the top level.
  depthOf(category) {
    let depth = 0;
    for (let c = this.parentOf(category); c; c = this.parentOf(c)) depth += 1;
    return depth;
  }

  topOf(category) {
    let c = category;
    while (this.parentOf(c)) c = this.parentOf(c);
    return c;
  }

  // Levels of categories from this one down: 1 with no subcategories.
  heightOf(category) { return 1 + Math.max(0, ...this.childrenOf(category).map((c) => this.heightOf(c))); }

  descendantsOf(category) { return this.childrenOf(category).flatMap((c) => [c, ...this.descendantsOf(c)]); }

  // Design round 57: how deep the tree may go. The project sets levelsOf
  // from the kind's rules (template analysis goes deeper); never under three.
  maxLevels() { return Math.max(MAX_LEVELS, this.levelsOf?.() ?? MAX_LEVELS); }

  // The category with every category under it, in the order they show.
  ordered() { return this.top.flatMap((c) => [c, ...this.descendantsOf(c)]); }

  // Its own codes and the codes of every category under it.
  allCodes(category) { return [category, ...this.descendantsOf(category)].flatMap((c) => c.codes); }

  // Categories a category can be grouped under: not itself or one under
  // it, and only where the levels stay within maxLevels().
  placesFor(category) {
    const below = new Set(this.descendantsOf(category).map((c) => c.id));
    const height = this.heightOf(category);
    return this.ordered().filter((c) => c !== category && !below.has(c.id) && this.depthOf(c) + 1 + height <= this.maxLevels());
  }

  // parentId: a category id, or null for the top level.
  setParent(category, parentId) {
    if ((category.parent ?? null) === (parentId ?? null)) return;
    if (parentId) {
      const parent = this.byId(parentId);
      if (!this.placesFor(category).includes(parent)) throw new Error(`“${category.name}” cannot go under “${parent?.name}”: at most ${this.maxLevels()} levels, and never under itself or one of its own.`);
      category.parent = parentId;
      this.colourTree(category, this.topOf(parent).colour);
      return;
    }
    category.parent = null;
    this.colourTree(category, this.freeColour(category));
  }

  // An unused highlighter, or else the one the fewest top-level categories
  // wear (the first of those), so colours repeat as evenly as they can.
  freeColour(except = null) {
    const uses = new Map(HIGHLIGHTERS.map((h) => [h, 0]));
    for (const c of this.top) if (c !== except && uses.has(c.colour)) uses.set(c.colour, uses.get(c.colour) + 1);
    const fewest = Math.min(...uses.values());
    return HIGHLIGHTERS.find((h) => uses.get(h) === fewest);
  }

  // Projects saved when there were fewer colours: a category that repeats an
  // earlier one's colour gets a free one, as long as there are any.
  separateColours() {
    const seen = new Set();
    for (const category of this.top) {
      if (seen.has(category.colour) && this.top.length <= HIGHLIGHTERS.length) this.colourTree(category, this.freeColour(category));
      seen.add(category.colour);
    }
  }

  colourTree(category, colour) {
    for (const c of [category, ...this.descendantsOf(category)]) c.colour = colour;
  }

  // A code tree from another program (REFI-QDA: NVivo's parent codes):
  // a code with codes under it becomes a category of the same name, with
  // the codes under it as its codes. stored(name) gives the code as this
  // project has it, or null when the project does not have it; only codes
  // the project has are placed, and a code already in a category stays
  // where it is. Below the third level, codes go in the third-level
  // category.
  // tree: [{ name, children }]. Returns { made, placed } counts.
  bringInTree(tree, stored) {
    const report = { made: 0, placed: 0 };
    const has = (node) => stored(node.name) !== null || node.children.some(has);
    const codesIn = (node) => [stored(node.name), ...node.children.flatMap(codesIn)].filter((c) => c !== null);
    const put = (code, category) => {
      if (this.categoryOf(code)) return;
      this.putIn(category, code);
      report.placed++;
    };
    const place = (node, parent) => {
      if (!has(node)) return;
      const code = stored(node.name);
      if (!node.children.some(has)) { if (parent && code !== null) put(code, parent); return; }
      const depth = parent ? this.depthOf(parent) + 1 : 0; // 0 = top level
      if (depth >= this.maxLevels()) { for (const c of codesIn(node)) put(c, parent); return; }
      let category = this.categories.find((c) => sameName(c.name, node.name));
      if (!category) {
        category = this.create(node.name, parent?.id ?? null);
        report.made++;
      }
      if (code !== null) put(code, category);
      for (const child of node.children) place(child, category);
    };
    for (const node of tree) place(node, null);
    return report;
  }

  // Codes not in any category, in the order given.
  loose(allCodes) { return allCodes.filter((code) => !this.categoryOf(code)); }

  // Throws with a message for the person when the name is empty or taken,
  // or when the place it would go is too deep.
  // parentId: the category to group it under, or null for the top level.
  create(name, parentId = null) {
    this.checkName(name);
    const parent = parentId ? this.byId(parentId) : null;
    if (parent && this.depthOf(parent) + 1 >= this.maxLevels()) throw new Error(`At most ${this.maxLevels()} levels. Group it under a category higher up.`);
    const colour = parent ? this.topOf(parent).colour : this.freeColour();
    const category = { id: `c${this.next++}`, name: name.trim(), colour, codes: [], difference: '', parent: parent?.id ?? null };
    this.categories.push(category);
    return category;
  }

  rename(category, name) {
    this.checkName(name, category);
    category.name = name.trim();
  }

  checkName(name, except = null) {
    if (!name.trim()) throw new Error('Type a name for the category first.');
    if (this.categories.some((c) => c !== except && sameName(c.name, name))) throw new Error(`There is already a category called “${name.trim()}”.`);
  }

  // Returns what restore() needs to put the category back. The categories
  // under it move up one level, to where it was.
  remove(category) {
    const children = this.childrenOf(category);
    for (const child of children) child.parent = category.parent ?? null;
    const index = this.categories.indexOf(category);
    this.categories.splice(index, 1);
    // The first one up keeps the removed category's colour.
    if (!category.parent) children.forEach((child, k) => this.colourTree(child, k ? this.freeColour() : category.colour));
    const pairs = Object.fromEntries(Object.entries(this.pairs).filter(([key]) => key.split('|').includes(category.id)));
    for (const key of Object.keys(pairs)) delete this.pairs[key];
    return { category, index, pairs, children: children.map((c) => c.id) };
  }

  // many: the kind lets a code sit in several categories, so codes placed
  // elsewhere since stay there too.
  restore({ category, index, pairs, children = [] }, { many = false } = {}) {
    // Codes moved elsewhere since the removal go back to this category.
    for (const code of many ? [] : category.codes) {
      const other = this.categoryOf(code);
      if (other) this.takeOut(other, code);
    }
    this.categories.splice(Math.min(index, this.categories.length), 0, category);
    for (const id of children) { const child = this.byId(id); if (child) child.parent = category.id; }
    this.colourTree(category, category.parent ? this.topOf(category).colour : category.colour);
    Object.assign(this.pairs, pairs);
  }

  // toId: a category id, or null to make the code loose again. fromId: take
  // it out of that category only (a code in several), else out of all.
  move(code, toId, fromId = null) {
    const from = fromId ? [this.byId(fromId)].filter(Boolean) : this.categoriesOf(code);
    for (const category of from) this.takeOut(category, code);
    if (toId && !this.categoriesOf(code).some((c) => c.id === toId)) this.putIn(this.byId(toId), code);
  }

  // Design round 57: the code stays where it is and is also put in toId.
  alsoIn(code, toId) {
    const to = this.byId(toId);
    if (!to || this.categoriesOf(code).includes(to)) return false;
    this.putIn(to, code);
    return true;
  }

  // A renamed code stays where it was, with its number.
  renameCode(code, name) {
    for (const category of this.categoriesOf(code)) this.renameIn(category, code, name);
  }

  renameIn(category, code, name) {
    numbered(category);
    const number = category.numbers[key(code)];
    delete category.numbers[key(code)];
    category.numbers[key(name)] = number;
    category.codes = category.codes.map((k) => (sameName(k, code) ? name : k));
  }

  // A merged code leaves its category. The code it joins keeps its own
  // place, or takes the merged code's place when it had none.
  mergeCode(from, into) {
    const places = this.categoriesOf(from);
    this.move(from, null);
    if (!this.categoryOf(into)) for (const place of places) this.putIn(place, into);
  }

  // ---- values of a variable (design round 51) ----
  putIn(category, code) {
    numbered(category);
    category.codes.push(code);
    category.numbers[key(code)] = category.nextValue++;
  }

  takeOut(category, code) {
    numbered(category);
    category.codes = category.codes.filter((k) => !sameName(k, code));
    delete category.numbers[key(code)];
  }

  numberOf(category, code) { return valueNumberOf(category, code); }

  isOrdinal(category) { return isOrdinal(category); }

  setOrdinal(category, ordinal) {
    if (ordinal) category.measurement = 'ordinal'; else delete category.measurement;
  }

  // Design round 57 (expert review D8): a category whose codes are values
  // that exclude each other, one per answer (Mayring 2014, scaling
  // structuring). In quantitative content analysis every category is so.
  setExclusive(category, on) {
    if (on) category.exclusive = true; else delete category.exclusive;
  }

  // step: -1 one place lower, +1 one place higher. The two values swap
  // places and numbers, so the numbers follow the order. Returns the value
  // it swapped with, or null when it is already at that end.
  moveValue(category, code, step) {
    const at = category.codes.findIndex((k) => sameName(k, code));
    const to = at + step;
    if (at < 0 || to < 0 || to >= category.codes.length) return null;
    numbered(category);
    const other = category.codes[to];
    [category.codes[at], category.codes[to]] = [other, category.codes[at]];
    const n = category.numbers;
    [n[key(code)], n[key(other)]] = [n[key(other)], n[key(code)]];
    return other;
  }

  setDifference(category, text) { category.difference = text; }

  setDefinition(category, text) { category.definition = text; }

  // ---- properties and dimensions (design round 44) ----
  propertiesOf(category) { return category.properties ?? []; }

  // Throws with a message for the person when the name is empty or taken.
  addProperty(category, name, at) {
    const clean = name.trim();
    if (!clean) throw new Error('Type a name for the property first.');
    if (this.propertiesOf(category).some((p) => sameName(p.name, clean))) throw new Error(`“${category.name}” already has a property called “${clean}”.`);
    category.properties ??= [];
    const property = { id: `p${this.next++}`, name: clean, from: '', to: '', at };
    category.properties.push(property);
    return property;
  }

  // One line for exports: "pace: from sudden to gradual; who notices".
  propertiesLine(category) {
    const range = (p) => (p.from.trim() || p.to.trim() ? `: from ${p.from.trim() || '…'} to ${p.to.trim() || '…'}` : '');
    return this.propertiesOf(category).map((p) => `${p.name}${range(p)}`).join('; ');
  }

  property(category, id) { return this.propertiesOf(category).find((p) => p.id === id) ?? null; }

  // field: name, from or to. A name cannot be emptied or taken twice.
  setProperty(category, property, field, text) {
    if (!['name', 'from', 'to'].includes(field)) throw new Error(`No such field: ${field}`);
    if (field === 'name') {
      const clean = text.trim();
      if (!clean) throw new Error('A property needs a name. Remove it instead.');
      if (this.propertiesOf(category).some((p) => p !== property && sameName(p.name, clean))) throw new Error(`“${category.name}” already has a property called “${clean}”.`);
    }
    property[field] = text;
  }

  removeProperty(category, property) {
    category.properties = this.propertiesOf(category).filter((p) => p !== property);
  }

  pairText(a, b) { return this.pairs[pairKey(a.id, b.id)] ?? ''; }

  setPair(a, b, text) {
    if (text.trim()) this.pairs[pairKey(a.id, b.id)] = text.trim();
    else delete this.pairs[pairKey(a.id, b.id)];
  }

  // Every pair of categories, in order: [{ a, b, text }].
  allPairs() {
    return this.categories.flatMap((a, i) => this.categories.slice(i + 1).map((b) => ({ a, b, text: this.pairText(a, b) })));
  }

  // The students in a category: anyone with one of its codes, or a code
  // of a category under it.
  // answersWith(code) -> answer ids; studentOf(answerId) -> student.
  students(category, answersWith, studentOf) {
    return new Set(this.allCodes(category).flatMap((code) => answersWith(code)).map(studentOf));
  }

  toJSON() { return { categories: this.categories, pairs: this.pairs, next: this.next, order: this.order, dimensions: this.dimensions, definitionsApart: this.definitionsApart }; }
}
