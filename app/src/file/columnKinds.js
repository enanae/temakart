// What kind of variable each column is, read from its values, so a survey
// export can be read as it is (epic "Read a survey export as it is", 8 Dec;
// root cause 2: roles used to be guessed from how many different values a
// column had, so a 14-programme column was missed and 36 rating statements
// were offered as groups).
//
// The kinds follow survey research and statistics packages (SPSS variable
// view: measurement level; multiple response sets):
//   open       open-ended question: long, mostly different texts
//   short      short free text ("other, please specify")
//   category   one choice among named values (nominal or ordinal)
//   set        tick boxes, several 0/1 columns read as one variable
//              (multiple response set), such as retning.hum, retning.real
//   scale      rating-scale statements: three or more columns with the same
//              small range of whole numbers (1 to 5)
//   number     a count or measure with many values (age): grouped in ranges
//   id         one value per row, no spaces (a survey system's id)
//   date       a date or time
//   consent    consent yes/no; rows without consent are left out
//   same       one value in every row
//   empty      no values
//
// Pure functions over a sheet ({ columns, rows }), so they can be tested
// without a browser and give the same result on every visit.

import { Ticks } from '../core/ticks.js';

const cellText = (value) => String(value ?? '').trim();

export const KINDS = Object.freeze(['open', 'short', 'category', 'set', 'scale', 'number', 'id', 'date', 'consent', 'same', 'empty']);
// Kinds whose values can be compared as groups of students.
export const GROUP_KINDS = Object.freeze(['category', 'set', 'scale', 'number']);

const OPEN_MEAN_CHARS = 20; // as guessSheet's "real text"
const MOSTLY_DIFFERENT = 0.6; // share of filled cells with their own text
const MAX_CATEGORY_VALUES = 40;
const FEW_VALUES = 12; // always a category, even in a small file (the old rule) // more than any programme or faculty list seen
const MIN_SCALE_COLUMNS = 3;
const MAX_SCALE_VALUE = 10;
const MANY_NUMBERS = 12; // more different numbers than this: ranges
const RANGES = 4;

const CONSENT_NAMES = /samty|consent/i; // samtykke, samtykker, samtyk (real exports shorten names)
const YES = /^(ja|yes|y|j|1|true|sant)$/i;
const NO = /^(nei|no|n|0|false|usant)$/i;
const DATE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/;
const WHOLE = /^-?\d+$/;
const NUMBER = /^-?\d+([.,]\d+)?$/;
const NO_SPACES = /^\S+$/;
const TICK = /^[01]$/;
const SET_NAME = /^(.+?)[._:](.+)$/; // stem.label, stem_label, stem:label

function profile(rows, column) {
  const values = rows.map((row) => cellText(row[column]));
  const filled = values.filter(Boolean);
  const counts = new Map();
  for (const v of filled) counts.set(v, (counts.get(v) ?? 0) + 1);
  const meanChars = filled.reduce((sum, v) => sum + v.length, 0) / (filled.length || 1);
  return { column, values, filled, counts, meanChars };
}

const all = (list, test) => list.length > 0 && list.every((v) => test.test(v));
const mostly = (list, test) => list.length > 0 && list.filter((v) => test.test(v)).length >= 0.9 * list.length;

// Tick-box columns and their stem, with trailing digits taken off the stem
// so retning.hum and retning1.eng are one set (each programme had its own
// list of directions in the survey that led to this rule).
function tickStem(p) {
  if (!all(p.filled, TICK) && p.filled.length) return null;
  const parts = SET_NAME.exec(p.column);
  if (!parts) return null;
  return { stem: parts[1].replace(/\d+$/, '') || parts[1], label: parts[2] };
}

function scaleRange(p) {
  if (!all(p.filled, WHOLE)) return null;
  const numbers = p.filled.map(Number);
  const low = Math.min(...numbers);
  const high = Math.max(...numbers);
  if (low < 0 || high > MAX_SCALE_VALUE || p.counts.size < 3) return null;
  return { low, high };
}

