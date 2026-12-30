// What a category has besides what is written on it: how many students it
// holds, where it stands among the others, and the way to remove it. The same
// fold on the grouping board and where one category is read (eachCategory.js).
import { esc } from '../dom.js';
import { groupWords } from '../../core/methods.js';
import { rulerHtml } from '../ruler.js';
import { indent } from './themeList.js';

// Design round 5, option A: "Group under" on each category, like codes in
// focused coding. Only the places that keep the levels within the limit.
function groupUnderHtml(ws, category) {
  const book = ws.project.categories;
  const places = book.placesFor(category);
  if (!places.length && !category.parent) return '';
  return `<label class="small groupLabel"><span>Group under</span>
    <select class="field small" data-parent="${category.id}" data-focus="parent-${category.id}" aria-label="Group “${esc(category.name)}” under">
      <option value=""${category.parent ? '' : ' selected'}>(top level)</option>
      ${places.map((c) => `<option value="${c.id}"${category.parent === c.id ? ' selected' : ''}>${indent(book, c)}${esc(c.name)}</option>`).join('')}
    </select></label>`;
}

function sizeHtml(ws, category) {
  if (!ws.project.countsShown()) return '';
  const book = ws.project.categories;
  const students = ws.categoryStudents(category).size;
  const most = Math.max(1, ...book.ordered().map((c) => ws.categoryStudents(c).size));
  return `<span class="catSize">${rulerHtml(students, most)}<span>${ws.ofStudents(students)}${book.childrenOf(category).length ? ', counting the ones under it' : ''}</span></span> `;
}

// inside: what else the method keeps in the fold.
export function detailsHtml(ws, category, inside = '') {
  return `<details class="catMore" data-cat-more="${category.id}"${ws.catOpen?.has(category.id) ? ' open' : ''}>
      <summary class="small">${sizeHtml(ws, category)}<span class="catMoreLabel">Details</span></summary>
      ${groupUnderHtml(ws, category)}
      ${inside}
      <div class="catFoot"><button class="btn small away" data-remove-cat="${category.id}" data-focus="removecat-${category.id}">Remove ${groupWords(ws.project.method).one}</button></div>
    </details>`;
}
