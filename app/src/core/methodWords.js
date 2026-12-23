// What a method calls things on the screens every method shares: its word
// for a group of codes (theme, category, variable), the names of its levels
// of categories, what a category holds, and what the text written for each
// theme or category is called. Split from methods.js (code health C,
// 13 Dec), which lists the methods; methods.js passes these on, so a
// screen imports them from either file.
import { methodById, kindOf } from './methods.js';

// Epic K3: the method's own word for a group of codes, for the screens
// they share. Methods whose groups are codes (counting methods) group
// codes into categories.
// The names of the levels of categories (design round 5), top first, for
// a tree with 1, 2 or 3 levels, in the method's own words.
const LEVELS = {
  categories: { 2: ['category', 'subcategory'], 3: ['main category', 'category', 'subcategory'] },
  themes: { 2: ['theme', 'subtheme'], 3: ['overarching theme', 'theme', 'subtheme'] },
  'qca/eloKyngas': { 2: ['main category', 'subcategory'], 3: ['main category', 'generic category', 'subcategory'] },
  'qca/graneheim': { 2: ['category', 'subcategory'], 3: ['theme', 'category', 'subcategory'] },
  // Gale et al. 2013: categories under a theme ("a number of categories
  // would fall under each theme").
  'fw/gale': { 2: ['category', 'subcategory'], 3: ['theme', 'category', 'subcategory'] },
  'code groups': { 2: ['code group', 'subgroup'], 3: ['main group', 'code group', 'subgroup'] },
};

// The level name of a category at `depth` (0 at the top) in a tree of
// `height` levels; null in a tree of one level, where it is just a
// category or theme.
export function levelName(method, height, depth) {
  if (height < 2) return null;
  const words = LEVELS[`${method?.id}/${method?.kind}`] ?? LEVELS[method?.called] ?? LEVELS[method?.called === 'themes' ? 'themes' : 'categories'];
  return words[height]?.[depth] ?? null;
}

const SINGULAR = { themes: 'theme', categories: 'category', 'categories of description': 'category of description', 'code groups': 'code group' };
export function groupWords(method) {
  // Design round 48: in quantitative content analysis a category is a variable.
  if (method?.id === 'quant') return { many: 'variables', one: 'variable', Many: 'Variables', One: 'Variable' };
  const many = SINGULAR[method?.called] ? method.called : 'categories';
  const one = SINGULAR[many];
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  return { many, one, Many: cap(many), One: cap(one) };
}

// Design round 47: screens and files every method shares say the method's
// own word (theme, category of description) where they would say
// "category". "Core category" and the codebook's file keys stay as they are.
export function inMethodWords(text, method) {
  const g = groupWords(method);
  if (g.many === 'categories') return text;
  const swap = { category: g.one, categories: g.many, Category: g.One, Categories: g.Many };
  return text.replace(/(?<![Cc]ore )\b(category|categories|Category|Categories)\b(?! of description)/g, (w) => swap[w]);
}

// Design round 44: what a category holds. In grounded theory (not the
// computational kind) a category has a definition and properties, each
// with its dimension as a range (Strauss and Corbin 1990; Corbin and
// Strauss 2015; Charmaz 2014, ch. 7; Glaser 1978). Other methods write
// what makes a category different. Returns null where a method has no
// properties.
export function propertiesLabel(method) {
  if (method?.id !== 'gt' || method.kind === 'computational' || method.kind === 'tjora') return null;
  return method.kind === 'straussian' ? 'Properties and dimensions' : 'Properties';
}

// Design round 53: what the text written for each theme or category is
// called, and whether the method also writes a condensate per code group
// (Malterud's systematic text condensation sets condensate and analysis
// on its kind). null where the method writes none: quantitative content
// analysis ends in tables, summative content analysis in its search terms.
export function writingWords(method) {
  if (!method || method.id === 'quant' || method.id === 'sum') return null;
  const full = methodById(method.id);
  const kind = full ? kindOf(full, method.kind) : null;
  return { analysis: kind?.analysis ?? 'Analysis', condensate: kind?.condensate ?? null };
}