// A count such as age can be all different in a small file; an id is
// named as one, holds letters, or is a long number.
const ID_NAME = /(^|[^a-z])id($|[^a-z])|nr$|number|løpenr|submission/i;
const looksLikeId = (p) => ID_NAME.test(p.column) || !mostly(p.filled, NUMBER) || p.meanChars >= 5;

function singleKind(p, rowCount) {
  const n = p.filled.length;
  if (!n) return 'empty';
  if (p.counts.size === 1) return n === rowCount ? 'same' : 'short'; // a note in a few rows is text
  const values = [...p.counts.keys()];
  if (CONSENT_NAMES.test(p.column) && values.every((v) => YES.test(v) || NO.test(v))) return 'consent';
  if (mostly(p.filled, DATE)) return 'date';
  const different = p.counts.size / n;
  if (p.counts.size === n && n >= 0.9 * rowCount && n >= 5 && p.meanChars <= 40 && all(p.filled, NO_SPACES) && looksLikeId(p)) return 'id';
  if (mostly(p.filled, NUMBER)) return p.counts.size > MANY_NUMBERS ? 'number' : 'category';
  if (different >= MOSTLY_DIFFERENT && p.counts.size > MAX_CATEGORY_VALUES / 4) return p.meanChars >= OPEN_MEAN_CHARS ? 'open' : 'short';
  if (p.counts.size <= FEW_VALUES || (p.counts.size <= MAX_CATEGORY_VALUES && n / p.counts.size >= 2)) return 'category';
  return p.meanChars >= OPEN_MEAN_CHARS ? 'open' : 'short';
}

// Even-sized ranges over whole numbers (quartiles), named "19-21".
function rangesOf(filled) {
  const sorted = filled.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  const cuts = [];
  for (let k = 1; k < RANGES; k++) {
    const cut = sorted[Math.floor((k * sorted.length) / RANGES)];
    if (cut > (cuts.at(-1) ?? -Infinity) && cut > sorted[0]) cuts.push(cut);
  }
  const bounds = [sorted[0], ...cuts, sorted.at(-1) + 1];
  const ranges = bounds.slice(0, -1).map((from, i) => {
    const to = bounds[i + 1] - 1;
    return { from, to, label: from === to ? `${from}` : `${from}-${to}` };
  });
  return (text) => {
    if (!NUMBER.test(text)) return '';
    const n = Number(text.replace(',', '.'));
    return (ranges.find((r) => n >= r.from && n < r.to + 1) ?? ranges.at(-1)).label;
  };
}

function valuesOf(rows, valueOf) {
  const counts = new Map();
  for (const row of rows) {
    const v = String(valueOf(row));
    if (v) counts.set(v, (counts.get(v) ?? 0) + 1);
  }
  return [...counts].map(([value, count]) => ({ value, count }));
}

// The kinds a person may choose for one column instead of the one read
// (walk of the built screen: tverrerf looked like one choice, read as tick
// boxes, with no way to say so). Only kinds its values can carry.
function kindsFor(p, read) {
  const values = [...p.counts.keys()];
  const kinds = ['open', 'short', 'category'];
  if (mostly(p.filled, NUMBER) && p.counts.size > 2) kinds.push('number');
  if (p.counts.size === p.filled.length && all(p.filled, NO_SPACES)) kinds.push('id');
  if (values.length && values.every((v) => YES.test(v) || NO.test(v)) && !all(values, WHOLE)) kinds.push('consent');
  return KINDS.filter((k) => kinds.includes(k) || k === read);
}

// SPLIT: a set read as its separate columns.
export const SPLIT = 'split';

