// The framework matrix as it is read (Gale et al. 2013, stages 6 and 7): one
// category at a time, a row per student, a column per code. The same view in
// the Interpreting step and in the Report. The category is chosen in one place,
// the list over the table, and the choice is the one made in Charting (plan
// 6, week 2: 8 of 18 simulated users and 5 of 7 experts; a block of tabs
// repeated the step list's categories before).
//
// A coded cell opens to the words that carry the code, so a reader can go
// back from the summary to what was said (16 of 18 and 7 of 7).
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { codingCount } from './stepProgress.js';
import { wideTableHtml, pressedCellHtml, openedRowHtml, keepTablePlace, columnsInViewHtml, wireColumnsInView } from './wideTable.js';
import { matrixTables, answersIn, codedWordsOf, sheetKey } from '../core/frameworkMatrix.js';
import { quoteText } from '../core/quotes.js';

const LOOK = 'matrixTable';
const CHARTED = 'charted';

// The list of categories, each with how far its charting is, and the way to the
// next. sheets: [{ key, name, charted, of }]; at: the one shown.
export const sheetOptionText = ({ name, charted, of }) => `${esc(name)} (${charted} of ${of} cells charted)`;
export function sheetPickerHtml(sheets, at, label) {
  return `<div class="matrixPick">
    <label class="small" for="matrixSheet">${label}</label>
    <select class="field" id="matrixSheet" data-focus="matrixSheet">${sheets.map((s, i) => `<option value="${esc(s.key)}"${i === at ? ' selected' : ''}>${sheetOptionText(s)}</option>`).join('')}</select>
    <button class="btn small" id="matrixNextSheet" data-focus="matrixNextSheet"${at < sheets.length - 1 ? '' : ' disabled'}>Next category</button>
  </div>`;
}

export function wireSheetPicker(box, ws) {
  const list = $('#matrixSheet', box);
  if (!list) return;
  const show = (key, focus) => { ws.matrixSheet = key; ws.focusNext(focus); ws.render(); };
  list.onchange = () => show(list.value, 'matrixSheet');
  $('#matrixNextSheet', box).onclick = () => show($('option:checked', list).nextElementSibling.value, 'matrixNextSheet');
}

// A sheet's count: charted cells, out of the cells with a coded answer.
function countOf({ rows }) {
  const states = rows.flatMap((r) => r.states).filter(Boolean);
  return { charted: states.filter((s) => s === CHARTED).length, of: states.length };
}

const shownAt = (ws, tables) => Math.max(0, tables.findIndex((t) => t.key === ws.matrixSheet));

const cellKey = (personId, label) => `${personId}|${label}`;
const openCells = (ws) => (ws.matrixOpenCells ??= new Set());

// What was said, behind a cell.
function behindHtml(ws, context, table, row, k) {
  const { project } = ws;
  const label = table.labels[k];
  const theirs = answersIn(project, context.answers, row.personId, label);
  const textOf = new Map(theirs.map((a) => [a.id, a.text]));
  const said = (place) => `“${esc(quoteText(project.deid, place, textOf.get(place.answerId)))}”`;
  const words = codedWordsOf(project, theirs, label).map((part) => `<p class="quote">${said(part)}</p>`).join('')
    + project.quotes.quotes.filter((q) => textOf.has(q.answerId)).map((q) => `<p class="small">Chosen as a quote: ${said(q)}</p>`).join('');
  const inside = `<p class="small"><b>${esc(table.codes[k])}</b>, ${esc(row.student)}</p>${words}`;
  return openedRowHtml({ key: cellKey(row.personId, label), columns: table.codes.length + 1, inside });
}

const NOTE = {
  own: '<span class="srOnly">not charted: </span>',
  copied: '<span class="srOnly">not charted: </span>',
};

function cellHtml(ws, table, row, k) {
  const state = row.states[k];
  if (!state) return '<td><span class="srOnly">not indexed</span></td>';
  const key = cellKey(row.personId, table.labels[k]);
  const text = state === 'none' ? 'no summary yet' : esc(row.texts[k]);
  const inside = `${NOTE[state] ?? ''}${text}${state === 'copied' ? ' <span class="small">(copied from the answer)</span>' : ''}`;
  return `<td${state === CHARTED ? '' : ' class="notCharted"'}>${pressedCellHtml({ key, open: openCells(ws).has(key), inside })}</td>`;
}

