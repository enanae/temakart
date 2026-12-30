// Epic D0: what the Report step shows first, the method's product. For
// methods that end in categories or themes, that is each one with the
// quotes chosen for it (D1). A quote belongs to a category when its answer
// has one of the category's codes. Pure functions: no interview text is
// copied, quotes are drawn from the answers when shown.
import { sameName } from './names.js';
import { placesAccounts } from './accounts.js';
import { methodById, kindOf, writingWords } from './methods.js';
import { analysisTexts, placedQuotes } from './analysis.js';

// The product each method ends in, as its authors name it (epic D0). The
// key is the method's profile (a kind of thematic analysis has its own); a
// method not here ends in its groups of codes with quotes, until its own
// product is built.
export const PRODUCTS = Object.freeze({
  qca: 'Categories with quotes',
  taCodebook: 'Themes with quotes',
  hyb: 'Themes with quotes',
  taReflexive: 'Themes with quotes, beside the memos by date',
  taReliability: 'Themes with counts, agreement and quotes',
  gt: 'Theory: the core category, how the categories relate, and the memos by date',
  phen: 'Outcome space: categories of description, what separates them, and quotes',
  phenAccounts: 'Outcome space: categories of description, what separates them, and quotes',
  dca: 'Categories with quotes, and the answers no code fits',
  quant: 'Frequency tables and agreement between coders',
  abd: 'Surprises for each theory you bring, and the categories with quotes',
  fw: 'Framework matrix and quotes',
  sum: 'Word counts and concordance lines',
});

const WITHOUT_AGREEMENT = Object.freeze({
  taReliability: 'Themes with counts and quotes; agreement between coders not measured',
  quant: 'Frequency tables; agreement between coders not measured',
});
const hasSecondCoder = (project) => [project.coders, project.finalCoders].some((test) => Boolean(test?.partner && !test.partner.self));

// What the product is built from first. groups (the default): each
// category or theme with its quotes. matrix: the framework matrix, one
// sheet per theme, then the themes with their quotes. words: the words
// studied, with counts, codes and lines; no groups of codes.
export const MAIN = Object.freeze({ GROUPS: 'groups', MATRIX: 'matrix', WORDS: 'words', TABLES: 'tables' });
// Expert review Q10: quantitative content analysis reports frequency tables first.
const MAINS = { fw: MAIN.MATRIX, sum: MAIN.WORDS, quant: MAIN.TABLES };

// What each product shows besides its groups of codes with quotes.
// counts: students per group; agreement: between two coders; separates:
// what separates the categories of description; memos: the memo trail;
// noCode: answers read that no code fits; surprises: the answers marked
// surprising for each theory brought (abductive analysis); relations:
// how categories or codes relate, and the core category (theoretical or
// axial coding); notSaturated: the categories judged to lack something, and
// what was done about it (grounded theory); unused: theory codes no answer has, a finding in itself
// (Fereday and Muir-Cochrane 2006; Hsieh and Shannon 2005); patterns: the
// patterns named in Pattern detection with their size, how many were read
// and the blind check (Nelson 2020: patterns are reported with the data
// they were found in and the test on answers they were not built on).
export const EXTRAS = Object.freeze({
  taReflexive: ['memos'],
  taReliability: ['counts', 'agreement'],
  gt: ['relations', 'notSaturated', 'memos'],
  phen: ['separates'],
  phenAccounts: ['separates'],
  dca: ['noCode', 'unused'],
  abd: ['surprises', 'explanations', 'memos'],
  hyb: ['relations', 'unused'],
  quant: ['agreement'],
  gtComputational: ['patterns', 'memos'],
});

export function profileOf(project) {
  const method = project.method && methodById(project.method.id);
  return method ? kindOf(method, project.method.kind).profile ?? method.profile : null;
}

export const extrasOf = (project) => EXTRAS[profileOf(project)] ?? [];

