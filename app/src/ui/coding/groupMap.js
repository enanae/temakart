// All variables by group, as one map (design round "Colour maps", 23 Dec
// 2026). A group is a row with its name written once, a value is a column,
// and every variable keeps the same rows (small multiples on shared rows,
// Tufte 1983). Beside the squares stands the number of answers they are a
// share of. In the walk of the four options, 17 of 18 simulated users found the
// darkest square's group on named rows, and none on the maps without names.
//
// A group with under 5 answers of a variable gets no shade: 1 of 1 was the
// darkest square of all (Cochran 1954 on small counts). Its answers show as
// dots, so nothing is hidden.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';

export const FEW = 5;
// A group named as the one that differs most needs more: 60 % of five answers
// is three of them (round 26, and the teacher of the method in round 7b).
const FEW_TO_NAME = 10;
const NAMES = 190;
const PHONE_NAMES = 110;
const COUNT = 26;
const SQUARE = 12; // with the line between squares
const GAP = 14;
const LEAST = 128; // a variable's name needs this much

// Codes outside the variables are each present or not, all counted over the
// same answers. They share one map, a code a column, in as many parts as the
// width asks for: a map each would repeat the same counts.
export function withCodesTogether(variables, width) {
  const codes = variables.filter((v) => v.yesNo);
  if (codes.length < 2) return variables;
  const most = Math.max(1, Math.floor((width - COUNT - GAP) / SQUARE));
  const maps = variables.filter((v) => !v.yesNo);
  for (let from = 0; from < codes.length; from += most) {
    const part = codes.slice(from, from + most);
    maps.push({ id: `codes-${from}`, name: 'Codes outside the variables', together: true, rows: part.map((c) => ({ id: c.id, label: c.name, counts: c.rows[0].counts })), totals: codes[0].totals });
  }
  return maps;
}

const widthOf = ({ rows }) => Math.max(LEAST, COUNT + rows.length * SQUARE) + GAP;
const percent = (n, total) => `${Math.round((100 * n) / total)}\u00a0%`;

// The value whose share differs most between groups, and the two groups:
// { label, high, low } with { group (its place), n, total }, or null. Groups
// with few answers are left out, as their shares say little.
export function widestGap(rows, totals) {
  let best = null;
  for (const { label, counts } of rows) {
    const shares = counts.map((n, group) => ({ group, n, total: totals[group] })).filter(({ total }) => total >= FEW_TO_NAME);
    if (shares.length < 2) continue;
    const sorted = shares.sort((a, b) => b.n / b.total - a.n / a.total);
    const [high, low] = [sorted[0], sorted.at(-1)];
    const gap = high.n / high.total - low.n / low.total;
    if (gap > 0 && (!best || gap > best.gap)) best = { gap, label, high, low };
  }
  return best && { label: best.label, high: best.high, low: best.low };
}

// The variables laid out in as many rows of maps as the width asks for.
export function bandsOf(variables, width) {
  const bands = [];
  let left = 0;
  for (const variable of variables) {
    const wide = widthOf(variable);
    if (!bands.length || wide > left) { bands.push([]); left = width; }
    bands.at(-1).push(variable);
    left -= wide;
  }
  return bands;
}

function squareHtml(n, total, at) {
  const place = ` data-square="${at}"`;
  if (total < FEW) return `<i class="tooFew${n ? ' has' : ''}"${place}></i>`;
  return n ? `<i style="--s:${Math.round(28 + (72 * n) / total)}%"${place}></i>` : `<i${place}></i>`;
}

// Each code's name stands over its column while there are few enough to read;
// with more, pointing at a square names it.
const MOST_NAMED = 20;
const codeNamesHtml = (codes) => (codes.length > MOST_NAMED ? '' : `<div class="gmCodes">${codes.map(({ label }) => `<span title="${esc(label)}">${esc(label)}</span>`).join('')}</div>`);

function headHtml(variable, groups) {
  if (variable.together) return `<div class="gmHead"><b>${esc(variable.name)}</b><p class="small">Of all the coded answers</p>${codeNamesHtml(variable.rows)}</div>`;
  const gap = variable.yesNo ? null : widestGap(variable.rows, variable.totals);
  const said = ({ group, n, total }) => `${esc(groups[group].label)} ${percent(n, total)}`;
  return `<div class="gmHead"><button class="gmName" data-open-measure="${esc(variable.id)}" data-focus="measure-${esc(variable.id)}" title="Open its table">${esc(variable.name)}${variable.planned ? ` <span class="thingH">${variable.planned}</span>` : ''}</button>
    ${gap ? `<p class="small">Differ most: ${esc(gap.label)}: ${said(gap.high)}, ${said(gap.low)}</p>` : ''}</div>`;
}

