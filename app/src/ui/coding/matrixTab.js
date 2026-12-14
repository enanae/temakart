// Epic D0, framework method: charting into the framework matrix, one code
// at a time (19-user walk, 5 December 2026: fine for all 19; the whole
// grid failed for 3 and charting by student hid the comparison across
// students). The code's definition and coding rule stay on top; below,
// each student with the code, their answer and a summary field. Enter
// keeps the summary and goes to the next student, Shift+Enter to the one
// before. A strip of squares shows which cells are charted. Since the
// expert review (F4) each student's groups show beside their name, as Gale
// and colleagues (2013) chart with the case's attributes in view.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { matrixHtml } from '../reportMain.js';
import { answersOf, groupNamesOf } from '../reportStep.js';
import { matrixSheetsOf, studentsWithCode, chartedOf, isCharted, ownWordsOf, isQuestionColumn, columnName } from '../../core/frameworkMatrix.js';
import { analysisOf, setText, placedQuotes } from '../../core/analysis.js';
import { findingSubjects } from '../../core/findings.js';
import { recodedCells } from '../../core/lookAgain.js';
import { rulesFor } from '../../core/kindRules.js';

const HELP = 'Summarise in your own words, keeping the student’s words where you can (Gale et al. 2013).';

// Round 18 walk: a question column is named as the rest of the app names
// the question ("Question 1"), not by its bare value in the file.
const shownName = (ws, column) => (isQuestionColumn(column) ? ws.corpus?.questionName?.(columnName(column)) || columnName(column) : column);

const fieldKey = (personId) => `sum-${personId}`;

// Guidelines thread, 9 Dec: a question column holds every student, so the
// rows come ten at a time, as other long lists do (design round 24, "Show
// N more of M"). Rows to look at again always show.
const CHART_PAGE = 10;
const MANY_SQUARES = 40;
const shownOf = (ws, code) => (ws.chartShown?.code === code ? ws.chartShown.n : CHART_PAGE);
function showUpTo(ws, code, n) {
  ws.chartShown = { code, n: Math.ceil(n / CHART_PAGE) * CHART_PAGE };
}

// Story B1: the cells of a code charted before the student's answers were
// recoded under it, as a set of student ids.
const recodedOf = (ws, code) => new Set(recodedCells(ws.project).filter((c) => c.code === code).map((c) => c.personId));

// The step list's things: one per code with cells to look at again.
export function recodedThings(ws) {
  if (ws.matrixView === 'whole') return [];
  const byCode = new Map();
  for (const { code } of recodedCells(ws.project)) byCode.set(code, (byCode.get(code) ?? 0) + 1);
  const required = rulesFor(ws.project).goingBack === 'required';
  return [...byCode].map(([code, n]) => ({ id: code, nameHtml: `Since “${esc(code)}” was recoded`, count: required ? `${n} to look at` : '', share: null, colour: null, left: n, current: ws.matrixCode === code }));
}

export function pickRecoded(ws, code) {
  ws.matrixView = null;
  ws.matrixCode = code;
  const first = [...recodedOf(ws, code)][0];
  if (first !== undefined) ws.focusNext(fieldKey(first));
  ws.render();
}

// A student who has a summary for the code but no answer with it now.
function uncodedRows(ws, code, students) {
  const listed = new Set(students.map((s) => String(s.personId)));
  return [...recodedOf(ws, code)].filter((id) => !listed.has(id)).map((personId) => ({ personId, answers: [] }));
}

// The code being charted: the one chosen before, else the first with a
// cell left to chart, else the first.
function codeOf(ws, sheets) {
  const codes = sheets.flatMap((s) => s.codes);
  if (codes.includes(ws.matrixCode)) return ws.matrixCode;
  return codes.find((code) => { const c = chartedOf(ws.project, ws.answers, code); return c.charted < c.of; }) ?? codes[0];
}

function pickerHtml(ws, sheets, code) {
  const option = (c) => {
    const { charted, of } = chartedOf(ws.project, ws.answers, c);
    return `<option value="${esc(c)}"${c === code ? ' selected' : ''}>${esc(shownName(ws, c))} (${charted} of ${of} charted)</option>`;
  };
  // Design round 64 (F7): charting can start by question before any code
  // exists; the questions come after the themes (returning-user walk).
  const groupName = (s) => (s.byQuestion ? 'Questions' : s.theme ? s.theme.name : 'In no theme yet');
  const groups = sheets.map((s) => `<optgroup label="${esc(groupName(s))}">${s.codes.map(option).join('')}</optgroup>`).join('');
  const codes = sheets.flatMap((s) => s.codes);
  const at = codes.indexOf(code);
  return `<div class="matrixPick">
    <label class="small" for="matrixCode">Column to chart</label>
    <select class="field" id="matrixCode" data-focus="matrixCode">${groups}</select>
    <button class="btn small" id="matrixNextCode" data-focus="matrixNextCode"${at < codes.length - 1 ? '' : ' disabled'}>Next column</button>
  </div>`;
}

