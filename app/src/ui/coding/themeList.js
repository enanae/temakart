// Backlog 12.3 (26 Dec 2026): only one theme's codes could be seen at a time,
// so a code was held against ten themes from memory. Every theme now shows
// all its codes in one list, beside the code being placed (constant
// comparison, Charmaz 2014; external cognition, Zhang and Norman 1994). A
// theme opens in its own place, and stays open while others are opened, so
// two can also be read closely beside each other. It took the place of the
// row of tiles (plan 2, B1), whose keys 1-9 and Move here it keeps.
import { $, $$, esc } from '../dom.js';
import { keepTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { BENCH } from '../bench.js';
import { groupWords, propertiesLabel } from '../../core/methods.js';
import { hlStyle } from '../highlight.js';
import { codesIn, categorySize } from './categorySize.js';
import { alsoHereHtml, codeItem, moveHereHtml } from './boardCodes.js';

// Where categories have properties, each is read and written in a view of its
// own (eachCategory.js) and not on the board.
export const readsCategories = (ws) => Boolean(propertiesLabel(ws.project.method));

const KEYS = 9; // the keys 1-9 move a code to the first nine themes

// Options show their level by a dash per level, so the tree reads in a list.
export const indent = (book, category) => '– '.repeat(book.depthOf(category));

// The new-category field stays in view however many codes there are (Ane,
// 2026-12-04): it stands over the board and does not scroll with the themes.
export function newThemeRow(ws) {
  const book = ws.project.categories;
  const under = book.ordered().filter((c) => book.depthOf(c) + 1 < book.maxLevels());
  const g = groupWords(ws.project.method);
  const picked = ws.pickedCodes();
  return `<div class="newTile newThemeRow">
    <form class="newTheme" id="newCategory">
      <input class="field" id="categoryField" data-focus="categoryField" ${keepTyped()} placeholder="New ${g.one}, in your own words" aria-label="New ${g.one}" aria-describedby="categoryError" autocomplete="off">
      ${under.length ? `<label class="small groupLabel"><span>Group under</span><select class="field small" id="newCategoryParent" data-focus="newCategoryParent">
        <option value="">(top level)</option>${under.map((c) => `<option value="${c.id}"${ws.newCategoryParent === c.id ? ' selected' : ''}>${indent(book, c)}${esc(c.name)}</option>`).join('')}</select></label>` : ''}
      <button class="btn small make" type="submit" data-focus="categoryField">New ${g.one}${picked.length ? ` with ${plural(picked.length, ...ws.project.codeNoun)}` : ''}</button>
      <p class="formError" id="categoryError" role="alert"></p>
    </form>
  </div>`;
}

// The number key that moves a code to the theme, where it has one.
function keyOf(ws, category) {
  const at = ws.project.categories.top.indexOf(category);
  return at < KEYS ? at + 1 : '';
}

// The button that opens and closes a theme, at the same place either way.
// Closed it holds the name; open, the name beside it can be written in. Where
// a category is read and written in a view of its own, it opens that.
export function themeOpenButton(ws, category) {
  if (readsCategories(ws)) return `<button class="btn small themeName" data-read-category="${category.id}" data-focus="themeOpen-${category.id}"><kbd class="keysOnly" aria-hidden="true">${keyOf(ws, category)}</kbd>${esc(category.name)}</button>`;
  const open = ws.isThemeOpen(category.id);
  return `<button class="btn small themeName themeOpen" data-theme-open="${category.id}" data-focus="themeOpen-${category.id}" aria-expanded="${open}"${open ? ` aria-label="${esc(category.name)}"` : ''}><kbd class="keysOnly" aria-hidden="true">${keyOf(ws, category)}</kbd>${open ? '' : esc(category.name)}</button>`;
}

// Move here stands where the size was, so a press moves nothing.
export const themeEnd = (ws, category) => `<span class="themeEnd">${moveHereHtml(ws, category.id) || `<span class="small">${esc(categorySize(ws, category))}</span>`}</span>`;

// Every name in view over the list, whatever is scrolled to (blind walk, 26
// Dec: 7 of 12 missed them; overview first, then detail, Shneiderman 1996).
// A name brings its theme into view, and a code can be dropped on it.
const FITS = 3; // so few themes are in view without it
export function themeNames(ws) {
  const { top } = ws.project.categories;
  if (top.length <= FITS) return '';
  return `<nav class="themeNames" data-arrows aria-label="Go to a ${groupWords(ws.project.method).one}">${top.map((c) => `<button class="btn small themeName" style="${hlStyle(c.colour)}" data-theme-go="${c.id}" data-drop="${c.id}" data-focus="themeGo-${c.id}">${esc(c.name)}</button>`).join('')}</nav>`;
}

function goToTheme(body, id) {
  const card = $(`.cats > [data-drop="${CSS.escape(id)}"]`, body);
  const list = card.parentElement;
  list.scrollTop += card.getBoundingClientRect().top - list.getBoundingClientRect().top;
  $('.themeName', card).focus({ preventScroll: true });
}

const chipsHtml = (ws, category, codes) => (codes.length ? `<div class="codes" data-arrows role="group" aria-label="${esc(ws.project.words`Codes in ${category.name}`)}">${codes.map((code) => codeItem(ws, code, category)).join('')}</div>` : '');

function subThemeHtml(ws, category) {
  return `<div class="closedSub" data-drop="${category.id}"><span class="small" data-own>${esc(category.name)}</span>${chipsHtml(ws, category, codesIn(ws, category))}</div>${subThemesHtml(ws, category)}`;
}

const subThemesHtml = (ws, category) => ws.project.categories.childrenOf(category).map((c) => subThemeHtml(ws, c)).join('');

export function closedTheme(ws, category) {
  const inside = chipsHtml(ws, category, codesIn(ws, category)) + subThemesHtml(ws, category);
  return `<div class="cat closed" style="${hlStyle(category.colour)}" data-drop="${category.id}" role="group" aria-label="${esc(category.name)}">
    <div class="name">${themeOpenButton(ws, category)}${readsCategories(ws) ? alsoHereHtml(ws, category.id) : ''}${themeEnd(ws, category)}</div>
    <div class="closedCodes"${inside ? ' data-own' : ''}>${inside || ws.project.words('<span class="small">Drag codes here, or press codes and then Move here.</span>')}</div>
  </div>`;
}

// A theme made just now, opened from the overview or closed again is brought
// into view, once the lists have their height (bench.js, one frame later).
function bringIntoView(body, ws) {
  const asked = ws.takeThemeToShow();
  if (!asked) return;
  if (asked.benchOnly && !matchMedia(BENCH).matches) return; // on a phone the field it was made in would leave the screen
  requestAnimationFrame(() => requestAnimationFrame(() => $(`.cats > [data-drop="${CSS.escape(asked.id)}"]`, body)?.scrollIntoView({ block: 'nearest' })));
}

export function wireThemeList(body, ws) {
  for (const button of $$('[data-theme-open]', body)) button.onclick = () => ws.toggleTheme(button.dataset.themeOpen, button.dataset.focus);
  for (const button of $$('[data-read-category]', body)) button.onclick = () => ws.readCategory(ws.project.categories.byId(button.dataset.readCategory));
  for (const button of $$('[data-theme-go]', body)) button.onclick = () => goToTheme(body, button.dataset.themeGo);
  bringIntoView(body, ws);
}