function bandHtml(band, groups, names, first) {
  const columns = band.map((v) => `${COUNT}px ${Math.max(LEAST - COUNT, v.rows.length * SQUARE)}px`).join(` ${GAP}px `);
  const cut = '<span></span>';
  const heads = band.map((v) => headHtml(v, groups)).join(cut);
  const rows = groups.map((group, g) => `<span class="gmGroup" title="${esc(group.label)}">${esc(group.label)}</span>${band.map((v) => {
    const total = v.totals[g];
    const squares = v.rows.map((row, r) => squareHtml(row.counts[g], total, `${v.place}.${r}.${g}`)).join('');
    return `<span class="gmCount${total < FEW ? ' few' : ''}">${total}</span><span class="gmSquares">${squares}</span>`;
  }).join(cut)}`).join('');
  return `<div class="gmBand" style="grid-template-columns:${names}px ${columns}"><span class="gmCorner small">${first ? 'Answers with a value' : ''}</span>${heads}${rows}</div>`;
}

const KEY = `<span class="gmKey small"><i></i>none<i style="--s:46%"></i>25 %<i style="--s:64%"></i>50 %<i style="--s:100%"></i>100 % of the answers<i class="tooFew has"></i>under ${FEW} answers</span>`;
const POINT = 'Point at a square to see its group and answers.';

// The width left for squares, beside the groups' names.
const namesWidth = (width) => (width < 600 ? PHONE_NAMES : NAMES);
export const mapRoom = (width) => width - namesWidth(width);

// variables: [{ id, name, yesNo, planned, rows, totals }] from crossTab.
export function groupMapHtml(variables, groups, width) {
  const names = namesWidth(width);
  const placed = variables.map((v, place) => ({ ...v, place }));
  return `<div class="gmTop">${KEY}<p class="gmRead" id="gmRead" role="status">${POINT}</p></div>
    <div class="groupMap" id="groupMap" tabindex="0" role="group" aria-label="Map of ${plural(variables.length, 'variable')} by ${plural(groups.length, 'group')}. Arrow keys read out one square at a time." data-focus="groupMap">${bandsOf(placed, width - names).map((band, i) => bandHtml(band, groups, names, i === 0)).join('')}</div>`;
}

function readOut(variable, value, group, g) {
  const n = value.counts[g];
  const total = variable.totals[g];
  const share = total >= FEW ? ` (${percent(n, total)})` : total ? ', too few for a share' : '';
  return `<b>${esc(group.label)}</b> · ${esc(variable.yesNo ? variable.name : variable.together ? value.label : `${variable.name}: ${value.label}`)} · <b>${n} of ${plural(total, 'answer')}</b>${share}`;
}

// Arrow keys: a value to the left or right, on into the next variable; a
// group up or down.
function moved([v, r, g], key, variables, groups) {
  if (key === 'ArrowDown') return [v, r, Math.min(groups.length - 1, g + 1)];
  if (key === 'ArrowUp') return [v, r, Math.max(0, g - 1)];
  if (key === 'ArrowRight') return r + 1 < variables[v].rows.length ? [v, r + 1, g] : v + 1 < variables.length ? [v + 1, 0, g] : [v, r, g];
  if (key === 'ArrowLeft') return r > 0 ? [v, r - 1, g] : v > 0 ? [v - 1, variables[v - 1].rows.length - 1, g] : [v, r, g];
  return null;
}

// The table behind a square: its variable's, or its own code's.
const tableOf = ([v, r], variables) => variables[v].rows[r].id ?? variables[v].id;

// open(id): opens a variable's table.
export function wireGroupMap(body, variables, groups, open) {
  const map = $('#groupMap', body);
  if (!map) return;
  const read = $('#gmRead', body);
  let at = null;
  const show = (place) => {
    at = place;
    for (const el of $$('.on', map)) el.classList.remove('on');
    const [v, r, g] = place;
    $(`[data-square="${place.join('.')}"]`, map).classList.add('on');
    read.innerHTML = readOut(variables[v], variables[v].rows[r], groups[g], g);
  };
  const placeOf = (event) => event.target.closest('[data-square]')?.dataset.square.split('.').map(Number);
  map.onpointerover = (event) => { const place = placeOf(event); if (place) show(place); };
  map.onclick = (event) => { const place = placeOf(event); if (place) open(tableOf(place, variables)); };
  map.onkeydown = (event) => {
    if (event.target !== map || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && at) { open(tableOf(at, variables)); return; }
    const next = at ? moved(at, event.key, variables, groups) : event.key.startsWith('Arrow') ? [0, 0, 0] : null;
    if (!next) return;
    event.preventDefault();
    show(next);
    $('.on', map).scrollIntoView({ block: 'nearest' });
  };
}