function cardHtml(ws, code) {
  if (isQuestionColumn(code)) return `<div class="matrixCard"><p><b>${esc(shownName(ws, code))}</b></p><p class="small">Chart each student’s answer to it; codes you add later become more columns.</p></div>`;
  const card = ws.project.codeCards.of(code);
  const own = (text) => esc(ws.project.deid.shown(text, null));
  const theme = ws.project.categories.categoryOf(code);
  // Round 5, S10: no heading, since the code's name is in the picker
  // just above; the definition and rule are the lines that matter here.
  const where = theme ? ` <span class="small">(in the theme ${esc(theme.name)})</span>` : '';
  return `<div class="matrixCard">
    ${card.definition ? `<p><b>Definition:</b> ${own(card.definition)}${where}</p>` : `<p class="small">No definition yet; write one in ${esc(ws.routeNav.nameOf(['codeCards'], 'the Codebook'))}.${where}</p>`}
    ${card.rule ? `<p><b>Coding rule:</b> ${own(card.rule)}</p>` : ''}
  </div>`;
}

// One square per student with the code: filled when charted. One stop
// for Tab; arrow keys move along it, Enter goes to the student.
function stripHtml(ws, code, students) {
  const squares = students.map((s, i) => {
    const done = isCharted(ws.project, s, code);
    return `<button class="cellSquare${done ? ' done' : ''}" data-square="${esc(s.personId)}" tabindex="${i ? -1 : 0}" aria-label="${esc(ws.personName(s.personId))}: ${done ? 'charted' : 'no summary yet'}"></button>`;
  }).join('');
  const { charted, of } = chartedOf(ws.project, ws.answers, code);
  // Round 5, S10: the count names the squares beside it, on one line.
  // Round 18 walk: with many students the squares take the whole width
  // under the picker, so the student being charted stays in the window.
  return `<div class="matrixStrip${students.length > MANY_SQUARES ? ' many' : ''}"><p class="small" id="matrixCount" role="status">${charted} of ${plural(of, 'student')} charted:</p>
    <div class="cellSquares" role="group" data-arrows aria-label="Students with this code, filled when charted. Arrow keys move, Enter goes to the student.">${squares}</div></div>`;
}

// A student's answer opens folded once one of their other cells is
// charted: they have been read before. The answers are the data being
// charted, as in the analysis table (data-own, screenLoad); the field's
// label says "Summary" under the student's name, which it no longer repeats
// (week 3: ten rows said "Summary for Student 046" under "Student 046").
function rowHtml(ws, code, { personId, answers }, recoded = new Set()) {
  const readBefore = answers.length && ws.project.codeNames().some((c) => c !== code && ws.project.matrix.summary(personId, c));
  const open = !readBefore || ws.matrixOpen?.has(personId);
  const name = ws.personName(personId);
  const again = recoded.has(String(personId))
    ? `<p class="small chartAgain">${answers.length ? 'Coded differently since this was charted.' : 'No answer of theirs has this code now.'} <button class="btn small decide" data-stands="${esc(personId)}" data-focus="stands-${esc(personId)}">Summary stands</button></p>` : '';
  const texts = answers.map((a) => `<p class="quote">${markedHtml(ws, a, code)}</p>`).join('');
  return `<li class="chartRow" id="row-${esc(personId)}">
    <h4>${esc(name)}${answers.length && ws.groupsLine(answers[0]) ? `<span class="small">${esc(ws.groupsLine(answers[0]))}</span>` : ''}</h4>
    <div class="chartAnswer${open ? '' : ' folded'}" data-own>${texts}</div>
    ${open ? '' : `<button class="btn small show showHide" data-unfold="${esc(personId)}" data-focus="unfold-${esc(personId)}">Show the whole answer</button>`}
    ${again}<label class="small" for="${fieldKey(personId)}">Summary<span class="srOnly"> for ${esc(name)}</span></label>
    <textarea class="field chartField" id="${fieldKey(personId)}" data-person="${esc(personId)}" data-focus="${fieldKey(personId)}" rows="2" aria-describedby="chartHelp"${ownWordsOf(answers) ? ' placeholder="Short answer: the student’s own words count as the summary. Write one to replace them."' : ''}>${esc(ws.project.matrix.summary(personId, code))}</textarea>
  </li>`;
}

