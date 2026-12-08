// Design round 55, part 2 (method review, cause 3): each method's result
// is written in the one writing tool of design round 53, about the
// method's own unit as well as its categories. These texts are kept here,
// each a holder of an analysis (paragraphs and placed quotes, as in
// core/analysis.js), keyed by what it is about:
// - 'storyline': grounded theory's storyline around the core category
//   (Strauss and Corbin 1990; Charmaz 2014: memos sorted into the theory).
// - 'theory:<id>': abductive analysis, for each theory brought, why the
//   surprising answers do not fit it and what would explain them
//   (Timmermans and Tavory 2012).
// - 'interpretation': the framework method's typologies, associations and
//   explanations, read across the matrix (Gale et al. 2013).
// - 'word:<key>': summative content analysis, what the uses of a search
//   term mean in context (Hsieh and Shannon 2005).

export class FindingBook {
  // items: { id: { id, name, analysis } }
  constructor({ items = {} } = {}) {
    this.items = Object.fromEntries(Object.entries(items).map(([id, item]) => [id, { id, name: item.name ?? '', ...(item.analysis ? { analysis: item.analysis.map((b) => ({ ...b })) } : {}) }]));
  }

  static fromJSON(json) { return new FindingBook(json ?? {}); }

  // The holder for a subject, made when first asked for; its name follows
  // the subject (a theory renamed renames its text).
  holder(id, name) {
    const item = this.items[id] ?? (this.items[id] = { id, name });
    item.name = name;
    return item;
  }

  byId(id) { return this.items[id] ?? null; }

  get all() { return Object.values(this.items); }

  toJSON() { return { items: this.items }; }
}

// The subjects a kind writes about besides its categories, in the order
// they lead the report: [{ id, name, prompt }].
export function findingSubjects(project) {
  const m = project.method;
  if (!m) return [];
  if (m.id === 'gt' && m.kind !== 'computational') {
    return [{ id: 'storyline', name: 'Storyline', prompt: 'The story of the core category: how the other categories relate to it, in your words (Strauss and Corbin 1990).' }];
  }
  if (m.id === 'abd') {
    return project.theories.theories.map((t) => ({ id: `theory:${t.id}`, name: `Surprises for “${t.name}”`, prompt: 'Why these answers do not fit the theory, and what would explain them (Timmermans and Tavory 2012).', theoryId: t.id }));
  }
  if (m.id === 'fw') {
    return [{ id: 'interpretation', name: 'Interpretation', prompt: 'Typologies, associations and explanations, read across the rows and down the columns of the matrix (Gale et al. 2013).' }];
  }
  if (m.id === 'sum') {
    return project.studiedWords.map((key) => ({ id: `word:${key}`, name: `What “${key}” means`, prompt: 'What the uses of this search term mean in context, and how that differs between uses (Hsieh and Shannon 2005).', word: key }));
  }
  return [];
}
