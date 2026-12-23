// Design round 64 (Q7, walk change 4): the analysis table on screen, the
// table students put in their thesis and supervisors read first (meaning
// unit, condensed meaning unit, code, subcategory, category, theme). Read
// only; the levels show once a code sits in one. The person ticks example
// rows for the appendix, and they are copied with the total number of rows.
// The file with every row (and every other judgement) is saved under
// Exports. It sits in Draft and exports, beside the methods section draft,
// and the Report step and the coding screen open it there.
//
// Plan 6, week 2 (18 of 18 simulated users, 7 of 7 experts): one row per
// coded segment, its words printed once, with a line for each code beside
// its own theme. A segment with three codes stood three times before, and
// read as three segments. Pressing the words opens the answer they are from.
import { $, $$, esc, formatNumber } from './dom.js';
import { plural } from './plural.js';
import { analysisRows, shownLevels, examplesOf, unitsOf } from '../core/analysisTable.js';
import { rulesFor } from '../core/kindRules.js';
import { groupWords, levelName } from '../core/methodWords.js';
import { quoteText } from '../core/quotes.js';
import { withUncheckedCovered } from './shownText.js';
import { wideTableHtml, pressedCellHtml, openedRowHtml, keepTablePlace } from './wideTable.js';

const LOOK = 'analysisTable';
export const TABLE_PAGE = 50; // rows
// The levels in the method's own words: in thematic analysis the column
// beside the code is Theme, not Category (plan 5, week 6).
const LEVELS = ['theme', 'category', 'subcategory']; // the highest first
function levelHead(project, levels, level) {
  const height = levels.includes('theme') ? LEVELS.length : levels.length;
  const depth = LEVELS.slice(LEVELS.length - height).indexOf(level);
  const name = height === 1 ? groupWords(project.method).one : levelName(project.method, height, depth);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// "Meaning unit" is Graneheim and Lundman's and Malterud's term; the other
// methods code segments. The condensed column shows where meaning units are
// condensed, or once one is.
const usesMeaningUnits = (project) => rulesFor(project).condense === 'on' || project.method?.kind === 'malterud';
const unitWord = (project) => (usesMeaningUnits(project) ? 'meaning unit' : 'coded segment');

const condensedHtml = (row) => (row.condensed ? `${esc(row.condensed)}${row.sameAsText ? ' <span class="small">(same as the text)</span>' : ''}` : '');

function codeWords(row) {
  if (row.label) return row.label;
  if (!row.role) return 'no code yet';
  if (row.role === 'not relevant') return `Not relevant${row.value ? `: ${row.value}` : ''}`;
  return row.role === 'relevant' ? 'Relevant, no code yet' : row.role;
}
const codeHtml = (row) => (row.label ? esc(row.label) : `<span class="small">${esc(codeWords(row))}</span>`);

const inNoGroup = (row) => Boolean(row.label) && !LEVELS.some((level) => row[level]);

// The columns that a unit fills once, and those with a line per code.
function columnsOf(project, rows) {
  const condenses = rulesFor(project).condense === 'on' || rows.some((row) => row.condensed);
  const levels = shownLevels(rows);
  const noGroup = `in no ${groupWords(project.method).one} yet`;
  return {
    once: [
      { head: 'Student', cell: (row) => `Student ${row.student}` },
      { head: usesMeaningUnits(project) ? 'Meaning unit' : 'Coded segment', cell: (row) => row.meaningUnit },
      ...(condenses ? [{ head: 'Condensed meaning unit', cell: (row) => row.condensed, html: condensedHtml }] : []),
    ],
    perCode: [
      { head: project.words('Code'), cell: codeWords, html: codeHtml },
      ...levels.map((level, i) => {
        const missing = (row) => i === 0 && inNoGroup(row);
        return {
          head: levelHead(project, levels, level),
          cell: (row) => (missing(row) ? noGroup : row[level]),
          html: (row) => (missing(row) ? `<span class="small">${esc(noGroup)}</span>` : esc(row[level])),
        };
      }),
    ],
  };
}

// The rows of the file that the screen shows: units with their codes or marks.
export function screenRows(ws, context) {
  const { deid } = ws.project;
  const part = (a, s) => quoteText(deid, { answerId: a.id, personId: a.personId, from: s.from, to: s.to }, a.text);
  return analysisRows(ws.project, { answers: context.answers, numbers: context.numbers, own: (text) => deid.shown(text, null), part })
    .filter((r) => r.kind !== 'judgement');
}

const examplesChosen = (ws) => ws.project.report.examples ?? [];
const openAnswers = (ws) => (ws.tableOpenAnswers ??= new Set());

// Words longer than this are cut after four lines until they are pressed.
const SHORT = 260; // characters
const opens = (row) => row.from !== '' || row.meaningUnit.length > SHORT;

function wordsHtml(ws, unit) {
  const [row] = unit.lines;
  if (!opens(row)) return `<span class="unitWords">${esc(row.meaningUnit)}</span>`;
  return pressedCellHtml({ key: unit.key, open: openAnswers(ws).has(unit.key), inside: `<span class="unitWords">${esc(row.meaningUnit)}</span>` });
}

function unitHtml(ws, unit, columns, context) {
  const [first, ...others] = unit.lines;
  const chosen = examplesOf([unit], examplesChosen(ws)).units.length > 0;
  const span = others.length ? ` rowspan="${unit.lines.length}"` : '';
  const cell = ({ head, cell: value, html }, row, attributes = '') => `<td${attributes} data-l="${esc(head)}">${html ? html(row) : esc(value(row))}</td>`;
  const [who, words, ...condensed] = columns.once;
  const codes = (row) => columns.perCode.map((c) => cell(c, row)).join('');
  return `<tbody data-own${chosen ? ' class="example"' : ''}><tr>
    <td${span} class="tick"><label class="exampleTick"><input type="checkbox" data-example="${esc(unit.key)}" data-focus="example-${esc(unit.key)}"${chosen ? ' checked' : ''} aria-label="Example row: ${esc(first.meaningUnit.slice(0, 40))}"></label></td>
    <td${span} class="rowWho">${esc(who.cell(first))}</td>
    <td${span} class="words">${wordsHtml(ws, unit)}</td>
    ${condensed.map((c) => cell(c, first, span)).join('')}${codes(first)}</tr>
    ${others.map((row) => `<tr>${codes(row)}</tr>`).join('')}${openAnswers(ws).has(unit.key) ? wholeHtml(ws, unit, columns, context) : ''}</tbody>`;
}

const widthOf = (columns) => 1 + columns.once.length + columns.perCode.length;

// The whole answer with the unit marked, placeholders in.
function wholeHtml(ws, unit, columns, context) {
  const [row] = unit.lines;
  const a = context.answersById?.get(row.answerId) ?? context.answers.find((x) => String(x.id) === row.answerId);
  if (!a) return '';
  const piece = (from, to) => (to > from ? esc(quoteText(ws.project.deid, { answerId: a.id, personId: a.personId, from, to }, a.text)) : '');
  const [from, to] = row.from === '' ? [0, a.text.length] : [row.from, row.to];
  return openedRowHtml({
    key: unit.key, columns: widthOf(columns),
    inside: `<p class="small">The whole answer</p><p class="quote">${piece(0, from)} <mark class="coded on">${piece(from, to)}</mark> ${piece(to, a.text.length)}</p>`,
  });
}

// One answer can stand on several rows, so both are counted, each with its
// unit (649 answers coded beside 1,114 rows read as two totals).
function countWords(project, units) {
  const answers = new Set(units.map((u) => u.lines[0].answerId)).size;
  return `${plural(units.length, 'row')} from ${plural(answers, 'answer')}, one row for each ${unitWord(project)} with its codes`;
}

export function analysisTableHtml(ws, context) {
  const rows = screenRows(ws, context);
  if (!rows.length) return `<h3 id="tableHead">Analysis table</h3><p class="small">${usesMeaningUnits(ws.project) ? 'No meaning units with a code or a condensed meaning unit yet.' : 'Nothing is coded yet.'}</p>`;
  const units = unitsOf(rows);
  const columns = columnsOf(ws.project, rows);
  const examples = examplesOf(units, examplesChosen(ws)).units;
  const onlyExamples = ws.tableExamples && examples.length;
  const shown = onlyExamples ? examples : units.slice(0, ws.tableShown ?? TABLE_PAGE);
  const more = onlyExamples ? 0 : units.length - shown.length;
  const heads = [...columns.once, ...columns.perCode].map(({ head }) => `<th scope="col">${esc(head)}</th>`).join('');
  return `<h3 id="tableHead" class="srOnly" tabindex="-1" data-focus="tableHead">Analysis table</h3>
    <div class="tableTop"><p class="small" role="status" id="tableCount">${countWords(ws.project, units)}. ${examples.length ? `${plural(examples.length, 'example row')} chosen for the appendix` : 'Tick rows to choose examples for the appendix'}.</p>
    ${examples.length ? `<div class="nav"><button class="btn small show" id="tableExamples" data-focus="tableExamples" aria-pressed="${Boolean(onlyExamples)}">Only the example rows</button>
      <button class="btn small" id="tableCopy" data-focus="tableCopy">Copy the example rows</button></div>` : ''}</div>
    ${wideTableHtml({
    label: 'Analysis table', look: LOOK, columns: widthOf(columns) - 1,
    head: `<th scope="col" class="tick"><span class="srOnly">Example</span></th>${heads}`,
    body: shown.map((u) => unitHtml(ws, u, columns, context)).join(''),
  })}
    ${more ? `<button class="btn small show" id="tableMore" data-focus="tableMore">Show ${Math.min(TABLE_PAGE, more)} more of the ${formatNumber(more)} left</button>` : ''}
    <p class="small">“One row per answer (CSV)”, under Draft and exports, also saves an analysis-table file. It has a row for each ${ws.project.codeNoun[0]} applied (${formatNumber(rows.length)}), and for the other judgements (themes an answer fits, framework cells).</p>`;
}

// The rows are for readers of an appendix, so the student's number stays in
// the project (plan 6, week 1). Two forms of the same table: Word and Google
// Docs paste the first, a spreadsheet or plain text the second.
function examplesToCopy(project, rows) {
  const { once, perCode } = columnsOf(project, rows);
  const columns = [...once.filter(({ head }) => head !== 'Student'), ...perCode];
  const { units, of } = examplesOf(unitsOf(rows), project.report.examples);
  const value = ({ cell }, row) => String(cell(row) ?? '').replace(/\s+/g, ' ');
  const isOnce = (column) => once.includes(column);
  const total = `${plural(units.length, 'example row')} of ${of} in the analysis table.`;
  const lines = units.flatMap(({ lines: codes }) => codes.map((row, i) => columns.map((c) => (i && isOnce(c) ? '' : value(c, row))).join('\t')));
  const text = [columns.map(({ head }) => head).join('\t'), ...lines, '', total].join('\n');
  const tr = (row, i, count) => `<tr>${columns.filter((c) => !i || !isOnce(c)).map((c) => `<td${isOnce(c) && count > 1 ? ` rowspan="${count}"` : ''}>${esc(value(c, row))}</td>`).join('')}</tr>`;
  const html = `<table border="1"><thead><tr>${columns.map(({ head }) => `<th>${esc(head)}</th>`).join('')}</tr></thead><tbody>${units.map(({ lines: codes }) => codes.map((row, i) => tr(row, i, codes.length)).join('')).join('')}</tbody></table><p>${total}</p>`;
  return { text, html };
}

async function copyBoth({ text, html }) {
  if (!globalThis.ClipboardItem || !navigator.clipboard.write) { await navigator.clipboard.writeText(text); return; }
  const blob = (type, content) => new Blob([content], { type });
  await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob('text/plain', text), 'text/html': blob('text/html', html) })]);
}