function emptyHtml(ws) {
  const index = ws.routeNav.steps.findIndex((s) => s.tool === 'readCode');
  return `<div class="empty"><p>No codes to chart yet. The matrix has one column per code, so index the answers with your working framework first.</p>
    ${index >= 0 ? `<button class="btn go" id="toIndexing" data-focus="toIndexing" data-step="${index}">Go to ${esc(ws.routeNav.steps[index].label)}</button>` : ''}</div>`;
}

// Method review, design round 54 (cause 2): Gale's stage 7, Interpreting,
// reads the whole matrix, across rows (one student) and down columns (one
// code), with the students' groups beside them. Charting is done by then,
// so the groups show here, as in the report.
// Round 16 walk, cause 4: Interpreting is where the interpretation is
// written (Gale and colleagues 2013, stage 7), under the matrix it reads.
// It is the same text the report leads with; quotes are placed in it there.
function interpretationOf(ws) {
  const subject = findingSubjects(ws.project).find((s) => s.id === 'interpretation');
  return subject ? { subject, holder: ws.project.findings.holder(subject.id, subject.name) } : null;
}

function interpretationHtml(ws) {
  const it = interpretationOf(ws);
  if (!it) return '';
  const blocks = analysisOf(it.holder);
  const quotes = placedQuotes(it.holder).length;
  const paragraphs = blocks.map((b, k) => [b, k]).filter(([b]) => b.quote === undefined);
  return `<section class="interpretWrite" aria-labelledby="interpretHead"><h3 id="interpretHead">${esc(it.subject.name)}</h3>
    ${paragraphs.map(([b, k], n) => `<textarea class="field analysisText" data-interpret="${k}" data-focus="interpret-${k}" rows="${Math.max(3, Math.min(14, Math.ceil(b.text.length / 80) + 1))}" aria-label="${esc(`${it.subject.name}${paragraphs.length > 1 ? `, paragraph ${n + 1}` : ''}`)}"${n === 0 ? ` placeholder="${esc(it.subject.prompt)}"` : ''}>${esc(b.text)}</textarea>`).join('')}
    ${quotes ? `<p class="small">${plural(quotes, 'quote')} placed in it; they show in the report.</p>` : ''}</section>`;
}

// Lane D (round 73, stillness): the whole matrix scrolls inside its frame;
// a redraw of the same sheet (similar answers arriving, Undo, a memo) keeps
// the place it was scrolled to, both ways.
let matrixPlace = { key: null, top: 0, left: 0 };
function keepMatrixPlace(body, key) {
  const old = $('.matrixWhole .matrixTable', body);
  if (old && matrixPlace.key === key) matrixPlace = { key, top: old.scrollTop, left: old.scrollLeft };
  return () => {
    const table = $('.matrixWhole .matrixTable', body);
    if (!table) return;
    if (matrixPlace.key === key) { table.scrollTop = matrixPlace.top; table.scrollLeft = matrixPlace.left; } else matrixPlace = { key, top: 0, left: 0 };
    table.addEventListener('scroll', () => { matrixPlace = { key, top: table.scrollTop, left: table.scrollLeft }; }, { passive: true });
  };
}

function renderWhole(body, ws) {
  const { answers, numbers } = answersOf(ws);
  const restore = keepMatrixPlace(body, `${location.hash}|${ws.routeNav?.step?.tool ?? ''}|${ws.reportSheet ?? 0}`);
  body.innerHTML = `<div class="matrixStep matrixWhole">${interpretationOf(ws) && ws.routeNav?.step?.tool === 'interpretMatrix' ? interpretationHtml(ws) : ''}${matrixHtml(ws, { answers, numbers, groupNames: groupNamesOf(ws) })}</div>`;
  restore();
  const it = interpretationOf(ws);
  for (const area of $$('[data-interpret]', body)) {
    area.oninput = () => { setText(it.holder, Number(area.dataset.interpret), area.value); ws.save(); };
    area.onchange = () => { ws.project.noteAnalysis(it.holder); ws.save(); };
  }
  for (const button of $$('[data-sheet]', body)) {
    button.onclick = () => { ws.reportSheet = Number(button.dataset.sheet); ws.focusNext(button.dataset.focus); ws.render(); };
  }
}

