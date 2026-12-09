// One choice among things that come from the data (variables, questions,
// groups). Laptop look and feel review after round 16: a segmented control
// with many or long options wrapped into a block of two to four rows, which
// reads as a grid of tags, not as one choice. Platform segmented controls
// (Apple HIG, Material) hold a few short options on one line; a longer list
// is a menu. So: a few short options stay a segmented control, more become a
// native select. Both carry the same data attribute, so one handler serves.
import { esc } from './dom.js';

const MOST_SEGMENTS = 4;
const MOST_LETTERS = 44; // about what fits in a side panel on one line

// items: [{ value, text, on, note }]; text is plain, note a plain
// addition shown small (e.g. "code"). attr: the data attribute, without
// "data-". Returns HTML.
export function choicePickHtml({ label, attr, items, focusPrefix = attr }) {
  const letters = items.reduce((n, i) => n + i.text.length + (i.note ? i.note.length + 3 : 0), 0);
  if (items.length <= MOST_SEGMENTS && letters <= MOST_LETTERS) {
    return `<div class="seg" role="group" data-arrows aria-label="${esc(label)}">${items.map((i) => `<button class="${i.on ? 'on' : ''}" aria-pressed="${Boolean(i.on)}" data-${attr}="${esc(i.value)}" data-focus="${esc(`${focusPrefix}-${i.value}`)}">${esc(i.text)}${i.note ? ` <span class="small">(${esc(i.note)})</span>` : ''}</button>`).join('')}</div>`;
  }
  const options = items.map((i) => `<option value="${esc(i.value)}"${i.on ? ' selected' : ''}>${esc(i.text)}${i.note ? ` (${esc(i.note)})` : ''}</option>`).join('');
  return `<label class="choicePick"><span class="small">${esc(label)}</span><select class="field inline" data-${attr}-menu data-focus="${esc(`${focusPrefix}-menu`)}">${options}</select></label>`;
}

// Calls choose(value, focusKey) when a segment is pressed or the menu changes.
export function bindChoicePick(body, attr, choose) {
  const key = attr.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  for (const b of body.querySelectorAll(`button[data-${attr}]`)) b.onclick = () => choose(b.dataset[key], b.dataset.focus);
  for (const s of body.querySelectorAll(`select[data-${attr}-menu]`)) s.onchange = () => choose(s.value, s.dataset.focus);
}