// Design round 55: the parts that lead the report, before the categories
// with quotes: the method's own result (Strauss and Corbin 1990, Charmaz
// 2014: a theory around a core category; Timmermans and Tavory 2012: a
// theorisation of surprising findings).
const LEADS = { gt: ['relations'], abd: ['surprises', 'explanations'], gtComputational: ['patterns'] };
// Expert review D14: Mayring's deductive route ends in Counts per category,
// so its report leads with the counts.
const KIND_LEADS = { mayringDeductive: ['counts'] };
export const leadOf = (project) => KIND_LEADS[project.method?.kind] ?? LEADS[profileOf(project)] ?? [];
export const mainOf = (project) => MAINS[profileOf(project)] ?? MAIN.GROUPS;

// Whether the report has an analysis text for each of its categories.
export const writesAnalysis = (project) => Boolean(project.method && writingWords(project.method)) && mainOf(project) !== MAIN.WORDS;

// How many categories have analysis text: { done, of }, or null where the
// method writes none. A fact to go by, never a judgement that it is enough.
export function analysisCount(project) {
  const { categories } = project.categories;
  if (!writesAnalysis(project) || !categories.length) return null;
  return { done: categories.filter((c) => analysisTexts(c).length).length, of: categories.length };
}

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The product's name for this project. called: the method's word for a
// group of codes, such as "themes".
// planned: before the work starts (the method choice), where what is not
// made yet is what the method asks for, not something missing.
export function productName(project, { planned = false } = {}) {
  const profile = profileOf(project);
  // Week 5 (3 of 3 evaluators, quant teacher): the heading names agreement
  // only once a second coder's coding is in; until then it says so.
  if (WITHOUT_AGREEMENT[profile] && !planned && !hasSecondCoder(project)) return WITHOUT_AGREEMENT[profile];
  // Plan 4, week 3 (teachers): the constructivist kind in Charmaz's words.
  if (project.method?.id === 'gt' && project.method.kind === 'constructivist') return 'Theoretical categories, how they relate, and the memos by date';
  // Plan 8: Mayring's deductive categories hold no codes.
  if (project.method?.kind === 'mayringDeductive') return 'Main categories with counts and quotes, and the answers no category fits';
  if (PRODUCTS[profile]) return PRODUCTS[profile];
  // Check walk of round 16 cause 4: Graneheim and Lundman's report is led
  // by the themes (latent content), then the categories.
  if (project.method?.id === 'qca' && project.method.kind === 'graneheim') return planned || project.findings?.themes?.length ? 'Themes and categories with quotes' : 'Categories with quotes';
  return `${capital(project.method?.called ?? 'themes')} with quotes`;
}

// The codes a quote stands for (design round 6): the whole answer's codes
// and the codes of every coded segment the quote overlaps. A quote that
// overlaps no coded segment of an answer coded only in parts stands for
// all the answer's codes, so no quote is lost from the report.
export function codesOfQuote(project, quote) {
  const { codes } = project;
  const whole = codes.wholeCodesOf(quote.answerId);
  const overlapping = codes.segmentsOf(quote.answerId).filter((s) => s.from < quote.to && quote.from < s.to).flatMap((s) => s.codes);
  if (!whole.length && !overlapping.length) return codes.codesOf(quote.answerId);
  return [...whole, ...overlapping.filter((c) => !whole.some((w) => sameName(w, c)))];
}

// The categories a quote stands under: those that hold one of its codes, and
// where it was chosen for a theme, only that theme and the ones under it. A
// quote whose theme is gone, or no longer holds its codes, stands under all.
// A quote placed in a theme's text stands under that theme whatever its codes,
// or it would be missing from the file.
export function categoriesOfQuote(project, quote) {
  const codes = codesOfQuote(project, quote);
  const holding = project.categories.categories.filter((category) => category.codes.some((c) => codes.some((x) => sameName(x, c))));
  const chosen = holding.filter((category) => withThoseAbove(project.categories, category).some(({ id }) => quote.themes?.includes(id)));
  const shown = chosen.length ? chosen : holding;
  return project.categories.categories.filter((category) => shown.includes(category) || placedQuotes(category).includes(quote.id));
}

