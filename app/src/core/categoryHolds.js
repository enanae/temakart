// Plan 8, part 1: what a category holds when it has no codes of its own, for
// the line under its name. A main category said "no codes yet" over a full
// set of subcategories, and a category of description whose accounts are
// placed said the same in a kind that never codes (six of 15 kinds).
import { levelName, groupWords } from './methods.js';
import { placesAccounts } from './accounts.js';

const some = (n, one, many = /y$/.test(one) ? `${one.slice(0, -1)}ies` : `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

// "5 subcategories, 51 codes" or "50 accounts placed"; '' where the
// category has codes of its own, or nothing at all.
export function heldBelow(project, category) {
  const book = project.categories;
  if (placesAccounts(project.method)) {
    const placed = project.placedIn(category).size;
    return placed ? `${some(placed, 'account')} placed` : '';
  }
  const below = book.childrenOf(category);
  if (category.codes.length || !below.length) return '';
  const name = levelName(project.method, book.heightOf(book.topOf(category)), book.depthOf(category) + 1) ?? groupWords(project.method).one;
  return `${some(below.length, name)}, ${some(book.allCodes(category).length, ...project.codeNoun)}`;
}

// The categories a condensate is written for: Malterud (2012) condenses the
// meaning units of each subgroup, so a group that only holds subgroups has
// none of its own.
export const condensable = (project) => project.categories.ordered().filter((c) => c.codes.length || !project.categories.childrenOf(c).length);
