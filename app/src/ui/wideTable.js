// Plan 6, week 2: one way to show a table that needs the width (the
// framework matrix, the analysis table). It scrolls inside its own frame,
// both ways, like a spreadsheet: the headings stay at the top and the first
// column at the left, and sideways it stops only at whole columns, so no
// heading is ever cut. A redraw keeps the place it was scrolled to.
//
// Cells are pressed to see what stands behind them: the row under the
// pressed one opens over the whole width (details on demand, Shneiderman
// 1996). Several can be open at once, so opening one never moves another
// away from under the pointer.
import { $, $$, esc } from './dom.js';

// head, body: the cells' and rows' HTML. look: a class for the column
// widths. caption: '' where the words stand above the table already.
// columns: how many come after the first. The pressed cells are one Tab stop (arrowGroups.js).
export function wideTableHtml({ label, look, head, body, columns, caption = '' }) {
  return `<div class="wideTable ${look}" data-table="${look}" tabindex="0" role="region" aria-label="${esc(label)}"><table style="--columns:${columns}" data-arrows="table">${caption ? `<caption class="srOnly">${esc(caption)}</caption>` : ''}
    <thead><tr>${head}</tr></thead>${body}</table></div>`;
}

export const pressedCellHtml = ({ key, open, inside, attribute = 'data-behind' }) => `<button class="behindCell" ${attribute}="${esc(key)}" data-focus="behind-${esc(key)}" aria-expanded="${open}" data-arrow-cell>${inside}</button>`;

export const openedRowHtml = ({ key, columns, inside }) => `<tr class="behindRow" data-behind-row="${esc(key)}"><td colspan="${columns}"><div class="behindBox">${inside}</div></td></tr>`;

// Where whole columns fit the frame exactly, nothing shows that there are
// more, so the line over the table says which are in view, with a way to the
// next ones for someone without a trackpad. what: 'Codes'.
export const columnsInViewHtml = (look, what) => `<div class="nav columnsInView" data-columns-of="${look}" data-what="${esc(what)}" hidden>
  <span class="small" role="status"></span>
  <button class="btn small" data-turn="-1" data-focus="columnsBefore" aria-label="${esc(what)} before these">←</button>
  <button class="btn small" data-turn="1" data-focus="columnsAfter" aria-label="${esc(what)} after these">→</button></div>`;

export function wireColumnsInView(box, look) {
  const frame = $(`[data-table="${look}"]`, box);
  const line = $(`[data-columns-of="${look}"]`, box);
  if (!frame || !line) return;
  const [first, ...columns] = $$('thead th', frame);
  const [before, after] = $$('button', line);
  const inView = () => {
    const [left, right] = [first.getBoundingClientRect().right, frame.getBoundingClientRect().right];
    const shown = columns.map((column, i) => [i, column.getBoundingClientRect()]).filter(([, at]) => at.left > left - 2 && at.right < right + 2).map(([i]) => i);
    return { from: shown[0] ?? 0, to: shown.at(-1) ?? 0 };
  };
  const say = () => {
    const { from, to } = inView();
    line.hidden = to - from + 1 >= columns.length;
    const words = `${line.dataset.what} ${from + 1} to ${to + 1} of ${columns.length}`;
    if ($('span', line).textContent !== words) $('span', line).textContent = words;
    // Not disabled at the ends: focus would be lost with the button.
    before.setAttribute('aria-disabled', String(from === 0));
    after.setAttribute('aria-disabled', String(to === columns.length - 1));
  };
  for (const button of [before, after]) {
    button.onclick = () => {
      const { from, to } = inView();
      frame.scrollLeft += Number(button.dataset.turn) * (to - from + 1) * columns[0].getBoundingClientRect().width;
      say();
    };
  }
  frame.addEventListener('scroll', say, { passive: true });
  new ResizeObserver(say).observe(frame);
  say();
}

// Where each table was scrolled to, by what it shows.
const places = new Map();
export function keepTablePlace(box, look, key) {
  const frame = $(`[data-table="${look}"]`, box);
  if (!frame) return;
  const at = places.get(look);
  if (at?.key === key) { frame.scrollTop = at.top; frame.scrollLeft = at.left; }
  const note = () => places.set(look, { key, top: frame.scrollTop, left: frame.scrollLeft });
  note();
  frame.addEventListener('scroll', note, { passive: true });
}