function withThoseAbove(book, category) {
  const above = book.parentOf(category);
  return above ? [category, ...withThoseAbove(book, above)] : [category];
}

// The quotes chosen for a category or for one under it.
export function quotesFor(project, category) {
  return project.quotes.quotes.filter((quote) => categoriesOfQuote(project, quote).some((c) => withThoseAbove(project.categories, c).includes(category)));
}

// Each category with the quotes from answers that have one of its codes,
// in the order chosen; then the quotes under no category yet.
// Returns { groups: [{ category, codes, quotes }], loose: [quote] }.
// With levels (design round 5), the categories come in tree order, each
// with its number (1, 1.1, 1.1.1) and depth; a category's quotes are those
// of its own codes, so no quote shows twice.
export function quotesByCategory(project) {
  const quotes = project.quotes.quotes;
  const standsUnder = new Map(quotes.map((quote) => [quote, categoriesOfQuote(project, quote)]));
  const book = project.categories;
  const numbers = numberTree(book);
  // Whole accounts placed (Åkerlind): a quote follows its student's place.
  const accounts = placesAccounts(project.method);
  const groups = book.ordered().map((category) => {
    const belongs = accounts ? (q) => project.placedIn(category).has(String(q.personId)) : (q) => standsUnder.get(q).includes(category);
    return { category, codes: category.codes, quotes: quotes.filter(belongs), number: numbers.get(category.id), depth: book.depthOf(category) };
  });
  const placed = accounts ? project.placedStudents() : null;
  const loose = quotes.filter((q) => (accounts ? !placed.has(String(q.personId)) : !standsUnder.get(q).length));
  return { groups, loose };
}

// Design round 28: passages to choose quotes from, in the report, for one
// category: the coded segments and the whole answers that carry one of
// its codes (or a code of a category under it), not yet quoted.
// inOrder(answerIds): in the order lists of answers have on the screen. textOf(answerId) gives the answer's original text.
export function quoteCandidates(project, category, textOf, { most = 10, inOrder = (ids) => ids } = {}) {
  const codes = project.categories.allCodes(category);
  const inIt = (list) => list.some((code) => codes.some((c) => sameName(c, code)));
  const quoted = new Set(quotesFor(project, category).map((q) => `${q.answerId}|${q.from}|${q.to}`));
  const found = [];
  for (const answerId of inOrder([...project.codes.byAnswer.keys()])) {
    const text = textOf(answerId);
    if (text == null) continue;
    if (inIt(project.codes.wholeCodesOf(answerId))) found.push({ answerId, from: 0, to: text.length });
    for (const s of project.codes.segmentsOf(answerId)) if (inIt(s.codes)) found.push({ answerId, from: s.from, to: s.to });
  }
  const fresh = found.filter((p) => !quoted.has(`${p.answerId}|${p.from}|${p.to}`));
  return { passages: fresh.slice(0, most), more: Math.max(0, fresh.length - most) };
}

// "1", "1.2", "1.2.1": each category's place in the tree.
export function numberTree(book) {
  const numbers = new Map();
  const walk = (list, prefix) => list.forEach((c, k) => {
    const number = `${prefix}${k + 1}`;
    numbers.set(c.id, number);
    walk(book.childrenOf(c), `${number}.`);
  });
  walk(book.top, '');
  return numbers;
}

// How many students have at least one code of the category, or of a
// category under it.
export function studentsIn(project, category, personOf) {
  if (project.countsByPlacement?.()) return project.placedIn(category).size;
  const people = new Set();
  const all = project.categories.allCodes(category);
  for (const [answerId, codes] of project.codes.byAnswer) {
    if (codes.some((code) => all.some((c) => sameName(c, code)))) people.add(personOf(answerId));
  }
  people.delete(undefined);
  return people.size;
}
