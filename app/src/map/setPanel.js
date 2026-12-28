// The panel beside the map for a set of answers (map/mapSets.js): the ways
// in (a search, and the person's own themes and codes), and the set's
// answers in full, so that a coloured dot can always be read. Shneiderman
// 1996: overview first, then filter, then details on demand; Becker and
// Cleveland 1987: brushing, the list and the map show the same choice.
import { $, $$, esc } from '../ui/dom.js';
import { plural } from '../ui/plural.js';
import { hlName, hlStyle } from '../ui/highlight.js';
import { topRows, topRowsButton } from '../ui/topRows.js';
import { attachCodeSuggest } from '../ui/codeSuggest.js';
import { asksBeforeAdding } from '../ui/coding/newCodeQuestion.js';
import { sameName } from '../core/names.js';
import { HELP } from '../core/project.js';
import { groupWords } from '../core/methods.js';
import { FOUND_AS, FOUND_PAGE, foundTextHtml, foundWords, moreFoundHtml, runSearch, searchFormHtml, searchLineHtml, wireSearchForm } from '../ui/coding/answerSearch.js';
import { setChoices } from './mapSets.js';

const CODES_SHOWN = 4; // codes of a theme shown before Show all

// ---- the ways in ----

// Where the method shows computer help only when it is asked for, the
// search is one plain button until it is pressed.
function searchHtml(ws, text = '') {
  if (!ws.readOne) return '';
  const open = ws.project.help === HELP.WHILE || ws.mapSearchOpen || text;
  if (!open) return '<button type="button" class="btn small show" id="mapSearchOpen" data-search-open data-focus="mapSearchOpen">Search the answers</button>';
  return searchFormHtml(text);
}

const chipHtml = (attrs, name, count, colour) =>
  `<button type="button" class="mapSetChip" ${attrs}${colour ? ` style="${hlStyle(colour)}"` : ''}><i aria-hidden="true"></i><span>${esc(name)}</span> <span class="n">${count}</span></button>`;

const themeChip = ({ category, count }) => chipHtml(`data-set-category="${esc(category.id)}" data-focus="set-${esc(category.id)}"`, category.name, count, category.colour);
const codeChip = ({ name, count }) => chipHtml(`data-set-code="${esc(name)}" data-focus="set-code-${esc(name)}"`, name, count, null);

function chipsHtml(ws, id, choices, chip, word) {
  const all = Boolean(ws.mapAllSets?.has(id));
  const { rows, cut } = topRows(choices, ({ count }) => count, all);
  const more = cut || all ? topRowsButton(id, choices.length, all, word) : '';
  return `<div class="mapSetChips" data-arrows role="group" aria-label="${esc(word)}">${rows.map(chip).join('')}</div>${more}`;
}

function choicesHtml(ws) {
  const { themes, loose } = setChoices(ws);
  const words = groupWords(ws.project.method);
  const codes = ws.project.codeNoun[1];
  if (!themes.length) return loose.length ? `<h3>Your ${codes}</h3>${chipsHtml(ws, 'mapAllLoose', loose, codeChip, codes)}` : '';
  const others = loose.length
    ? `<details class="mapLoose"${ws.mapAllSets?.has('mapAllLoose') ? ' open' : ''}><summary>${ws.project.words`Codes in no ${words.one} yet`} <span class="n">${loose.length}</span></summary>${chipsHtml(ws, 'mapAllLoose', loose, codeChip, codes)}</details>`
    : '';
  return `<h3>Your ${words.many}</h3>${chipsHtml(ws, 'mapAllThemes', themes, themeChip, words.many)}${others}`;
}

export function waysInHtml(ws) {
  return `<div class="mapWays">${searchHtml(ws)}${choicesHtml(ws)}</div>`;
}

// ---- a set's answers ----

// The codes of answer i. The ones that put it in the theme that is shown
// are drawn in its colour, so the reason stands beside the words.
export function codesHtml(ws, i, set) {
  const codes = ws.project.codes.codesOf(ws.answers[i].id);
  if (!codes.length) return '';
  const inSet = (code) => set?.category && (set.only ? [set.only] : set.codes).some((name) => sameName(name, code));
  const words = codes.map((code) => (inSet(code) ? hlName(set.category, esc(code)) : esc(code)));
  return `<span class="small mapCoded">${ws.project.words(codes.length > 1 ? 'Codes' : 'Code')}: ${words.join(', ')}</span>`;
}

