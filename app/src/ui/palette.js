// D3 part 2, design round 76 (9 Dec 2026): one place to find any step,
// code or action by name, with its key beside it (a command palette:
// Sublime Text, VS Code, GitHub, Linear). Ctrl+K (Cmd+K on a Mac) opens it
// from anywhere, also from inside the code field; ? opens it outside text
// fields. It is how keys are found (Norman: knowledge in the world), so
// the screens need no lines of "Keys: ..." text, and it holds the switch
// that turns single-letter keys off (WCAG 2.1.4).
//
// Built as the WAI-ARIA combobox pattern in a modal dialog: the cursor
// stays in the field, ↓ ↑ move the active line, Enter runs it, Esc closes
// and puts focus back where it was.
import { esc } from './dom.js';
import { letterKeysOn, setLetterKeys } from './keys.js';

export const TITLE = 'Search for a step, code or action';
const GROUPS = [['actions', 'On this screen'], ['keys', 'Keys on this screen'], ['steps', 'Steps'], ['codes', 'Codes'], ['settings', 'Settings']];

const sources = new Map(); // name -> () => [{ name, key, run }]
// A screen that knows more than its buttons (the codes of a project) adds them.
export function registerSource(name, list) { sources.set(name, list); }
// What to do with words that name nothing here: text -> { name, run }, or null.
let otherwise = () => null;
export function registerOtherwise(offer) { otherwise = offer; }

const visible = (el) => el.getClientRects().length > 0;
const nameOf = (el) => {
  const copy = el.cloneNode(true);
  for (const k of copy.querySelectorAll('kbd, [aria-hidden="true"]')) k.remove();
  return copy.textContent.replace(/\s+/g, ' ').trim() || el.getAttribute('aria-label')?.trim() || '';
};

const CODE_BUTTONS = '[data-code-row], [data-peek], [data-chip], .chip';

// What can be pressed in the work now, by its own name.
function screenActions(doc) {
  const main = doc.querySelector('main');
  if (!main) return [];
  const seen = new Set();
  const out = [];
  for (const el of main.querySelectorAll('button, a.btn')) {
    if (el.disabled || !visible(el) || el.closest('nav, .routeList, .routeStep, dialog') || el.matches(CODE_BUTTONS)) continue;
    const name = nameOf(el);
    if (!name || name.length > 60 || seen.has(name)) continue;
    seen.add(name);
    out.push({ name, key: el.getAttribute('aria-keyshortcuts') ?? '', run: () => el.click() });
  }
  return out;
}

// Keys with no button of their own (J and K through a list, digits on a
// card): the screens' key lines, read here instead of under the work.
const KEY_LINES = 'main .keyLine, main p.keyHint';
function keyNotes(doc) {
  if (!letterKeysOn()) return [];
  return [...doc.querySelectorAll(KEY_LINES)]
    .map((el) => el.textContent.replace(/\s+/g, ' ').replace(/^\s*Keys( on [^:]+)?:\s*/, '').trim())
    .filter(Boolean)
    .map((name) => ({ name, key: '', note: true }));
}

function steps(doc) {
  const seen = new Set();
  const out = [];
  for (const el of doc.querySelectorAll('.routeStep[data-label]')) {
    const label = el.dataset.label;
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ name: el.dataset.number ? `${el.dataset.number}. ${label}` : label, key: '', run: () => el.click() });
  }
  return out;
}

export const LETTER_SETTING = 'One-key shortcuts (character key shortcuts)';
function settings() {
  const on = letterKeysOn();
  return [{ name: `${LETTER_SETTING}: ${on ? 'on' : 'off'}`, key: '', run: () => setLetterKeys(!on), stays: true }];
}

export function paletteLines(doc) {
  const actions = screenActions(doc);
  return {
    actions: actions.filter((line) => !line.key),
    keys: [...actions.filter((line) => line.key), ...keyNotes(doc)],
    steps: steps(doc),
    codes: sources.get('codes')?.() ?? [],
    settings: settings(),
  };
}

// The lines whose name holds every word typed, in any order, any case.
export function matching(lines, query) {
  const words = query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const out = {};
  const holds = (text) => words.every((w) => text.toLocaleLowerCase().includes(w));
  for (const [group, label] of GROUPS) {
    // Typing a group's name ("keys", "steps") lists the whole group.
    out[group] = (lines[group] ?? []).filter((line) => holds(label) || holds(line.name));
  }
  return out;
}

const SHOWN_KEY = { Delete: '⌫', Backspace: '⌫', ' ': 'Space' };
const offered = (key) => key && (letterKeysOn() || key.length > 1);
const keyHtml = (key) => (offered(key) ? `<kbd class="keyHint" aria-hidden="true">${esc(SHOWN_KEY[key] ?? key)}</kbd>` : '');

let dialog = null;
let returnTo = null;

