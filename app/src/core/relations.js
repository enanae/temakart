// Theoretical coding and axial coding (design round 4, option A): relations
// between categories or codes, named in the method's own words, a core
// category, and the order the researcher sorts her memos into
// (theoretical sorting). Glaser (1978) gives coding families, of which the
// six Cs are the best known; the three-part paradigm model is Corbin and Strauss (2015);
// Charmaz (2014) uses Glaser's families as options, not rules.

export const RELATION_WORDS = Object.freeze({
  glaser: ['is a cause of', 'is the context of', 'is a contingency of', 'is a consequence of', 'varies with', 'is a condition for'],
  paradigm: ['is a condition for', 'is an action or interaction in', 'is a consequence of'],
});
export const RELATES_TO = 'relates to';

// The relation words a method's kind offers, "relates to" last.
export function relationWords(method) {
  // Design round 36: in constructivist grounded theory theoretical codes are
  // optional (Charmaz 2014), so your own words ("relates to" and a memo) come first.
  if (method?.id === 'gt' && method.kind === 'constructivist') return [RELATES_TO, ...RELATION_WORDS.glaser];
  if (method?.id === 'gt') return [...(method.kind === 'straussian' ? RELATION_WORDS.paradigm : RELATION_WORDS.glaser), RELATES_TO];
  return [RELATES_TO];
}

// Whether the method names a core category (Strauss and Corbin's selective
// coding; Glaser's core variable; Charmaz may have one).
export const hasCoreCategory = (method) => method?.id === 'gt';

const sameThing = (a, b) => a.kind === b.kind && (a.kind === 'code' ? a.ref.toLowerCase() === b.ref.toLowerCase() : a.ref === b.ref);

export class RelationBook {
  // relations: [{ id, from: { kind, ref }, to: { kind, ref }, words, at }];
  // kind 'category' (ref: category id) or 'code' (ref: code name).
  // core: { kind, ref } or null. memoOrder: [memo id], the sorted outline.
  // Glaser's selective coding (design round 5, A2): `related` are the codes
  // the person ticked as relating to the core category; `notRelevant` the
  // answers marked as not about the core.
  // memoPiles: { memoId: categoryId or '' }, expert review GT16: memos
  // sorted into piles under the categories (Glaser 1978: sorting memos by
  // category, on paper or a table), the outline read pile by pile.
  constructor({ relations = [], core = null, memoOrder = [], memoPiles = {}, next = 1, related = [], notRelevant = [] } = {}) {
    this.relations = relations.map((r) => ({ ...r, from: { ...r.from }, to: { ...r.to } }));
    this.core = core ? { ...core } : null;
    this.memoOrder = [...memoOrder];
    this.memoPiles = Object.fromEntries(Object.entries(memoPiles ?? {}).filter(([, v]) => typeof v === 'string'));
    this.next = next;
    this.related = [...related];
    this.notRelevant = new Set(notRelevant);
  }

  // ---- selective coding ----
  isRelated(code) { return this.related.some((c) => c.toLowerCase() === code.toLowerCase()); }

  setRelated(code, on) {
    if (on === this.isRelated(code)) return false;
    this.related = on ? [...this.related, code] : this.related.filter((c) => c.toLowerCase() !== code.toLowerCase());
    return true;
  }

  // The codes selective coding codes for: the core's own codes (a category's
  // codes and those under it, or the core code) and the ticked ones.
  // book: the CategoryBook; codeNames: every code.
  selectiveCodes(book, codeNames) {
    const core = !this.core ? [] : this.core.kind === 'code' ? [this.core.ref] : (book.byId(this.core.ref) ? book.allCodes(book.byId(this.core.ref)) : []);
    const all = [...core, ...this.related];
    return codeNames.filter((name) => all.some((c) => c.toLowerCase() === name.toLowerCase()));
  }

  static fromJSON(json) { return new RelationBook(json ?? {}); }

  byId(id) { return this.relations.find((r) => r.id === id) ?? null; }