// Under each found answer, so that it says which answer gets the code (blind
// comparison, 27 Dec 2026: “Use this code” above them all was read as coding
// every one).
function applyWords(ws, code, i) {
  if (!code) return ws.project.words('Apply code');
  return ws.project.codes.hasCode(ws.answers[i].id, code) ? `Coded “${code}”` : ws.project.words`Apply code “${code}”`;
}

function rowHtml(ws, source, set, i, k) {
  const idle = !set.code || ws.project.codes.hasCode(ws.answers[i].id, set.code);
  const apply = set.kind === 'search'
    ? `<button type="button" class="btn small apply" data-set-apply="${i}" data-focus="set-apply-${k}"${idle ? ' disabled' : ''}>${esc(applyWords(ws, set.code, i))}</button>`
    : '';
  return `<li data-dot="${i}"><button type="button" class="mapNear whole" data-pick="${i}" data-focus="set-row-${k}"><span><span class="t">${set.kind === 'search' ? foundTextHtml(ws, ws.search, i) : source.textHtml(i)}</span>
      <span class="small">${esc(source.meta(i))}</span>${codesHtml(ws, i, set)}</span></button>${apply}</li>`;
}

function rowsHtml(ws, source, set) {
  const shown = ws.mapSet.shown ?? FOUND_PAGE;
  return `<ol class="mapNearList">${set.indexes.slice(0, shown).map((i, k) => rowHtml(ws, source, set, i, k)).join('')}</ol>${moreFoundHtml({ found: set.indexes, shown })}`;
}

// The codes of the theme that is shown, most answers first; pressing one
// shows only its answers. A few at a time, so the answers stay in view.
function narrowHtml(ws, set) {
  if (!(set.codes?.length > 1)) return '';
  const all = Boolean(ws.mapAllSets?.has('mapAllCodes'));
  const ranked = set.codes.map((code) => ({ code, count: ws.indexesWith(code).length })).sort((a, b) => b.count - a.count);
  const shown = ranked.filter(({ code }, k) => all || k < CODES_SHOWN || code === set.only);
  const chip = ({ code, count }) => `<button type="button" class="mapSetChip${code === set.only ? ' on' : ''}" aria-pressed="${code === set.only}" data-narrow="${esc(code)}" data-focus="narrow-${esc(code)}">${esc(code)} <span class="n">${count}</span></button>`;
  const codes = ws.project.codeNoun[1];
  const more = ranked.length > CODES_SHOWN ? topRowsButton('mapAllCodes', ranked.length, all, codes) : '';
  return `<div class="mapSetChips" data-arrows role="group" aria-label="${esc(`Its ${codes}`)}">${shown.map(chip).join('')}</div>${more}`;
}

function ownSetHtml(ws, source, set) {
  const title = set.category ? hlName(set.category) : esc(set.name);
  return `<button type="button" class="btn small go back" id="mapSetClose" data-focus="mapSetClose">Back to all answers</button>
    <h3 tabindex="-1" data-focus="mapSetTitle">${title}</h3>
    <p class="small">${plural(set.indexes.length, 'answer')}${set.only ? ` coded “${esc(set.only)}”` : ''}</p>${narrowHtml(ws, set)}${rowsHtml(ws, source, set)}`;
}

function codeFieldHtml(ws, set) {
  return `<form class="answerSearch" id="mapCodeForm"><input class="field" id="mapCodeField" data-focus="mapCodeField" type="text" aria-label="${ws.project.words('Code to apply')}" placeholder="${ws.project.words('Code to apply')}" value="${esc(set.code ?? '')}"></form><p class="small error" id="mapCodeError" role="alert"></p>`;
}

function searchSetHtml(ws, source, set) {
  const top = `<button type="button" class="btn small go back" id="mapSetClose" data-focus="mapSetClose">Back to all answers</button>${searchHtml(ws, set.name)}`;
  const line = searchLineHtml(ws.search);
  if (!set.indexes.length) return `${top}${line}`;
  return `${top}${line}
    ${codeFieldHtml(ws, set)}${rowsHtml(ws, source, set)}`;
}

export const setHtml = (ws, source, set) => (set.kind === 'search' ? searchSetHtml : ownSetHtml)(ws, source, set);

