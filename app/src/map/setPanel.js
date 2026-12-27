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
import { isFewWords } from '../core/answerSearch.js';
import { runSearch, setChoices } from './mapSets.js';

const PAGE = 10; // answers of a set shown at once
const CODES_SHOWN = 4; // codes of a theme shown before Show all
const FOUND_AS = 'an answer found by a search';

// ---- the ways in ----

// Where the method shows computer help only when it is asked for, the
// search is one plain button until it is pressed.
function searchHtml(ws, text = '') {
  if (!ws.readOne) return '';
  const open = ws.project.help === HELP.WHILE || ws.mapSearchOpen || text;
  if (!open) return '<button type="button" class="btn small show" id="mapSearchOpen" data-focus="mapSearchOpen">Search the answers</button>';
  return `<form class="mapSearch" id="mapSearch" role="search" data-computer="answerSearch">
      <input class="field" id="mapSearchText" data-focus="mapSearchText" type="text" autocomplete="off" aria-label="Search the answers with a sentence" placeholder="Describe an idea in a sentence" value="${esc(text)}" data-sent="${esc(text)}">
      <button class="btn small" type="submit">Search</button>
    </form>`;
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
  return `<span class="small mapCoded">${codes.length > 1 ? 'Codes' : 'Code'}: ${words.join(', ')}</span>`;
}

function rowHtml(ws, source, set, i, k) {
  const has = set.code && ws.project.codes.hasCode(ws.answers[i].id, set.code);
  const apply = set.code && !has
    ? ws.project.words`<button type="button" class="btn small apply" data-set-apply="${i}" data-focus="set-apply-${k}">Apply code “${esc(set.code)}”</button>`
    : '';
  return `<li data-dot="${i}"><button type="button" class="mapNear whole" data-pick="${i}" data-focus="set-row-${k}"><span><span class="t">${source.textHtml(i)}</span>
      <span class="small">${esc(source.meta(i))}</span>${codesHtml(ws, i, set)}</span></button>${apply}</li>`;
}

function rowsHtml(ws, source, set) {
  const shown = ws.mapSet.shown ?? PAGE;
  const left = set.indexes.length - shown;
  const more = left > 0 ? `<button type="button" class="btn small show" id="mapMore" data-focus="mapMore">Show ${Math.min(PAGE, left)} more</button>` : '';
  return `<ol class="mapNearList">${set.indexes.slice(0, shown).map((i, k) => rowHtml(ws, source, set, i, k)).join('')}</ol>${more}`;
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
  return `<form class="mapSearch" id="mapCodeForm"><input class="field" id="mapCodeField" data-focus="mapCodeField" type="text" aria-label="${ws.project.words('Code to apply')}" placeholder="${ws.project.words('Code to apply')}" value="${esc(set.code ?? '')}" data-sent="${esc(set.code ?? '')}">
      <button class="btn small" type="submit">Use this code</button></form><p class="small error" id="mapCodeError" role="alert"></p>`;
}

function searchSetHtml(ws, source, set) {
  const top = `<button type="button" class="btn small go back" id="mapSetClose" data-focus="mapSetClose">Back to all answers</button>${searchHtml(ws, set.name)}`;
  if (set.state === 'reading') return `${top}<p class="small" role="status">Searching the answers…</p>`;
  if (set.state === 'failed') return `${top}<p class="small" role="alert">The search stopped: ${esc(set.error)}. Press Search to try again.</p>`;
  if (!set.indexes.length) return `${top}<p class="small">No answers to search.</p>`;
  const from = ws.project.activeSample ? ', from the first sample' : '';
  const hint = isFewWords(set.name) ? ' A full sentence finds more that fit.' : '';
  return `${top}<p class="small">The ${set.indexes.length} answers most similar to your words${from}. Some will not fit, and others are missing. Read each.${hint}</p>
    ${codeFieldHtml(ws, set)}${rowsHtml(ws, source, set)}`;
}

export const setHtml = (ws, source, set) => (set.kind === 'search' ? searchSetHtml : ownSetHtml)(ws, source, set);

// ---- wiring ----

// choose(set, focus): shows this set (null for none) with focus on a part of
// the panel; redraw(focus): draws the panel again where it stands; ring(i):
// rings dot i on the map, -1 for none.
export function wireSetPanel(side, ws, { choose, redraw, ring }) {
  const onPress = (selector, act) => { for (const button of $$(selector, side)) button.onclick = () => act(button); };
  onPress('[data-set-category]', ({ dataset }) => choose({ kind: 'category', id: dataset.setCategory }, 'mapSetTitle'));
  onPress('[data-set-code]', ({ dataset }) => choose({ kind: 'code', name: dataset.setCode }, 'mapSetTitle'));
  onPress('[data-narrow]', ({ dataset }) => {
    const code = ws.mapSet.code === dataset.narrow ? null : dataset.narrow;
    choose({ ...ws.mapSet, code, shown: PAGE }, `narrow-${dataset.narrow}`);
  });
  onPress('#mapSetClose', () => choose(null));
  onPress('#mapSearchOpen', () => { ws.mapSearchOpen = true; redraw('mapSearchText'); });
  onPress('#mapAllThemes, #mapAllLoose, #mapAllCodes', ({ id }) => {
    ws.mapAllSets ??= new Set();
    if (!ws.mapAllSets.delete(id)) ws.mapAllSets.add(id);
    redraw(id);
  });
  onPress('#mapMore', () => {
    const from = ws.mapSet.shown ?? PAGE;
    ws.mapSet.shown = from + PAGE;
    redraw(`set-row-${from}`);
  });
  onPress('[data-set-apply]', (button) => applyFound(ws, Number(button.dataset.setApply), button, redraw));
  for (const row of $$('[data-dot]', side)) {
    const dot = Number(row.dataset.dot);
    row.onpointerenter = () => ring(dot);
    row.onpointerleave = () => ring(-1);
    row.addEventListener('focusin', () => ring(dot));
  }
  wireSearch(side, ws, choose);
  wireCodeField(side, ws, redraw);
}

function wireSearch(side, ws, choose) {
  const form = $('#mapSearch', side);
  if (!form) return;
  form.onsubmit = (event) => {
    event.preventDefault();
    const text = $('#mapSearchText', form).value.trim();
    if (!text) return;
    runSearch(ws, text, () => {
      choose(ws.mapSet, 'mapSearchText');
      if (ws.mapSet.state === 'ready') ws.say(`${plural(ws.mapSet.found.length, 'answer')} listed, most similar first.`);
    });
  };
}

function wireCodeField(side, ws, redraw) {
  const form = $('#mapCodeForm', side);
  if (!form) return;
  const field = $('#mapCodeField', form);
  attachCodeSuggest(field, () => ws.project.codeNames(), ws.project.words('Codes you have'));
  form.onsubmit = (event) => {
    event.preventDefault();
    const typed = field.value.trim();
    if (asksBeforeAdding(ws, typed)) {
      $('#mapCodeError', side).textContent = `“${typed}” is not in the codebook. Choose a code that is.`;
      return;
    }
    ws.mapSet.code = typed ? ws.project.findCode(typed) ?? typed : null;
    redraw('mapCodeField');
    if (!typed) return;
    $('[data-set-apply]', side)?.focus({ preventScroll: true });
    const left = ws.mapSet.found.filter((i) => !ws.project.codes.hasCode(ws.answers[i].id, ws.mapSet.code)).length;
    ws.say(`${left} of the ${ws.mapSet.found.length} answers do not have “${ws.mapSet.code}”.`);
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
