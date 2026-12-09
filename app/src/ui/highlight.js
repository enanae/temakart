// Design guidelines direction II (8 Dec): a theme or category is the
// user's own highlighter. Its colour is drawn on its name and follows its
// codes wherever they appear, instead of a small colour square beside the
// name (brand mark rule; Gestalt similarity).
import { esc } from './dom.js';

export const hlStyle = (colour) => (colour ? `--hl:var(${colour})` : '');

// A category or theme name in its highlighter.
export const hlName = (category, inner = esc(category.name)) =>
  `<mark class="hl" style="${hlStyle(category.colour)}">${inner}</mark>`;

// The style that tints a code with the colour of the category holding it,
// or nothing for a code in no category (grey = no theme yet). Second look
// (9 Dec, cause C): a code in two categories shows both colours, split.
export function codeTint(book, code) {
  const [first, second] = book?.categoriesOf ? book.categoriesOf(code) : [book?.categoryOf(code)].filter(Boolean);
  if (!first) return '';
  if (!second) return ` style="${hlStyle(first.colour)}" data-tint`;
  return ` style="${hlStyle(first.colour)};--hl2:var(${second.colour})" data-tint="2"`;
}

// What the tint says, for a screen reader: ", in “Theme”" (and the second).
export function codeTintWords(book, code) {
  const holders = book?.categoriesOf ? book.categoriesOf(code) : [];
  return holders.length ? `<span class="srOnly">, in ${holders.map((c) => `“${esc(c.name)}”`).join(' and ')}</span>` : '';
}
