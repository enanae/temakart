// Backlog 7.8 (28 Dec 2026, calmer screens in large projects). Each round had
// given the theme steps a list of themes of its own: tiles over Reviewing
// themes, names under the step in the list of steps, headings in the work. With
// ten themes the same names stood two or three times on one screen and pushed
// the answers below it. Now one column beside the work holds the names, at the
// same place in Reviewing themes, Defining and naming and Writing up (spatial
// memory; Shneiderman 1996, overview first). Of three arrangements walked with
// 19 simulated users, 8 of 17 chose this one.
//
// The theme opened in one step is the one open in the next (ws.themeInWork).
//
// A thing in the column: { id, nameHtml, colour, share, spoken, count, left };
// share is [done, of], or null where the method keeps no count.
import { $$, esc } from './dom.js';
import { hlStyle } from './highlight.js';
import { WIDE } from './wide.js';

export const hasRoomForColumn = () => matchMedia(WIDE).matches;

// Empty, partly filled or full: how far a theme is, without a number to compare.
export const markHtml = ([done, of]) => `<i class="columnMark" style="--share:${of ? Math.round((100 * done) / of) : 0}%"></i>`;

const sideHtml = ({ count, share }) => (count ? `<span class="columnCount">${esc(count)}</span>` : '') + (share ? markHtml(share) : '');
const spokenHtml = (words) => (words ? `<span class="srOnly">, ${esc(words)}</span>` : '');

// keys: the number keys that move an answer to a theme, where the step has them.
function itemHtml(thing, at, { openId, nextId, keys }) {
  const { id } = thing;
  const key = at < keys ? `<kbd class="keysOnly" aria-hidden="true">${at + 1}</kbd>` : '';
  return `<li class="reviewCol columnTheme" data-col="${esc(id)}" data-arrow-item style="${hlStyle(thing.colour)}${thing.depth ? `;--depth:${thing.depth}` : ''}">
    <button class="btn small themeName" data-theme-in="${esc(id)}" data-focus="themeIn-${esc(id)}" aria-pressed="${id === openId}"${id === nextId ? ' data-next' : ''}>${key}<span class="columnName" data-own>${thing.nameHtml}</span><span class="columnSide">${sideHtml(thing)}</span>${spokenHtml(thing.spoken)}</button></li>`;
}

// The first unfinished theme other than the open one is the next move.
const nextOf = (things, openId) => things.find((t) => t.left > 0 && t.id !== openId)?.id ?? null;

// marks: what a filled mark means, over the marks as in a table's head. A mark
// filled in one step and empty in the next read as lost work without it.
// after: what stands under the names.
export function themeColumnHtml(things, { label, marks = '', openId, keys = 0, after = '' }) {
  const nextId = nextOf(things, openId);
  return `<div class="themeColumnBox"><p class="columnHead small" aria-hidden="true"><span>${esc(label)}</span><span>${esc(marks)}</span></p>
    <ol class="reviewBoard reviewTiles themeColumn" data-arrows aria-label="${esc(label)}">${things.map((t, at) => itemHtml(t, at, { openId, nextId, keys })).join('')}</ol>${after}</div>`;
}

// Without a column (a narrow window), the work alone.
export const besideThemes = (columnHtml, workHtml) => (!columnHtml ? workHtml : `<div class="themeSplit">${columnHtml}<div class="themeWork">${workHtml}</div></div>`);

export function wireThemeColumn(body, open) {
  for (const button of $$('[data-theme-in]', body)) button.onclick = () => open(button.dataset.themeIn, button.dataset.focus);
}

export function markOpenTheme(body, openId) {
  for (const button of $$('[data-theme-in]', body)) button.setAttribute('aria-pressed', String(button.dataset.themeIn === openId));
}

// Text written in the work fills the theme's mark where it stands: a press
// already under way on the column keeps its target.
export function refreshThemeColumn(body, things) {
  const byId = new Map(things.map((t) => [t.id, t]));
  const openId = $$('[data-theme-in][aria-pressed="true"]', body)[0]?.dataset.themeIn;
  const nextId = nextOf(things, openId);
  for (const button of $$('[data-theme-in]', body)) {
    const thing = byId.get(button.dataset.themeIn);
    if (!thing) continue;
    button.querySelector('.columnSide').innerHTML = sideHtml(thing);
    const spoken = button.querySelector('.srOnly');
    if (spoken) spoken.textContent = `, ${thing.spoken}`;
    button.toggleAttribute('data-next', thing.id === nextId);
  }
}
