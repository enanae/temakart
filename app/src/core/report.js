// Epic D0: what the Report step shows first, the method's product. For
// methods that end in categories or themes, that is each one with the
// quotes chosen for it (D1). A quote belongs to a category when its answer
// has one of the category's codes. Pure functions: no interview text is
// copied, quotes are drawn from the answers when shown.
import { sameName } from './names.js';
import { methodById, kindOf } from './methods.js';

// The product each method ends in, as its authors name it (epic D0). The
// key is the method's profile (a kind of thematic analysis has its own); a
// method not here ends in its groups of codes with quotes, until its own
// product is built.
export const PRODUCTS = Object.freeze({
  qca: 'Categories with quotes',
  taCodebook: 'Themes with quotes',
  hyb: 'Themes with quotes',
});

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

// The product's name for this project. called: the method's word for a
// group of codes, such as "themes".
export function productName(project) {
  const method = project.method && methodById(project.method.id);
  const profile = method && (kindOf(method, project.method.kind).profile ?? method.profile);
  if (PRODUCTS[profile]) return PRODUCTS[profile];
  return `${capital(project.method?.called ?? 'themes')} with quotes`;
}

// Each category with the quotes from answers that have one of its codes,
// in the order chosen; then the quotes under no category yet.
// Returns { groups: [{ category, codes, quotes }], loose: [quote] }.
export function quotesByCategory(project) {
  const quotes = project.quotes.quotes;
  const codesOf = (quote) => project.codes.codesOf(quote.answerId);
  const groups = project.categories.categories.map((category) => {
    const inIt = (code) => category.codes.some((c) => sameName(c, code));
    return { category, codes: category.codes, quotes: quotes.filter((q) => codesOf(q).some(inIt)) };
  });
  const loose = quotes.filter((q) => !codesOf(q).some((code) => project.categories.categoryOf(code)));
  return { groups, loose };
}

// How many students have at least one code of the category.
export function studentsIn(project, category, personOf) {
  const people = new Set();
  for (const [answerId, codes] of project.codes.byAnswer) {
    if (codes.some((code) => category.codes.some((c) => sameName(c, code)))) people.add(personOf(answerId));
  }
  people.delete(undefined);
  return people.size;
}
