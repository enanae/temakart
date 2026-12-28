// Second screen for a table made for people (a cross-tab). Design round 25
// (round 10, problem 4): the person checks the reading against their own
// cells, not a drawing. The top of their sheet, each kind of cell coloured,
// where pointing at or moving to a cell says what it becomes; then the
// first answers as they will be read, one per row, whose column headers
// are where the two groups are named.
import { $, $$, esc, formatNumber } from './dom.js';
import { plural } from './plural.js';
import { savedHereHtml, wireSavedHere } from './savedHere.js';
import { rememberChoiceHtml, wireRememberChoice } from './rememberChoice.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { columnLetter } from '../file/grid.js';
import { crossTabAnswers, studentCounts, describeCell, groupNames, cellName } from '../file/crossTab.js';

const PREVIEW_ANSWERS = 4; // rows of the reshaped table shown
const SHEET_DATA_ROWS = 6; // rows of answers shown under the header in the sheet preview
const CELL_CHARS = 40;

const clip = (text, n) => (text.length > n ? `${text.slice(0, n)}…` : text);

// The two groups the person names, as headers of the reshaped table.
// help: where the names come from in the sheet.
function nameHeader(key, value, help) {
  return `<th scope="col"><input class="field nameField" id="label-${key}" value="${esc(value)}" autocomplete="off" aria-label="Column name for ${esc(help)}" title="${esc(help)}"></th>`;
}

function countsTable(layout, names) {
  const rows = studentCounts(layout);
  const totals = layout.groups.map((_, k) => rows.reduce((sum, row) => sum + row.counts[k], 0));
  const cell = (n) => `<td>${formatNumber(n)}</td>`;
  return `<table class="counts">
    <caption class="small">Students in each group</caption>
    <tr><th scope="col">${esc(names.section)}</th>${layout.groups.map((g) => `<th scope="col">${esc(g)}</th>`).join('')}<th scope="col">All</th></tr>
    ${rows.map((row) => `<tr><th scope="row">${esc(row.label || '(no label)')}</th>${row.counts.map(cell).join('')}${cell(row.counts.reduce((a, b) => a + b, 0))}</tr>`).join('')}
    <tr class="total"><th scope="row">All</th>${totals.map(cell).join('')}${cell(layout.students.length)}</tr>
  </table>`;
}

// The first answers as the app will read them, one per row.
function rowsTable(layout, names) {
  return crossTabAnswers(layout, names).slice(0, PREVIEW_ANSWERS).map((a) => `<tr><td>${esc(a.personId)}</td>
    <td>${esc(a.background[names.group])}</td><td>${esc(a.background[names.section])}</td><td>${esc(a.question)}</td><td class="answerCell">${esc(clip(a.text, 220))}</td></tr>`).join('');
}

// ---- the sheet preview: point at a cell to see what it becomes ----
// The sheet, the answer a cell becomes and the rows read are the person's
// own file, not words the app asks them to read (data-own, screenLoad;
// week 3: the survey table's check was over its limit on its cells).
function previewColumns(layout) {
  const blockColumns = layout.blocks.flatMap((b) => [...b.prompts.map((p) => p.column), b.codesColumn]).filter((c) => c !== null);
  return [layout.labelColumn, ...blockColumns.sort((a, b) => a - b)];
}

function previewRows(layout) {
  const last = Math.min(layout.grid.length, layout.firstData + SHEET_DATA_ROWS);
  return Array.from({ length: last - layout.headerTop }, (_, k) => layout.headerTop + k);
}

// Each kind of cell has its colour, named in the key above the sheet.
const CELL_CLASS = { prompt: 'cQuestion', group: 'cGroup', section: 'cSection', codes: 'cCodes' };