// Opened in place, so the pressed row stays where it is.
function toggleAnswer(ws, context, button) {
  const key = button.dataset.behind;
  const body = button.closest('tbody');
  const opening = !openAnswers(ws).delete(key);
  button.setAttribute('aria-expanded', String(opening));
  if (!opening) { $('.behindRow', body)?.remove(); return; }
  openAnswers(ws).add(key);
  body.insertAdjacentHTML('beforeend', withUncheckedCovered(ws, () => {
    const rows = screenRows(ws, context);
    return wholeHtml(ws, unitsOf(rows).find((u) => u.key === key), columnsOf(ws.project, rows), context);
  }));
}

export function wireAnalysisTable(box, ws, context, after) {
  const redraw = (focus) => { ws.focusNext(focus); after(focus); };
  for (const tick of $$('[data-example]', box)) {
    tick.onchange = () => {
      const { units } = examplesOf(unitsOf(screenRows(ws, context)), [tick.dataset.example]);
      const keys = new Set(examplesChosen(ws));
      // Unticked: a unit chosen by any of its codes is chosen no more.
      for (const key of units.flatMap((u) => u.keys)) keys.delete(key);
      if (tick.checked) keys.add(tick.dataset.example);
      ws.project.setExampleRows([...keys]);
      ws.changed();
      redraw(tick.dataset.focus);
    };
  }
  for (const button of $$('[data-behind]', box)) button.onclick = () => toggleAnswer(ws, context, button);
  $('#tableMore', box)?.addEventListener('click', () => { ws.tableShown = (ws.tableShown ?? TABLE_PAGE) + TABLE_PAGE; redraw('tableMore'); });
  $('#tableExamples', box)?.addEventListener('click', () => { ws.tableExamples = !ws.tableExamples; redraw('tableExamples'); });
  $('#tableCopy', box)?.addEventListener('click', async () => {
    const copy = withUncheckedCovered(ws, () => examplesToCopy(ws.project, screenRows(ws, context)));
    try {
      await copyBoth(copy);
      ws.say('Copied the example rows, with the number of rows in the table and without student numbers. Paste them into your text.');
    } catch { ws.say('The browser did not allow copying here.'); }
  });
  keepTablePlace(box, LOOK, ws.tableExamples ? 'examples' : 'all');
}
