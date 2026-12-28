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
  // Mayring 2014 has main categories, and main categories on a higher level.
  'main categories': { 2: ['main category', 'main category'], 3: ['main category', 'main category', 'main category'] },
};

// Plan 6, week 5: Mayring (2000, 2014) never calls what a passage is coded
// with a code: he forms categories, and groups them into main categories.
// Coding, coder and coding unit are his words, so the verb stays.
const CODES_ARE_CATEGORIES = new Set(['qca/mayringInductive', 'dca/mayringDeductive']);
const codesAreCategories = (method) => CODES_ARE_CATEGORIES.has(`${method?.id}/${method?.kind}`);

// The level name of a category at `depth` (0 at the top) in a tree of
// `height` levels; null in a tree of one level, where it is just a
// category or theme.
export function levelName(method, height, depth) {
  if (height < 2) return null;
  const words = LEVELS[`${method?.id}/${method?.kind}`] ?? LEVELS[method?.called] ?? LEVELS[method?.called === 'themes' ? 'themes' : 'categories'];
  return words[height]?.[depth] ?? null;
}

const SINGULAR = { themes: 'theme', categories: 'category', 'categories of description': 'category of description', 'code groups': 'code group', 'main categories': 'main category' };
export function groupWords(method) {
  // Design round 48: in quantitative content analysis a category is a variable.
  if (method?.id === 'quant') return { many: 'variables', one: 'variable', Many: 'Variables', One: 'Variable' };
  const many = SINGULAR[method?.called] ? method.called : 'categories';
  const one = SINGULAR[many];
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  return { many, one, Many: cap(many), One: cap(one) };
}

// A code as a noun. After these words "codes" is the verb ("the answers your
// partner codes"); a course code is not a code of the analysis.
const CODES = /(?<!\b(?:course|partner|coder|who|each|code) )\bcodes\b/gi;
const CODE = /(?<=\b(?:an?|the|this|that|each|every|any|another|one|other|no|new|same|its|your|apply|in vivo|for each main category and) )code\b|\bcode(?= (?:names?|definition)\b| “| for (?:the|these|sentences?|part)\b)|(?<=^|>)Code(?=$|<)/gi;
const GROUP = /(?<!\b(?:core|main) )\b(category|categories)\b(?! of description)/gi;
const likeCase = (word, model) => (model[0] === model[0].toUpperCase() ? word.charAt(0).toUpperCase() + word.slice(1) : word);

// Design round 47: screens and files every method shares say the method's
// own word (theme, category of description) where they would say
// "category". "Core category" and the codebook's file keys stay as they are.
export function inMethodWords(text, method) {
  const g = groupWords(method);
  if (g.many === 'categories') return text;
  const groups = text.replace(GROUP, (w) => likeCase(/y$/i.test(w) ? g.one : g.many, w));
  if (!codesAreCategories(method)) return groups;
  return groups.replace(CODES, (w) => likeCase('categories', w)).replace(CODE, (w) => likeCase('category', w));
}

// Plan 6, week 5: the same for a sentence with the person's own names in it.
// Used as a tag (words`${n} codes in “${name}”`): only the app's own text is
// changed, never what stands in ${…}, and no attribute but those read aloud.
const HOLE = '\u0000';
const READ_ALOUD = /((?:aria-label|placeholder|title|data-help)=")([^"]*)/g;
export function wordsFor(method) {
  const own = (text) => inMethodWords(text, method);
  const inHtml = (html) => html.split(/(<[^>]*>)/).map((part) => (part.startsWith('<') ? part.replace(READ_ALOUD, (all, name, text) => name + own(text)) : own(part))).join('');
  return (strings, ...values) => inHtml([].concat(strings).join(HOLE)).split(HOLE).map((text, i) => (i ? `${values[i - 1]}${text}` : text)).join('');
}

// The noun as plural() takes it: plural(n, ...codeNoun(method)).
export const codeNoun = (method) => (codesAreCategories(method) ? ['category', 'categories'] : ['code', 'codes']);

// Mayring's deductive analysis (2014, steps D3 and D4.1) calls the codebook a
// coding guideline and its example an anchor example; so do its step, its
// table and its methods section (phrasing check, 25 Dec).
const usesCodingGuideline = (method) => method?.id === 'dca' && method.kind === 'mayringDeductive';
export const codebookName = (method) => (usesCodingGuideline(method) ? 'coding guideline' : 'codebook');
export const exampleName = (method) => (usesCodingGuideline(method) ? 'anchor example' : 'example');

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
