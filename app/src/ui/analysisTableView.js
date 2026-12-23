// Design round 64 (Q7, walk change 4): the analysis table on screen, the
// table students put in their thesis and supervisors read first (meaning
// unit, condensed meaning unit, code, subcategory, category, theme). Read
// only; the levels show once a code sits in one. Each row opens to its
// whole answer with the meaning unit marked; the person ticks example rows
// for the appendix, and they are copied with the total number of rows. The
// file with every row (and every other judgement) is saved under Exports.
// It sits in Draft and exports, beside the methods section draft, and the
// Report step and the coding screen open it there. Cells holding the
// person's data (their answers, condensations, codes) carry data-own, so
// the route check's word budget leaves them out, as it does answer text.
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { analysisRows, shownLevels, examplesOf } from '../core/analysisTable.js';
import { rulesFor } from '../core/kindRules.js';
import { groupWords, levelName } from '../core/methodWords.js';
import { quoteText } from '../core/quotes.js';
import { withUncheckedCovered } from './shownText.js';

export const TABLE_PAGE = 50;
// The levels in the method's own words: in thematic analysis the column
// beside the code is Theme, not Category (plan 5, week 6).
const LEVELS = ['theme', 'category', 'subcategory']; // the highest first
function levelHead(project, levels, level) {
  const height = levels.includes('theme') ? LEVELS.length : levels.length;
  const depth = LEVELS.slice(LEVELS.length - height).indexOf(level);
  const name = height === 1 ? groupWords(project.method).one : levelName(project.method, height, depth);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// One answer can stand on several rows, so both are counted, each with its
// unit (649 answers coded beside 1,114 rows read as two totals).
const rowsOf = (rows) => {
  const answers = new Set(rows.map((r) => r.answerId)).size;
  return `${plural(rows.length, 'row')} from ${plural(answers, 'answer')}${rows.length > answers ? ', one row for each code applied' : ''}`;
};
// "Meaning unit" is Graneheim and Lundman's and Malterud's term; the other
// methods code segments. The condensed column shows where meaning units are
// condensed, or once one is.
const usesMeaningUnits = (project) => rulesFor(project).condense === 'on' || project.method?.kind === 'malterud';
function columnsOf(project, rows) {
  return [
    { head: 'Student', cell: (row) => `Student ${row.student}` },
    { head: usesMeaningUnits(project) ? 'Meaning unit' : 'Coded segment', cell: (row) => row.meaningUnit },
    ...(rulesFor(project).condense === 'on' || rows.some((row) => row.condensed) ? [{ head: 'Condensed meaning unit', cell: (row) => row.condensed, html: condensedHtml }] : []),
    { head: 'Code', cell: (row) => row.label, html: codeHtml },
    ...shownLevels(rows).map((level, _, levels) => ({ head: levelHead(project, levels, level), cell: (row) => row[level] })),
  ];
}

// The rows the screen shows: meaning units with their codes or marks.
export function screenRows(ws, context) {
  const { deid } = ws.project;
  const part = (a, s) => quoteText(deid, { answerId: a.id, personId: a.personId, from: s.from, to: s.to }, a.text);
  return analysisRows(ws.project, { answers: context.answers, numbers: context.numbers, own: (text) => deid.shown(text, null), part })
    .filter((r) => r.kind !== 'judgement');
}

const examplesChosen = (ws) => ws.project.report.examples ?? [];

function codeHtml(row) {
  if (row.label) return esc(row.label);
  if (!row.role) return '';
  const words = row.role === 'not relevant' ? `Not relevant${row.value ? `: ${row.value}` : ''}` : row.role === 'relevant' ? 'Relevant, no code yet' : row.role;
  return `<span class="small">${esc(words)}</span>`;
}

const condensedHtml = (row) => (row.condensed ? `${esc(row.condensed)}${row.sameAsText ? ' <span class="small">(same as the text)</span>' : ''}` : '');

function rowHtml(ws, row, columns, context) {
  const chosen = examplesChosen(ws).includes(row.key);
  const open = ws.tableOpen === row.key;
  // The student cell says "Student 122" on its own; a label in front read
  // "Student: Student 122" (laptop review 4).
  const cells = columns.map(({ head, cell, html }, i) => {
    const shown = html ? html(row) : esc(cell(row));
    return i ? `<td data-l="${esc(head)}" data-own>${shown}</td>` : `<td class="rowWho">${shown}</td>`;
  });
  return `<tr${chosen ? ' class="example"' : ''}>
    <td><label class="exampleTick"><input type="checkbox" data-example="${esc(row.key)}" data-focus="example-${esc(row.key)}"${chosen ? ' checked' : ''} aria-label="Example row: ${esc(row.meaningUnit.slice(0, 40))}"></label></td>
    ${cells.join('')}
    <td><button class="btn small show showHide" data-whole="${esc(row.key)}" data-focus="whole-${esc(row.key)}" aria-expanded="${open}">Whole answer</button></td></tr>
    ${open ? `<tr class="wholeRow"><td></td><td colspan="${cells.length + 1}" data-own>${wholeHtml(ws, row, context)}</td></tr>` : ''}`;
}

// The whole answer with the meaning unit marked, placeholders in.
function wholeHtml(ws, row, context) {
  const a = context.answersById?.get(row.answerId) ?? context.answers.find((x) => String(x.id) === row.answerId);
  if (!a) return '';
  const piece = (from, to) => (to > from ? esc(quoteText(ws.project.deid, { answerId: a.id, personId: a.personId, from, to }, a.text)) : '');
  if (row.from === '') return `<p class="quote"><mark class="coded on">${piece(0, a.text.length)}</mark></p>`;
  return `<p class="quote">${piece(0, row.from)} <mark class="coded on">${piece(row.from, row.to)}</mark> ${piece(row.to, a.text.length)}</p>`;
}

export function analysisTableHtml(ws, context) {
  const rows = screenRows(ws, context);
  if (!rows.length) return `<h3 id="tableHead">Analysis table</h3><p class="small">${usesMeaningUnits(ws.project) ? 'No meaning units with a code or a condensed meaning unit yet.' : 'Nothing is coded yet.'}</p>`;
  const columns = columnsOf(ws.project, rows);
  const examples = examplesOf(rows, examplesChosen(ws));
  const onlyExamples = ws.tableExamples && examples.rows.length;
  const shown = onlyExamples ? examples.rows : rows.slice(0, ws.tableShown ?? TABLE_PAGE);
  const more = onlyExamples ? 0 : rows.length - shown.length;
  return `<h3 id="tableHead" tabindex="-1" data-focus="tableHead">Analysis table</h3>
    <p class="small" role="status" id="tableCount">${rowsOf(rows)}. ${examples.rows.length ? `${plural(examples.rows.length, 'example row')} chosen for the appendix` : 'Tick rows to choose examples for the appendix'}.</p>
    <div class="nav">${examples.rows.length ? `<button class="btn small show" id="tableExamples" data-focus="tableExamples" aria-pressed="${Boolean(onlyExamples)}">Only the example rows</button>
      <button class="btn small" id="tableCopy" data-focus="tableCopy">Copy the example rows</button>` : ''}</div>
    <div class="satTable analysisTable"><table>
      <thead><tr><th><span class="sr">Example</span></th>${columns.map(({ head }) => `<th>${head}</th>`).join('')}<th><span class="sr">Whole answer</span></th></tr></thead>
      <tbody>${shown.map((r) => rowHtml(ws, r, columns, context)).join('')}</tbody></table></div>
    ${more ? `<button class="btn small show" id="tableMore" data-focus="tableMore">Show ${Math.min(TABLE_PAGE, more)} more of ${plural(more, 'row')}</button>` : ''}
    <p class="small">The analysis-table file under Exports holds every row, and the other judgements too (themes an answer fits, framework cells).</p>`;
}

// Tab-separated, so it pastes into a Word or Excel table. The rows are for
// readers of an appendix, so the student's number stays in the project
// (plan 6, week 1).
function examplesText(project, rows, examples) {
  const columns = columnsOf(project, rows).filter(({ head }) => head !== 'Student');
  const line = (cells) => cells.map((c) => String(c ?? '').replace(/\s+/g, ' ')).join('\t');
  return [line(columns.map(({ head }) => head)), ...examples.rows.map((row) => line(columns.map(({ cell }) => cell(row)))), '', `${examples.rows.length} example rows of ${examples.of} in the analysis table.`].join('\n');
}

export function wireAnalysisTable(box, ws, context, after) {
  const redraw = (focus) => { ws.focusNext(focus); after(focus); };
  for (const tick of $$('[data-example]', box)) {
    tick.onchange = () => {
      const keys = new Set(examplesChosen(ws));
      if (tick.checked) keys.add(tick.dataset.example); else keys.delete(tick.dataset.example);
      ws.project.setExampleRows([...keys]);
      ws.changed();
      redraw(tick.dataset.focus);
    };
  }
  for (const button of $$('[data-whole]', box)) {
    button.onclick = () => { ws.tableOpen = ws.tableOpen === button.dataset.whole ? null : button.dataset.whole; redraw(button.dataset.focus); };
  }
  $('#tableMore', box)?.addEventListener('click', () => { ws.tableShown = (ws.tableShown ?? TABLE_PAGE) + TABLE_PAGE; redraw('tableMore'); });
  $('#tableExamples', box)?.addEventListener('click', () => { ws.tableExamples = !ws.tableExamples; redraw('tableExamples'); });
  $('#tableCopy', box)?.addEventListener('click', async () => {
    const rows = withUncheckedCovered(ws, () => screenRows(ws, context));
    const text = examplesText(ws.project, rows, examplesOf(rows, examplesChosen(ws)));
    try { await navigator.clipboard.writeText(text); ws.say('Copied the example rows, with the number of rows in the table and without student numbers. Paste them into a table in your text.'); }
    catch { ws.say('The browser did not allow copying here.'); }
  });
}