// A student's group beside every row could point to one person in a small
// group (plan 5, week 5); Compare groups shows groups, and the file asks
// about small ones. The rows are the person's data (students and their
// summaries), not words the app asks them to read (data-own, screenLoad).
function rowsHtml(ws, context, table) {
  const opened = (row) => table.labels.map((label, k) => (row.states[k] && openCells(ws).has(cellKey(row.personId, label)) ? behindHtml(ws, context, table, row, k) : '')).join('');
  // How many codes the row has: with its codes out of view a row looks empty.
  const coded = (row) => row.states.filter(Boolean).length;
  const codesOfRow = (row) => (coded(row) ? ` <span class="small rowCodes">${plural(coded(row), table.byQuestion ? 'question' : 'code')}</span>` : '');
  return table.rows.map((row) => `<tr data-person="${esc(row.personId)}"><th scope="row">${esc(row.student)}${codesOfRow(row)}</th>${table.codes.map((_, k) => cellHtml(ws, table, row, k)).join('')}</tr>${opened(row)}`).join('');
}

const tablesOf = (ws, context) => matrixTables(ws.project, context, (text) => ws.project.deid.shown(text, null));

// What an empty cell means, said while the sheet has one. Answers still to
// be read can give the student the code later.
function emptyCellWords(ws, { rows, byQuestion }) {
  if (!rows.some((row) => row.states.includes(''))) return '';
  const { done, of } = codingCount(ws);
  const left = of - done;
  const means = byQuestion ? 'the student did not answer the question' : `none of their answers has the code${left ? ' so far' : ''}`;
  return `${left ? `, ${plural(left, 'answer')} not opened yet` : ''}. An empty cell: ${means}`;
}

export function matrixHtml(ws, context) {
  const tables = tablesOf(ws, context);
  if (!tables.length) {
    const charting = ws.routeNav.nameOf(['frameworkMatrix'], 'the charting step');
    return `<section class="reportCat"><h4>Framework matrix</h4><p class="small">No codes yet. The matrix fills in as you chart summaries in ${esc(charting)}.</p></section>`;
  }
  const at = shownAt(ws, tables);
  const table = tables[at];
  const words = `${plural(table.rows.length, 'student')} with an answer opened for coding${emptyCellWords(ws, table)}.`;
  return `<section class="reportCat matrixReport" aria-labelledby="matrixTitle">
    <div class="matrixHead"><h4 id="matrixTitle">Framework matrix</h4>${sheetPickerHtml(tables.map((t) => ({ ...t, ...countOf(t) })), at, 'Category')}</div>
    <p data-help="Framework matrix">One sheet per category, one row per student with an answer opened for coding, one column per code. Press a cell to see the student’s words that have the code. Pale text is not charted yet: no summary, the student’s own words, or a summary copied from the answer.</p>
    <div class="matrixLine"><p class="small">${words}</p>${columnsInViewHtml(LOOK, table.byQuestion ? 'Questions' : 'Codes')}</div>
    ${wideTableHtml({
    label: `${table.name}, framework matrix`, look: LOOK, columns: table.codes.length, caption: `${table.name}. ${words}`,
    head: ['<span class="srOnly">Student</span>', ...table.codes.map(esc)].map((h) => `<th scope="col">${h}</th>`).join(''),
    body: `<tbody data-own>${rowsHtml(ws, context, table)}</tbody>`,
  })}</section>`;
}

// Opened in place: nothing is drawn again, so the pressed cell stays where
// it is and the row opens under it.
function wireCells(box, ws, context, asShown) {
  const table = () => { const all = tablesOf(ws, context); return all[shownAt(ws, all)]; };
  for (const button of $$('[data-behind]', box)) {
    button.onclick = () => {
      const key = button.dataset.behind;
      const line = button.closest('tr');
      const opening = !openCells(ws).delete(key);
      button.setAttribute('aria-expanded', String(opening));
      if (!opening) { $(`[data-behind-row="${CSS.escape(key)}"]`, box)?.remove(); return; }
      openCells(ws).add(key);
      line.insertAdjacentHTML('afterend', asShown(() => {
        const shown = table();
        const row = shown.rows.find((r) => String(r.personId) === line.dataset.person);
        return behindHtml(ws, context, shown, row, [...line.children].indexOf(button.closest('td')) - 1);
      }));
    };
  }
}

// asShown(make): how the screen shows the person's words (the Report covers
// words not yet checked in De-identify).
export function wireMatrix(box, ws, context, asShown = (make) => make()) {
  if (!$('.matrixReport', box)) return;
  wireSheetPicker(box, ws);
  wireCells(box, ws, context, asShown);
  wireColumnsInView(box, LOOK);
  keepTablePlace(box, LOOK, `${ws.routeNav?.step?.tool ?? ''}|${ws.matrixSheet ?? ''}`);
}
