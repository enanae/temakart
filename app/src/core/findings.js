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
// - 'theme:<n>': Graneheim and Lundman's themes, the latent content, a
//   thread of underlying meaning through the categories (Graneheim and
//   Lundman 2004); each named by the person, with the categories it runs
//   through (round 16 walk, cause 4).

export class FindingBook {
  // items: { id: { id, name, analysis } }
  constructor({ items = {} } = {}) {
    this.items = Object.fromEntries(Object.entries(items).map(([id, item]) => [id, { id, name: item.name ?? '', ...(item.analysis ? { analysis: item.analysis.map((b) => ({ ...b })) } : {}), ...(Array.isArray(item.categories) ? { categories: item.categories.filter((c) => typeof c === 'string') } : {}) }]));
  }

  // ---- latent themes (Graneheim and Lundman 2004) ----
  get themes() { return Object.values(this.items).filter((item) => item.id.startsWith('theme:')); }

  addTheme(name) {
    const clean = name.trim();
    if (!clean) throw new Error('Name the theme first.');
    if (this.themes.some((t) => t.name.toLowerCase() === clean.toLowerCase())) throw new Error(`You already have the theme “${clean}”.`);
    const n = this.themes.reduce((most, t) => Math.max(most, Number(t.id.slice(6)) || 0), 0) + 1;
    const theme = { id: `theme:${n}`, name: clean, categories: [] };
    this.items[theme.id] = theme;
    return theme;
  }

  // Returns whether the theme now runs through the category.
  toggleThemeCategory(theme, categoryId) {
    const on = !theme.categories.includes(categoryId);
    theme.categories = on ? [...theme.categories, categoryId] : theme.categories.filter((c) => c !== categoryId);
    return on;
  }

  removeTheme(theme) { delete this.items[theme.id]; }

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

// Round 16 walk, cause 4: each grounded theory kind writes its result in
// its own words and with its own source (the constructivist storyline cited
// Strauss and Corbin). The id stays 'storyline', so written text is kept.
const STORYLINES = {
  straussian: { name: 'Storyline', prompt: 'The story of the core category: how the other categories relate to it, in your words (Strauss and Corbin 1990).' },
  // Plan 4, week 3 (teachers, two rounds): "storyline" is Strauss and
  // Corbin's word, and Charmaz treats a single core category as optional.
  constructivist: { name: 'Integrating the categories', prompt: 'How your theoretical categories fit together and what process they show, from your sorted memos and diagrams; a core category is optional (Charmaz 2014).' },
  classic: { name: 'Theory around the core variable', prompt: 'How the core variable explains what the students are mainly concerned with, and how the other categories relate to it, written from your sorted memos (Glaser 1978).' },
  tjora: { name: 'Concepts', prompt: 'Each concept and what it says in answer to your research question, tested against the code groups below it (Tjora 2021).' },
};

// The subjects a kind writes about besides its categories, in the order
// they lead the report: [{ id, name, prompt }].
export function findingSubjects(project) {
  const m = project.method;
  if (!m) return [];
  if (m.id === 'gt' && STORYLINES[m.kind]) return [{ id: 'storyline', ...STORYLINES[m.kind] }];
  if (m.id === 'abd') {
    return project.theories.theories.map((t) => ({ id: `theory:${t.id}`, name: `Surprises for “${t.name}”`, prompt: 'Why these answers do not fit the theory, and what would explain them (Timmermans and Tavory 2012).', theoryId: t.id }));
  }
  if (m.id === 'fw') {
    return [{ id: 'interpretation', name: 'Interpretation', prompt: 'Typologies, associations and explanations, read across the rows and down the columns of the matrix (Gale et al. 2013).' }];
  }
  if (m.id === 'qca' && m.kind === 'graneheim') {
    return project.findings.themes.map((t) => ({ id: t.id, name: t.name, prompt: 'The underlying meaning that runs through its categories, in your words (Graneheim and Lundman 2004).' }));
  }
  if (m.id === 'sum') {
    return project.studiedWords.map((key) => ({ id: `word:${key}`, name: `What “${key}” means`, prompt: 'What the uses of this search term mean in context, and how that differs between uses (Hsieh and Shannon 2005).', word: key }));
  }
  return [];
}
