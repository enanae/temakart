// Second screen for a table made for people (a cross-tab): says in words
// and in a small drawing how the app read the sheet, lets the person rename
// the three groups, and shows the top of the sheet, where pointing at or
// moving to a cell says what that cell becomes.
import { $, $$, esc, formatNumber } from './dom.js';
import { plural } from './plural.js';
import { columnLetter } from '../file/grid.js';
import { rememberChoiceHtml, wireRememberChoice } from './rememberChoice.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { crossTabAnswers, studentCounts, describeCell, groupNames, cellName, DEFAULT_NAMES } from '../file/crossTab.js';

const PREVIEW_ANSWERS = 3;
const SHEET_DATA_ROWS = 6; // rows of answers shown under the header in the sheet preview
const PICTURE_SECTIONS = 4; // more than this, and the drawing shows the first three and a count
const CELL_CHARS = 40;

const clip = (text, n) => (text.length > n ? `${text.slice(0, n)}…` : text);
const listOf = (values) => values.map(esc).join(', ');

// ---- the drawing: how the sheet was read, as coloured boxes ----
function sheetPicture(layout) {
  const columns = layout.blocks.flatMap((b) => b.prompts.map((p) => p.column));
  const span = columns.length + 1;
  const title = layout.titleRows ? `<tr><td colspan="${span}">Title and notes (${plural(layout.titleRows, 'row')}): left out</td></tr>` : '';
  // Prompt names rarely fit a column of the drawing, so the columns are
  // numbered and the names are listed under it.
  const promptNumber = (prompt) => layout.prompts.indexOf(prompt) + 1;
  const promptRow = `<tr><td></td>${layout.blocks.flatMap((b) => b.prompts.map((p) => `<td class="g2">${promptNumber(p.prompt)}</td>`)).join('')}</tr>`;
  const groupRow = `<tr><td></td>${layout.blocks.map((b) => `<td class="g1" colspan="${b.prompts.length}">${esc(b.group)}</td>`).join('')}</tr>`;
  const header = layout.groupRow < layout.promptRow ? groupRow + promptRow : promptRow + groupRow;
  const dataRow = (r, label) => `<tr><td class="${label ? 'g1' : ''}">${esc(label)}</td>${columns.map((c) => `<td class="${String(layout.grid[r]?.[c] ?? '').trim() ? 'tx' : ''}"></td>`).join('')}</tr>`;
  const all = layout.sections;
  const drawn = all.length > PICTURE_SECTIONS ? all.slice(0, PICTURE_SECTIONS - 1) : all;
  const sections = drawn.map((s) => {
    const next = all[all.indexOf(s) + 1]?.row ?? layout.grid.length;
    return dataRow(s.row, s.label) + (next - s.row > 1 ? dataRow(s.row + 1, '') : '');
  }).join('');
  const more = all.length > drawn.length ? `<tr><td colspan="${span}">… and ${all.length - drawn.length} more</td></tr>` : '';
  const legend = layout.prompts.map((prompt, k) => `${k + 1} ${esc(prompt)}`).join(' · ');
  return `<div class="sheetPic" aria-hidden="true"><table><colgroup><col class="labels"><col span="${columns.length}"></colgroup>${title}${header}${sections}${more}</table>
    <p class="small picLegend">${legend}</p></div>`;
}