  add(from, words, to, at = Date.now()) {
    if (sameThing(from, to)) throw new Error('Choose two different things to relate.');
    if (!words.trim()) throw new Error('Choose how they relate.');
    if (this.relations.some((r) => sameThing(r.from, from) && sameThing(r.to, to) && r.words === words)) throw new Error('You have this relation already.');
    const relation = { id: `r${this.next++}`, from: { ...from }, to: { ...to }, words, at };
    this.relations.push(relation);
    return relation;
  }

  remove(id) {
    const relation = this.byId(id);
    this.relations = this.relations.filter((r) => r.id !== id);
    return relation;
  }

  // Relations that involve one thing.
  involving(thing) { return this.relations.filter((r) => sameThing(r.from, thing) || sameThing(r.to, thing)); }

  // A renamed or merged code keeps its relations.
  moveCode(old, name) {
    this.related = this.related.map((c) => (c.toLowerCase() === old.toLowerCase() ? name : c)).filter((c, i, all) => all.findIndex((d) => d.toLowerCase() === c.toLowerCase()) === i);
    for (const r of this.relations) for (const end of [r.from, r.to]) if (end.kind === 'code' && end.ref.toLowerCase() === old.toLowerCase()) end.ref = name;
    if (this.core?.kind === 'code' && this.core.ref.toLowerCase() === old.toLowerCase()) this.core.ref = name;
  }

  // A removed category takes its relations with it.
  dropCategory(id) {
    this.relations = this.relations.filter((r) => !(r.from.kind === 'category' && r.from.ref === id) && !(r.to.kind === 'category' && r.to.ref === id));
    if (this.core?.kind === 'category' && this.core.ref === id) this.core = null;
  }

  // The memos in the sorted order: memos sorted first, then the rest,
  // oldest first. memos: [{ id }].
  sortedMemos(memos) {
    const byId = new Map(memos.map((m) => [m.id, m]));
    const sorted = this.memoOrder.filter((id) => byId.has(id)).map((id) => byId.get(id));
    return [...sorted, ...memos.filter((m) => !this.memoOrder.includes(m.id))];
  }

  // The pile a memo is in: the one it was put in, else the first category
  // it is about, else '' (no pile yet). categories: the CategoryBook.
  pileOf(memo, categories) {
    const put = this.memoPiles[memo.id];
    if (put !== undefined) return put && categories.byId(put) ? put : '';
    const about = [memo.about, ...(memo.also ?? [])].filter(Boolean).find((s) => s.kind === 'category' && categories.byId(s.ref));
    return about ? about.ref : '';
  }

  // Returns whether the memo moved.
  putInPile(memo, categoryId, categories) {
    if (this.pileOf(memo, categories) === categoryId) return false;
    this.memoPiles[memo.id] = categoryId;
    return true;
  }

  // The outline: [{ categoryId, memos }], one pile per category in the
  // categories' order, then the memos in no pile; memos in sorted order.
  piles(memos, categories) {
    const sorted = this.sortedMemos(memos);
    const ids = [...categories.categories.map((c) => c.id), ''];
    return ids.map((categoryId) => ({ categoryId, memos: sorted.filter((m) => this.pileOf(m, categories) === categoryId) }));
  }

  // Moves a memo one place up (-1) or down (+1) in the sorted order; with
  // categories, past the next memo in its own pile.
  moveMemo(memos, id, by, categories = null) {
    const order = this.sortedMemos(memos).map((m) => m.id);
    const at = order.indexOf(id);
    if (at < 0) return false;
    const byId = new Map(memos.map((m) => [m.id, m]));
    const pile = categories ? this.pileOf(byId.get(id), categories) : null;
    let to = at + by;
    while (categories && to >= 0 && to < order.length && this.pileOf(byId.get(order[to]), categories) !== pile) to += by;
    if (to < 0 || to >= order.length) return false;
    [order[at], order[to]] = [order[to], order[at]];
    this.memoOrder = order;
    return true;
  }

  toJSON() { return { relations: this.relations, core: this.core, memoOrder: this.memoOrder, memoPiles: this.memoPiles, next: this.next, related: this.related, notRelevant: [...this.notRelevant] }; }
}