function sheetPreview(layout) {
  const columns = previewColumns(layout);
  const rows = previewRows(layout).map((r) => `<tr><th class="rn" scope="row">${r + layout.origin.row + 1}</th>${columns.map((c) => {
    const text = String(layout.grid[r]?.[c] ?? '').trim();
    const kind = text ? CELL_CLASS[describeCell(layout, r, c).kind] ?? '' : '';
    return `<td class="${kind}" data-r="${r}" data-c="${c}" tabindex="-1" aria-label="Cell ${cellName(layout, r, c)}">${esc(clip(text, CELL_CHARS))}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="gridWrap"><table class="xl" id="sheet" data-own><caption class="srOnly">Top of your sheet. Use the arrow keys to move between cells; what a cell becomes is said below the sheet.</caption>${rows}</table></div>`;
}

function sheetKey(names) {
  const item = (cls, name) => `<li><i class="${cls}"></i>${esc(name)}</li>`;
  return `<ul class="sheetKey small" aria-hidden="true">${item('cQuestion', 'Question')}${item('cGroup', names.group)}${item('cSection', names.section)}${item('', 'Answer')}</ul>`;
}

function chip(text) { return `<span class="code">${esc(text)}</span>`; }

function cellMeaning(info, names) {
  const head = (verb) => `<span class="small">Cell ${esc(info.name)} ${verb}</span>`;
  switch (info.kind) {
    case 'answer': {
      const others = info.others.map((o) => `Same student, cell ${esc(o.name)}: their ${esc(o.prompt)}.`).join(' ');
      return `${head('becomes')}<p class="quote" data-own>${esc(info.text)}</p>
        <div class="codes">${chip(`Student ${info.student.id}`)}${chip(`${names.group}: ${info.student.group}`)}${chip(`${names.section}: ${info.student.section.label}`)}${chip(`Question: ${info.prompt}`)}</div>
        ${others ? `<span class="small">${others}</span>` : ''}`;
    }
    case 'empty':
      return `${head('is empty')}<p>Left out. Student ${esc(info.student.id)} has no answer to ${esc(info.prompt)}.</p>`;
    case 'prompt':
      return `${head('names a question')}<p>Every answer under it is an answer to ${esc(info.text)}.</p>`;
    case 'group':
      return `${head('names a group')}<p>Every answer in its columns gets ${esc(names.group)}: ${esc(info.text)}.</p>`;
    case 'section':
      return `${head('starts a section')}<p>The ${plural(info.students, 'student')} from here to the next label get ${esc(names.section)}: ${esc(info.text)}.</p>`;
    case 'codes':
      return info.student
        ? `${head('holds codes typed in the file')}<p>${esc(info.text) || '(empty)'}</p><span class="small">For student ${esc(info.student.id)}. Codes are not read as answers.</span>`
        : `${head('heads a column of codes')}<p>Codes typed in the file are not read as answers.</p>`;
    case 'title':
      return `${head('is part of the title and notes')}<p>Left out.</p>`;
    default:
      return `${head('is not part of any answer')}<p>Left out.</p>`;
  }
}

// A first cell worth pointing at: the first answer.
function firstAnswerCell(layout) {
  const student = layout.students[0];
  return [student.row, student.answers[0].column];
}

// What the "Bring in these codes" line says and offers.
// kind: 'first', 'new' (new in the file since an earlier visit), 'leftOut'
// (left out on an earlier visit) or 'done' (brought in on an earlier visit).
function codesLine(codeImport, bringing) {
  if (!codeImport) return '';
  const column = `the ${esc(codeImport.header)} column`;
  if (codeImport.kind === 'done') return `The ${plural(codeImport.already, 'code')} from ${column} were imported on an earlier visit.`;
  const where = codeImport.sameSheet ? 'This sheet' : `The sheet “${esc(codeImport.sheetName)}”`;
  const count = `${plural(codeImport.codes, 'code')} for ${plural(codeImport.students, 'student')}`;
  const offer = {
    first: `${where} has a ${esc(codeImport.header)} column, with ${count}:`,
    new: `Since your last visit, ${column} has ${count} that are new:`,
    leftOut: `You left out ${count} from ${column} on an earlier visit.`,
  }[codeImport.kind];
  return bringing
    ? `${count} from ${column} will be imported. <button class="btn small decide" id="bringCodes" data-focus="bringCodes" aria-pressed="true">Leave them out</button>`
    : `${offer} <button class="btn small decide" id="bringCodes" data-focus="bringCodes" aria-pressed="false">Import these codes</button>`;
}

// layout: from findCrossTab. onConfirm({ answers, names, remembering, bringCodes });
// codeImport: { sheetName, sameSheet, header, codes, students } when a
// KODER column has codes that match the students, else null.
// onColumns: read the sheet as ordinary columns instead.
// isRemembered(answers): as on the columns screen.
export function renderTableScreen(container, { fileName, layout, sheetCount, codeImport, onConfirm, onBack, onColumns, isRemembered, saved = null, onOpenSaved }) {
  let names = groupNames();
  let bringing = false;
  let [pointedRow, pointedColumn] = firstAnswerCell(layout);
  const sheetNote = sheetCount > 1 ? `, sheet <b>${esc(layout.sheetName)}</b>` : '';
  const labelLetter = columnLetter(layout.labelColumn + layout.origin.col);

  container.innerHTML = `<section class="columns tableCheck">
    ${titleWithHelpHtml('<h1>Check how we read your table</h1>')}
    <p class="lede">From <b>${esc(fileName)}</b>${sheetNote}, reshaped to one answer per row.</p>
    ${savedHereHtml(saved)}
    <p data-help="">This sheet is laid out for people to read, not one answer per row, so we reshaped it. Point at or tap a cell of your sheet to see what it becomes. Change a column name in the table below if it is wrong. If the reading itself is wrong, “This is wrong” opens “Check the columns”, where you pick the columns yourself. The sheet has no student ids, so we number them.</p>
    <div class="box sheetBox">
      <h2>Your sheet</h2>
      <div id="sheetKey"></div>
      ${sheetPreview(layout)}
      <div class="probeOut" id="meaning" aria-live="polite"></div>
    </div>
    <div class="box rowsBox">
      <h2>Read as ${plural(layout.answerCount, 'answer')}, one per row</h2>
      <div class="gridWrap"><table class="rowsTable">
        <caption class="small">The first ${PREVIEW_ANSWERS}. Change a column name if it is wrong.</caption>
        <thead><tr><th scope="col">Student</th>${nameHeader('group', names.group, `${layout.groups.join(', ')}, from the row above the text`)}${nameHeader('section', names.section, `${layout.sections.map((s) => s.label).filter(Boolean).join(', ')}, from the labels in column ${labelLetter}`)}<th scope="col">Question</th><th scope="col">Answer</th></tr></thead>
        <tbody id="rows" data-own></tbody></table></div>
      <div id="counts"></div>
      ${layout.emptyCells ? `<p class="small">${plural(layout.emptyCells, 'empty cell')} left out.</p>` : ''}
      <p class="small" id="codesLine" aria-live="polite">${codesLine(codeImport, bringing)}</p>
    </div>
    ${rememberChoiceHtml()}
    <div class="nav tableNav setupBar">
      <button class="btn back" id="back">← Another file</button>
      <button class="btn" id="wrong" aria-describedby="wrongHelp">This is wrong</button><span class="srOnly" id="wrongHelp">Opens “Check the columns”, where you pick the columns yourself.</span>
      <button class="btn go" id="go">Looks right</button>
    </div>
  </section>`;

  function renderNames() {
    $('#sheetKey', container).innerHTML = sheetKey(names);
    $('#counts', container).innerHTML = countsTable(layout, names);
    $('#rows', container).innerHTML = rowsTable(layout, names);
    point(pointedRow, pointedColumn, { focus: false });
  }

  function point(r, c, { focus }) {
    pointedRow = r;
    pointedColumn = c;
    for (const cell of $$('#sheet td', container)) {
      const here = Number(cell.dataset.r) === r && Number(cell.dataset.c) === c;
      cell.classList.toggle('pt', here);
      cell.tabIndex = here ? 0 : -1;
      if (here && focus) cell.focus();
    }
    $('#meaning', container).innerHTML = cellMeaning(describeCell(layout, r, c), names);
  }

  for (const key of ['group', 'section']) {
    $(`#label-${key}`, container).oninput = (e) => {
      names = groupNames({ ...names, [key]: e.target.value });
      renderNames();
    };
  }

  const sheetTable = $('#sheet', container);
  const cellFrom = (event) => event.target.closest?.('td[data-r]');
  sheetTable.onpointerover = (e) => { const cell = cellFrom(e); if (cell) point(Number(cell.dataset.r), Number(cell.dataset.c), { focus: false }); };
  sheetTable.onclick = (e) => { const cell = cellFrom(e); if (cell) point(Number(cell.dataset.r), Number(cell.dataset.c), { focus: true }); };
  sheetTable.onfocusin = (e) => { const cell = cellFrom(e); if (cell) point(Number(cell.dataset.r), Number(cell.dataset.c), { focus: false }); };
  const rows = previewRows(layout);
  const columns = previewColumns(layout);
  const MOVES = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  sheetTable.onkeydown = (e) => {
    const move = MOVES[e.key];
    if (!move) return;
    e.preventDefault();
    const r = rows[Math.max(0, Math.min(rows.length - 1, rows.indexOf(pointedRow) + move[0]))];
    const c = columns[Math.max(0, Math.min(columns.length - 1, columns.indexOf(pointedColumn) + move[1]))];
    point(r, c, { focus: true });
  };

  const wireCodes = () => {
    const button = $('#bringCodes', container);
    if (!button) return;
    button.onclick = () => {
      bringing = !bringing;
      $('#codesLine', container).innerHTML = codesLine(codeImport, bringing);
      wireCodes();
      $('#bringCodes', container).focus();
    };
  };
  wireCodes();
  $('#wrong', container).onclick = onColumns;
  $('#back', container).onclick = onBack;
  fillHelp($('#screenHelp', container), $('#screenHelpBtn', container), container);
  const remember = wireRememberChoice(container, isRemembered);
  remember.check(crossTabAnswers(layout, names)); // the text decides, not the group names
  wireSavedHere(container, onOpenSaved);
  $('#go', container).onclick = () => onConfirm({ answers: crossTabAnswers(layout, names), names, remembering: remember.remembering, bringCodes: bringing });
  renderNames();
}