function nameField(key, help, value) {
  return `<label class="pick"><span><b>${DEFAULT_NAMES[key]}</b><span class="small">${help}</span></span>
    <input class="field" id="label-${key}" value="${esc(value)}" autocomplete="off"></label>`;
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

function answerList(layout, names) {
  return crossTabAnswers(layout, names).slice(0, PREVIEW_ANSWERS).map((a) => `<p>${esc(clip(a.text, 220))}
    <small>Student ${esc(a.personId)} · ${esc(a.background[names.group])} · ${esc(a.background[names.section])} · ${esc(a.question)}</small></p>`).join('');
}

// ---- the sheet preview: point at a cell to see what it becomes ----
function previewColumns(layout) {
  const blockColumns = layout.blocks.flatMap((b) => [...b.prompts.map((p) => p.column), b.codesColumn]).filter((c) => c !== null);
  return [layout.labelColumn, ...blockColumns.sort((a, b) => a - b)];
}

function previewRows(layout) {
  const last = Math.min(layout.grid.length, layout.firstData + SHEET_DATA_ROWS);
  return Array.from({ length: last - layout.headerTop }, (_, k) => layout.headerTop + k);
}

function sheetPreview(layout) {
  const columns = previewColumns(layout);
  const header = new Set([layout.promptRow, layout.groupRow]);
  const rows = previewRows(layout).map((r) => `<tr><th class="rn" scope="row">${r + layout.origin.row + 1}</th>${columns.map((c) => {
    const text = String(layout.grid[r]?.[c] ?? '').trim();
    const isHeader = header.has(r) || (c === layout.labelColumn && text);
    return `<td class="${isHeader && text ? 'hdc' : ''}" data-r="${r}" data-c="${c}" tabindex="-1" aria-label="Cell ${cellName(layout, r, c)}">${esc(clip(text, CELL_CHARS))}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="gridWrap"><table class="xl" id="sheet"><caption class="srOnly">Top of the sheet. Use the arrow keys to move between cells.</caption>${rows}</table></div>`;
}

function chip(text) { return `<span class="code">${esc(text)}</span>`; }

function cellMeaning(info, names) {
  const head = (verb) => `<span class="small">Cell ${esc(info.name)} ${verb}</span>`;
  switch (info.kind) {
    case 'answer': {
      const others = info.others.map((o) => `Same student, cell ${esc(o.name)}: their ${esc(o.prompt)}.`).join(' ');
      return `${head('becomes')}<p class="quote">${esc(info.text)}</p>
        <div class="codes">${chip(`Student ${info.student.id}`)}${chip(`${names.group}: ${info.student.group}`)}${chip(`${names.section}: ${info.student.section.label}`)}${chip(`${names.prompt}: ${info.prompt}`)}</div>
        ${others ? `<span class="small">${others}</span>` : ''}`;
    }
    case 'empty':
      return `${head('is empty')}<p>Left out. Student ${esc(info.student.id)} has no answer to ${esc(info.prompt)}.</p>`;
    case 'prompt':
      return `${head('names a prompt')}<p>Every answer under it gets ${esc(names.prompt)}: ${esc(info.text)}.</p>`;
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
export function renderTableScreen(container, { fileName, layout, sheetCount, codeImport, onConfirm, onBack, onColumns, isRemembered }) {
  let names = groupNames();
  let bringing = false;
  let [pointedRow, pointedColumn] = firstAnswerCell(layout);
  const sheetNote = sheetCount > 1 ? `, sheet <b>${esc(layout.sheetName)}</b>` : '';
  const labelLetter = columnLetter(layout.labelColumn + layout.origin.col);

  container.innerHTML = `<section class="columns tableCheck">
    ${titleWithHelpHtml('<h1>Check how we read your table</h1>')}
    <p class="lede">From <b>${esc(fileName)}</b>${sheetNote}, reshaped to one answer per row.</p>
    <p data-help="">This sheet is laid out for people to read, not one answer per row, so we reshaped it to one answer per row. Change any name that is wrong. If the reading itself is wrong, “This is wrong” opens “Check the columns”, where you pick the columns yourself. “Point at a cell” shows what we make of any cell.</p>
    <div class="columnsGrid">
      <div class="box">
        <h2>What we found</h2>
        ${sheetPicture(layout)}
        ${nameField('group', `From the row above the text: ${listOf(layout.groups)}`, names.group)}
        ${nameField('section', `From the labels in column ${labelLetter}: ${listOf(layout.sections.map((s) => s.label).filter(Boolean))}`, names.section)}
        ${nameField('prompt', `From the header row: ${listOf(layout.prompts)}`, names.prompt)}
        <p class="small" id="oneStudent"></p>
      </div>
      <div class="box">
        <h2>${plural(layout.students.length, 'student')}, ${plural(layout.answerCount, 'answer')} with text</h2>
        <div id="counts"></div>
        <div class="list" id="preview" tabindex="0" role="region" aria-label="Preview of the answers"></div>
        ${layout.emptyCells ? `<p class="small">${plural(layout.emptyCells, 'empty cell')} left out.</p>` : ''}
        <p class="small" id="codesLine" aria-live="polite">${codesLine(codeImport, bringing)}</p>
      </div>
    </div>
    <details class="probeFold"><summary>Point at a cell to check what we make of it</summary>
    <div class="probe">
      ${sheetPreview(layout)}
      <div class="box probeOut">
        <div id="meaning" aria-live="polite"></div>
      </div>
    </div></details>
    ${rememberChoiceHtml()}
    <div class="nav tableNav setupBar">
      <button class="btn back" id="back">← Another file</button>
      <button class="btn" id="wrong" aria-describedby="wrongHelp">This is wrong</button><span class="srOnly" id="wrongHelp">Opens “Check the columns”, where you pick the columns yourself.</span>
      <button class="btn decide" id="go">Looks right</button>
    </div>
  </section>`;

  function renderNames() {
    $('#oneStudent', container).textContent = `One student is one row inside one ${names.group.toLowerCase()}: their answers to ${layout.prompts.join(' and ')} sit side by side. The sheet has no student ids, so we number them.`;
    $('#counts', container).innerHTML = countsTable(layout, names);
    $('#preview', container).innerHTML = answerList(layout, names);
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

  for (const key of ['group', 'section', 'prompt']) {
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
  $('#go', container).onclick = () => onConfirm({ answers: crossTabAnswers(layout, names), names, remembering: remember.remembering, bringCodes: bringing });
  renderNames();
}