function draw(query) {
  const found = matching(paletteLines(document), query);
  const nothing = Object.values(found).every((lines) => !lines.length);
  const offer = nothing && query.trim() ? otherwise(query.trim()) : null;
  if (offer) found.actions = [{ key: '', ...offer }];
  const flat = [];
  const html = GROUPS.map(([group, label]) => {
    const lines = found[group];
    if (!lines.length) return '';
    const options = lines.map((line) => {
      const i = flat.push(line) - 1;
      return `<div role="option" id="paletteOption-${i}" class="paletteLine${line.note ? ' note' : ''}" data-i="${i}" aria-selected="false"${line.note ? ' aria-disabled="true"' : ''}${line.key ? ` aria-keyshortcuts="${esc(line.key)}"` : ''}><span>${esc(line.name)}</span>${keyHtml(line.key)}</div>`;
    }).join('');
    return `<div role="group" aria-labelledby="paletteGroup-${group}"><div class="paletteGroup" id="paletteGroup-${group}" role="presentation">${label}</div>${options}</div>`;
  }).join('');
  dialog.querySelector('#paletteList').innerHTML = html;
  dialog.querySelector('#paletteCount').textContent = nothing ? 'Nothing found' : `${flat.length} found`;
  dialog.lines = flat;
  activate(flat.length ? 0 : -1);
}

function activate(i) {
  const field = dialog.querySelector('#paletteField');
  for (const option of dialog.querySelectorAll('[role="option"]')) option.setAttribute('aria-selected', String(Number(option.dataset.i) === i));
  dialog.active = i;
  const option = dialog.querySelector(`#paletteOption-${i}`);
  if (option) { field.setAttribute('aria-activedescendant', option.id); option.scrollIntoView({ block: 'nearest' }); } else field.removeAttribute('aria-activedescendant');
}

function choose(i) {
  const line = dialog.lines[i];
  if (!line || line.note) return;
  if (line.stays) { line.run(); draw(dialog.querySelector('#paletteField').value); return; }
  close();
  line.run();
}

function close() {
  if (!dialog?.open) return;
  const back = returnTo;
  returnTo = null;
  dialog.close();
  if (back?.isConnected) back.focus({ preventScroll: true });
}

function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'palette';
  dialog.setAttribute('aria-labelledby', 'paletteTitle');
  dialog.innerHTML = `<div class="paletteBody"><h2 id="paletteTitle">${TITLE}</h2>
    <input class="field" id="paletteField" role="combobox" aria-expanded="true" aria-controls="paletteList" aria-autocomplete="list" aria-labelledby="paletteTitle" autocomplete="off" spellcheck="false">
    <div id="paletteList" role="listbox" aria-labelledby="paletteTitle"></div>
    <p class="small" id="paletteCount" aria-live="polite"></p></div>`;
  document.body.append(dialog);
  const field = dialog.querySelector('#paletteField');
  field.addEventListener('input', () => draw(field.value));
  field.addEventListener('keydown', (event) => {
    const count = dialog.lines.length;
    if (event.key === 'ArrowDown' && count) { event.preventDefault(); activate((dialog.active + 1) % count); }
    else if (event.key === 'ArrowUp' && count) { event.preventDefault(); activate((dialog.active - 1 + count) % count); }
    else if (event.key === 'Enter') { event.preventDefault(); choose(dialog.active); }
  });
  dialog.querySelector('#paletteList').addEventListener('click', (event) => {
    const option = event.target.closest('[role="option"]');
    if (option) choose(Number(option.dataset.i));
  });
  // A press on the dimmed page around it closes it, as with the sheets.
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
  // Esc: the browser closes the dialog; focus goes back where it was.
  dialog.addEventListener('close', () => { if (returnTo?.isConnected) returnTo.focus({ preventScroll: true }); returnTo = null; });
}

export function openPalette() {
  if (!dialog) build();
  if (dialog.open) return;
  returnTo = document.activeElement;
  const field = dialog.querySelector('#paletteField');
  field.value = '';
  draw('');
  dialog.showModal();
  field.focus();
}

// Ctrl+K or Cmd+K from anywhere (a chord, so it is not a character key
// shortcut and works in text fields); ? outside text fields.
export const onMac = () => /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');
export function paletteChord(event, mac = onMac()) {
  return Boolean((mac ? event.metaKey && !event.ctrlKey : event.ctrlKey && !event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k');
}

// The way in for keyboard users, in the top bar: shown once the keyboard is
// in use, like the key letters (round 42), so a pointer user sees nothing new.
function addEntry(doc) {
  const bar = doc.querySelector('header.top');
  if (!bar || doc.getElementById('paletteOpen')) return;
  const chord = onMac() ? '⌘K' : 'Ctrl K';
  bar.querySelector('#privacy')?.insertAdjacentHTML('beforebegin', `<button class="btn small paletteOpen" id="paletteOpen" type="button" aria-keyshortcuts="${onMac() ? 'Meta+K' : 'Control+K'}">Search <kbd class="keyHint" aria-hidden="true">${chord}</kbd></button>`);
  doc.getElementById('paletteOpen').onclick = () => openPalette();
}

export function watchPalette(doc = document) {
  addEntry(doc);
  doc.addEventListener('keydown', (event) => {
    const chord = paletteChord(event);
    if (chord || (event.key === '?' && questionMarkOpens(event))) {
      event.preventDefault();
      openPalette();
    }
  });
}
const questionMarkOpens = (event) => letterKeysOn() && !event.target?.closest?.('input, select, textarea, [contenteditable="true"], dialog');
