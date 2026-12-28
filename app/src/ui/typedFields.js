// The fields whose text is used by a button or by Enter: a new category, a
// word to look for in De-identify, a reason. What is typed in them is kept
// (core/typedText.js) and is there again when the field is drawn again, on
// this visit or the next. Each field says so in its own HTML (keepTyped), and
// a button that uses or drops the text without being the field's submit
// button names the field (usesTyped). test/typedFields.test.js holds every
// text field to a choice: kept here, or saved as it is written.
import { $$, esc } from './dom.js';
import { TYPED } from '../core/typedText.js';
import { keepOpenNote } from './selectionBar.js';

const TEXT_FIELD = 'textarea, input:not([type=checkbox], [type=radio], [type=file], [type=range])';

// about: the id of what the field is about, where one step has several.
export const keepTyped = (about = '') => `data-keep="${esc(about)}"`;
export const usesTyped = (...fields) => `data-uses-typed="${esc(fields.join(' '))}"`;

const placeOf = (ws, field) => `${ws.tab}|${field.dataset.focus}|${field.dataset.keep}`;

let current = null; // the workspace on screen
let inUse = new Set(); // places whose text a press is using just now
let edited = null; // the field written in since it was last left

// Puts back what was typed in the fields under root. The field's own input
// handler hears of it, so a button that waits for text can be pressed.
export function restoreTyped(ws, root = ws.container) {
  for (const field of $$('[data-keep]', root)) {
    const place = placeOf(ws, field);
    const text = ws.typed.textOf(TYPED.FIELDS, place);
    if (!text || text === field.value || inUse.has(place)) continue;
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

// After a press that uses the text: a field drawn anew or emptied is done
// with. One that still holds its text shows why it was not used, and keeps it.
function use(fields) {
  if (!fields.length) return;
  const ws = current;
  const using = fields.map((field) => ({ field, place: placeOf(ws, field) }));
  inUse = new Set(using.map(({ place }) => place));
  setTimeout(() => {
    inUse = new Set();
    for (const { field, place } of using) if (!field.isConnected || !field.value.trim()) ws.typed.forget(TYPED.FIELDS, place);
  });
}

const onScreen = (element) => Boolean(current?.container.contains(element));

function noteInput({ target }) {
  if (!onScreen(target) || !target.matches(TEXT_FIELD)) return;
  edited = target;
  if (target.dataset.keep !== undefined) current.typed.keep(TYPED.FIELDS, placeOf(current, target), target.value);
}

function noteSubmit({ target }) {
  if (onScreen(target)) use($$('[data-keep]', target));
}

function notePress({ target }) {
  const button = target.closest?.('[data-uses-typed]');
  if (!button || !onScreen(button)) return;
  const named = button.dataset.usesTyped.split(' ');
  use($$('[data-keep]', current.container).filter((field) => named.includes(field.dataset.focus)));
}

// The tab is closed or loaded again. A field that saves when it is left has
// not been left, and a memo half written is saved, as when the step is left.
function leavePage() {
  if (!current?.container.isConnected) return;
  if (edited?.isConnected) edited.dispatchEvent(new Event('change', { bubbles: true }));
  edited = null;
  current.saveMemoDrafts();
  keepOpenNote();
}

function listen() {
  if (listen.on) return;
  listen.on = true;
  document.addEventListener('input', noteInput, true);
  document.addEventListener('change', () => { edited = null; }, true);
  document.addEventListener('submit', noteSubmit, true);
  document.addEventListener('click', notePress, true);
  window.addEventListener('pagehide', leavePage);
  // The browser can bring the same page back, with a memo that is saved now.
  window.addEventListener('pageshow', ({ persisted }) => { if (persisted && current?.container.isConnected) current.render(); });
}

// Called by each workspace as it opens.
export function watchTyped(ws) {
  current = ws;
  edited = null;
  listen();
}
