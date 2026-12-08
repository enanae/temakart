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
// or nothing for a code in no category.
export function codeTint(book, code) {
  const holder = book?.categoryOf(code);
  return holder ? ` style="${hlStyle(holder.colour)}" data-tint` : '';
}