// ---- wiring ----

// The answer a person points at in the panel is ringed on the map (brushing:
// Becker and Cleveland 1987). ring(i): rings dot i, -1 for none.
export function wireRows(side, ring) {
  for (const row of $$('[data-dot]', side)) {
    const dot = Number(row.dataset.dot);
    row.onpointerenter = () => ring(dot);
    row.onpointerleave = () => ring(-1);
    row.addEventListener('focusin', () => ring(dot));
  }
}

// choose(set, focus): shows this set (null for none) with focus on a part of
// the panel; redraw(focus): draws the panel again where it stands.
export function wireSetPanel(side, ws, { choose, redraw }) {
  const onPress = (selector, act) => { for (const button of $$(selector, side)) button.onclick = () => act(button); };
  onPress('[data-set-category]', ({ dataset }) => choose({ kind: 'category', id: dataset.setCategory }, 'mapSetTitle'));
  onPress('[data-set-code]', ({ dataset }) => choose({ kind: 'code', name: dataset.setCode }, 'mapSetTitle'));
  onPress('[data-narrow]', ({ dataset }) => {
    const code = ws.mapSet.code === dataset.narrow ? null : dataset.narrow;
    choose({ ...ws.mapSet, code, shown: FOUND_PAGE }, `narrow-${dataset.narrow}`);
  });
  onPress('#mapSetClose', () => choose(null));
  onPress('#mapSearchOpen', () => { ws.mapSearchOpen = true; redraw('answerSearchText'); });
  onPress('#mapAllThemes, #mapAllLoose, #mapAllCodes', ({ id }) => {
    ws.mapAllSets ??= new Set();
    if (!ws.mapAllSets.delete(id)) ws.mapAllSets.add(id);
    redraw(id);
  });
  onPress('#moreFound', () => {
    const from = ws.mapSet.shown ?? FOUND_PAGE;
    ws.mapSet.shown = from + FOUND_PAGE;
    redraw(`set-row-${from}`);
  });
  onPress('[data-set-apply]', (button) => applyFound(ws, Number(button.dataset.setApply), button, redraw));
  wireSearchForm(side, (text) => runSearch(ws, text, () => {
    if (ws.search.state !== 'reading' && ws.mapSet?.kind !== 'search') return; // left meanwhile
    choose(ws.search, 'answerSearchText');
    if (ws.search.state === 'ready') ws.say(foundWords(ws.search));
  }));
  wireCodeField(side, ws, redraw);
}

function wireCodeField(side, ws, redraw) {
  const form = $('#mapCodeForm', side);
  if (!form) return;
  const field = $('#mapCodeField', form);
  attachCodeSuggest(field, () => ws.project.codeNames(), ws.project.words('Codes you have'));
  // The buttons under the answers follow what is typed; Enter goes to the first.
  field.oninput = () => {
    const typed = field.value.trim();
    const code = asksBeforeAdding(ws, typed) ? null : ws.project.findCode(typed) ?? (typed || null);
    ws.mapSet.code = code;
    $('#mapCodeError', side).textContent = '';
    for (const button of $$('[data-set-apply]', side)) {
      const i = Number(button.dataset.setApply);
      button.disabled = !code || ws.project.codes.hasCode(ws.answers[i].id, code);
      button.textContent = applyWords(ws, code, i);
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    const typed = field.value.trim();
    if (asksBeforeAdding(ws, typed)) {
      $('#mapCodeError', side).textContent = `“${typed}” is not in the codebook. Choose a code that is.`;
      return;
    }
    if (typed) $('[data-set-apply]:not(:disabled)', side)?.focus({ preventScroll: true });
  };
}

// Focus goes to the next answer, not to its Apply code button: the next
// one is read before it is coded.
function applyFound(ws, i, button, redraw) {
  const row = button.closest('li');
  const next = $('[data-pick]', row.nextElementSibling ?? row);
  try {
    const code = ws.codeFound(i, ws.mapSet.code, FOUND_AS);
    if (code === null) return;
    ws.mapSet.code = code;
    ws.changedInPlace();
    ws.say(`Coded “${code}”.`);
    redraw(next.dataset.focus);
  } catch (error) {
    $('#mapCodeError').textContent = error.message;
  }
}