export function renderMatrixTab(body, ws) {
  const sheets = matrixSheetsOf(ws.project, ws.answers);
  if (!sheets.length) {
    body.innerHTML = emptyHtml(ws);
    $('#toIndexing', body)?.addEventListener('click', (event) => ws.routeNav.open(Number(event.currentTarget.dataset.step), ws));
    return;
  }
  if (ws.matrixView === 'whole') { renderWhole(body, ws); return; }
  const code = codeOf(ws, sheets);
  ws.matrixCode = code;
  const students = studentsWithCode(ws.project, ws.answers, code);
  const recoded = recodedOf(ws, code);
  const all = [...students, ...uncodedRows(ws, code, students)];
  const n = shownOf(ws, code);
  const rows = all.filter((s, i) => i < n || recoded.has(String(s.personId)));
  const more = all.length - rows.length;
  body.innerHTML = `<div class="matrixStep">
    <div class="matrixTop">${pickerHtml(ws, sheets, code)}${stripHtml(ws, code, students)}</div>
    ${cardHtml(ws, code)}
    <p class="small" id="chartHelp">${HELP} <span class="keysOnly"><kbd>Enter</kbd> keeps it and goes to the next student, <kbd>Shift+Enter</kbd> to the one before.</span></p>
    <ol class="chartRows">${rows.map((s) => rowHtml(ws, code, s, recoded)).join('')}</ol>
    ${more > 0 ? `<button class="btn small show" id="chartMore" data-focus="chartMore">Show ${Math.min(CHART_PAGE, more)} more of ${plural(more, 'student')}</button>` : ''}
  </div>`;
  wire(body, ws, code, all);
}

// The row moves to just under the code card, so the student's name and
// answer show above the field.
function goTo(field) {
  field.closest('.chartRow').scrollIntoView({ block: 'start' });
  field.focus({ preventScroll: true });
}

// Shows the rows up to this student and puts the cursor in their field.
function openRow(ws, code, all, personId) {
  showUpTo(ws, code, all.findIndex((s) => String(s.personId) === String(personId)) + 1);
  ws.focusNext(fieldKey(personId));
  ws.render();
}

function wire(body, ws, code, all) {
  $('#chartMore', body)?.addEventListener('click', () => {
    const n = shownOf(ws, code);
    showUpTo(ws, code, n + CHART_PAGE);
    const next = all[n];
    ws.focusNext(next ? fieldKey(next.personId) : 'chartMore');
    ws.render();
  });
  $('#matrixCode', body).onchange = (event) => { ws.matrixCode = event.target.value; ws.focusNext('matrixCode'); ws.render(); };
  $('#matrixNextCode', body).onclick = () => {
    const codes = matrixSheetsOf(ws.project, ws.answers).flatMap((s) => s.codes);
    ws.matrixCode = codes[codes.indexOf(code) + 1] ?? code;
    ws.focusNext('matrixNextCode');
    ws.render();
  };
  for (const button of $$('[data-unfold]', body)) {
    button.onclick = () => {
      (ws.matrixOpen ??= new Set()).add(button.dataset.unfold);
      ws.focusNext(fieldKey(button.dataset.unfold));
      ws.render();
    };
  }
  const fields = $$('.chartField', body);
  // Kept in place: the list is not drawn again, so nothing moves.
  const keep = (field) => {
    const { person } = field.dataset;
    const mark = field.closest('.chartRow')?.querySelector('.chartAgain');
    if (!ws.project.chartSummary(person, code, field.value, ws.personName(person).toLowerCase(), { again: Boolean(mark) })) return;
    ws.save();
    if (mark) mark.hidden = true; // looked at again: the mark goes, the row stays where it is
    const square = $(`[data-square="${CSS.escape(person)}"]`, body);
    if (!square) return;
    const done = isCharted(ws.project, studentsWithCode(ws.project, ws.answers, code).find((s) => s.personId === person), code);
    square.classList.toggle('done', done);
    square.setAttribute('aria-label', `${ws.personName(person)}: ${done ? 'charted' : 'no summary yet'}`);
    const { charted, of } = chartedOf(ws.project, ws.answers, code);
    $('#matrixCount', body).textContent = `${charted} of ${plural(of, 'student')} charted:`;
  };
  fields.forEach((field, i) => {
    field.onchange = () => keep(field);
    field.onkeydown = (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      keep(field);
      const next = fields[i + (event.shiftKey ? -1 : 1)];
      const after = !event.shiftKey && all[all.findIndex((s) => String(s.personId) === field.dataset.person) + 1];
      if (next) goTo(next);
      else if (after) openRow(ws, code, all, after.personId);
      else ws.say(event.shiftKey ? 'This is the first student in this column.' : 'That was the last student in this column. Choose the next column above.');
    };
  });
  for (const button of $$('[data-stands]', body)) button.onclick = () => {
    const person = button.dataset.stands;
    if (!ws.project.summaryStands(person, code, ws.personName(person).toLowerCase())) return;
    ws.save();
    ws.say(`The summary for ${ws.personName(person)} stands.`);
    ws.focusNext(fieldKey(person));
    ws.render();
  };
  // The student's name and answer come into view under the code card; the
  // arrow keys move along the squares (data-arrows).
  for (const square of $$('[data-square]', body)) {
    square.onclick = () => {
      const field = $(`#${CSS.escape(fieldKey(square.dataset.square))}`, body);
      if (field) goTo(field);
      else openRow(ws, code, all, square.dataset.square);
    };
  }
}