// Returns [{ name, kind, columns, valueOf(row), values: [{ value, count }],
// filled, meanChars, range?, kinds (the kinds it may be given), read (the
// kind read from its values), splitFrom? }], in the order the columns come
// in the sheet. A set or scale takes the place of its first column.
// overrides: { [variable name]: kind }, the kinds a person chose; a set's
// name with SPLIT reads its columns one by one.
export function readKinds(sheet, overrides = {}) {
  const { columns, rows } = sheet;
  const profiles = columns.map((c) => profile(rows, c));

  // Tick boxes that share a stem become one set.
  const stems = new Map();
  for (const p of profiles) {
    const tick = tickStem(p);
    if (tick) stems.set(tick.stem, [...(stems.get(tick.stem) ?? []), { p, label: tick.label }]);
  }
  const names = new Set(columns);
  const setName = (stem) => (names.has(stem) ? `${stem} (tick boxes)` : stem);
  const inSet = new Map();
  const splitFrom = new Map();
  for (const [stem, members] of stems) {
    if (members.length < 2) continue;
    if (overrides[setName(stem)] === SPLIT) for (const m of members) splitFrom.set(m.p.column, setName(stem));
    else for (const m of members) inSet.set(m.p.column, { stem, members });
  }
  const chosen = (p) => overrides[p.column] && overrides[p.column] !== SPLIT;

  // Three or more columns of small whole numbers are rating statements. The
  // scale's top is the one most of them reach, so a statement nobody rated
  // 5 still belongs to the 1-5 statements.
  const candidates = profiles.filter((p) => !inSet.has(p.column) && !splitFrom.has(p.column) && !chosen(p)).map((p) => ({ p, range: scaleRange(p) })).filter((c) => c.range);
  const tops = new Map();
  for (const { range } of candidates) tops.set(range.high, (tops.get(range.high) ?? 0) + 1);
  const top = [...tops].sort((a, b) => b[1] - a[1])[0]?.[0];
  const members = candidates.filter((c) => c.range.high <= top);
  const inScale = new Map();
  if (members.length >= MIN_SCALE_COLUMNS) {
    const label = `${Math.min(...members.map((c) => c.range.low))}-${top}`;
    for (const { p } of members) inScale.set(p.column, label);
  }

  const variables = [];
  const done = new Set();
  for (const p of profiles) {
    if (done.has(p.column)) continue;
    if (inSet.has(p.column)) {
      const { stem, members } = inSet.get(p.column);
      for (const m of members) done.add(m.p.column);
      const name = setName(stem);
      const valueOf = (row) => {
        const ticked = members.filter((m) => cellText(row[m.p.column]) === '1').map((m) => m.label);
        return ticked.length ? new Ticks(ticked) : '';
      };
      // Each box on its own, and the students who ticked none (walk of the
      // built screen: combinations alone hid how many ticked each box).
      const boxes = members.map((m) => ({ value: m.label, count: m.p.filled.filter((v) => v === '1').length }));
      const none = rows.filter((row) => !valueOf(row)).length;
      variables.push({ name, kind: 'set', columns: members.map((m) => m.p.column), labels: members.map((m) => m.label), valueOf, values: valuesOf(rows, valueOf), boxes, none, read: 'set', kinds: ['set', SPLIT] });
      continue;
    }
    done.add(p.column);
    const read = inScale.has(p.column) ? 'scale' : singleKind(p, rows.length);
    const kinds = kindsFor(p, read);
    const kind = kinds.includes(overrides[p.column]) ? overrides[p.column] : read;
    let valueOf = (row) => cellText(row[p.column]);
    if (kind === 'number') {
      const range = rangesOf(p.filled);
      valueOf = (row) => range(cellText(row[p.column]));
    }
    const variable = { name: p.column, kind, read, kinds, columns: [p.column], valueOf, filled: p.filled.length, meanChars: p.meanChars };
    if (splitFrom.has(p.column)) variable.splitFrom = splitFrom.get(p.column);
    if (GROUP_KINDS.includes(kind) || kind === 'consent') variable.values = valuesOf(rows, valueOf);
    if (kind === 'scale') variable.range = inScale.get(p.column);
    variables.push(variable);
  }
  return variables;
}

// Rows whose consent column says no are left out (root cause 3).
export const saysNo = (value) => NO.test(cellText(value));
