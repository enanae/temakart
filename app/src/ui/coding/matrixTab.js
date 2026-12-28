// Epic D0, framework method: charting into the framework matrix. Until plan
// 4 week 3 it went one code at a time (19-user walk, 5 Dec: the whole grid
// failed for 3 of 19); since then one category at a time, student by student
// (Gale et al. 2013, stage 6), see below. Enter keeps a summary and
// goes to the next cell, Shift+Enter to the one before. The boxes above
// show which students are charted (ui/partStrip.js). A student's groups no longer
// show beside their name (plan 7, part 2, reversing expert review F4): nobody of
// five who would chart needed them for a summary, and a label in view slips
// into it. They are in Compare groups and in the file.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { quoteText } from '../../core/quotes.js';
import { QUOTE_REMINDER } from '../../core/deidentify.js';
import { matrixHtml, wireMatrix, sheetPickerHtml, sheetOptionText, wireSheetPicker } from '../matrixView.js';
import { answersOf, groupNamesOf } from '../reportStep.js';
import { matrixSheetsOf, studentsWithCode, chartedIn, cellState, isCharted, ownWordsOf, codedWordsOf, sheetKey, isQuestionColumn, columnName } from '../../core/frameworkMatrix.js';
import { analysisOf, setText, placedQuotes } from '../../core/analysis.js';
import { findingSubjects } from '../../core/findings.js';
import { recodedCells } from '../../core/lookAgain.js';
import { keepInView } from '../bench.js';
import { codingCount } from '../stepProgress.js';
import { stepState } from '../passedSteps.js';
import { rulesFor } from '../../core/kindRules.js';
import { ITEM, PART_SIZE, partWith, partProgress } from '../../core/parts.js';
import { partStripHtml, partFootHtml, refreshParts, wireParts, openPartOf, setOpenPart } from '../partStrip.js';

const HELP = 'Summarise in your own words, keeping the student’s words where you can (Gale et al. 2013).';

// The framework teacher's request (version 1.3): said once, where the
// charting starts; it stops nobody.
const INDEX_FIRST = 'Gale et al. (2013) index all the answers with the framework before they chart them. Then summarise in your own words.';
function indexingAhead(ws) {
  const step = ws.routeNav.steps.find((s) => s.label === 'Indexing');
  return Boolean(step) && stepState(ws, step)?.started === false;
}

// Round 18 walk: a question column is named as the rest of the app names
// the question ("Question 1"), not by its bare value in the file.
const shownName = (ws, column) => (isQuestionColumn(column) ? ws.corpus?.questionName?.(columnName(column)) || columnName(column) : column);

// Plan 4, week 3 (teachers, two rounds; Gale et al. 2013, stage 6:
// chart each case's data for a category): charting goes one category (sheet) at
// a time, student by student. Each student's answers for the category show
// once, with a summary field for each code of the category they have. The
// 19-user walk on sketches picked an editable grid by one vote (8 to 7)
// and the teachers this form (5 to 4 on fit); the grid failed for 3 of 19
// on 5 Dec, so this form was built. A field is one cell: student and code.
const fieldKey = (personId, code) => `sum-${personId}-${code}`.replace(/[^\p{L}\p{N}-]+/gu, '_');

// Plan 5, week 2: the students of a category in boxes of ten, one box open.
const partKey = (sheet) => `chart:${sheetKey(sheet)}`;

// Story B1: the cells charted before the student's answers were recoded,
// as "personId\u0000code" keys.
const cellKey = (personId, code) => `${personId}\u0000${String(code).toLowerCase()}`;
const recodedIn = (ws) => new Set(recodedCells(ws.project).map((c) => cellKey(c.personId, c.code)));

// The step list's things: one per code with cells to look at again.
export function recodedThings(ws) {
  if (ws.matrixView === 'whole') return [];
  const byCode = new Map();
  for (const { code } of recodedCells(ws.project)) byCode.set(code, (byCode.get(code) ?? 0) + 1);
  const required = rulesFor(ws.project).goingBack === 'required';
  const sheet = sheetOf(ws, matrixSheetsOf(ws.project, ws.answers));
  return [...byCode].map(([code, n]) => ({ id: code, nameHtml: `Since “${esc(code)}” was recoded`, count: required ? `${n} to look at` : '', share: null, colour: null, left: n, current: Boolean(sheet?.codes.includes(code)) }));
}

export function pickRecoded(ws, code) {
  ws.matrixView = null;
  const sheets = matrixSheetsOf(ws.project, ws.answers);
  const sheet = sheets.find((s) => s.codes.includes(code));
  if (sheet) ws.matrixSheet = sheetKey(sheet);
  const first = recodedCells(ws.project).find((c) => c.code === code);
  if (first && sheet) setOpenPart(ws, partKey(sheet), partWith(studentIndex(studentsOf(ws, sheet, recodedIn(ws)), first.personId)));
  if (first) ws.focusNext(fieldKey(first.personId, code));
  ws.render();
}

// The students with a code of the sheet, by their number, each with their
// answers for the sheet and the codes they have there:
// [{ personId, answers, codes }]. A student charted under a code that no
// answer of theirs has now is listed too, with that code (story B1).
function studentsOf(ws, sheet, recoded) {
  const byStudent = new Map();
  for (const code of sheet.codes) {
    for (const { personId, answers } of studentsWithCode(ws.project, ws.answers, code)) {
      const row = byStudent.get(personId) ?? { personId, answers: [], codes: [], gone: [] };
      for (const a of answers) if (!row.answers.includes(a)) row.answers.push(a);
      row.codes.push(code);
      byStudent.set(personId, row);
    }
  }
  for (const key of recoded) {
    const [personId, lower] = key.split('\u0000');
    const code = sheet.codes.find((c) => c.toLowerCase() === lower);
    if (!code) continue;
    const row = byStudent.get(personId) ?? { personId, answers: [], codes: [], gone: [] };
    if (!row.codes.includes(code)) row.gone.push(code);
    byStudent.set(personId, row);
  }
  const number = (row) => Number(ws.numbers.get(row.personId));
  return [...byStudent.values()].map((r) => ({ ...r, answers: ws.answers.filter((a) => r.answers.includes(a)) }))
    .sort((a, b) => number(a) - number(b));
}

// The cells of a row: one per code the student has, in the sheet's order.
const theirAnswers = (ws, row, code) => row.answers.filter((a) => studentsWithCode(ws.project, [a], code).length);
const rowCells = (ws, row) => [...row.codes, ...row.gone].map((code) => ({ code, answers: theirAnswers(ws, row, code) }));
const studentIndex = (rows, personId) => rows.findIndex((r) => String(r.personId) === String(personId));

// A student is done when every cell of theirs is charted and none is to
// look at again, and begun when some are.
function rowState(ws, row, recoded) {
  const cells = rowCells(ws, row);
  const charted = cells.filter((c) => isCharted(ws.project, { personId: row.personId, answers: c.answers }, c.code) && !recoded.has(cellKey(row.personId, c.code))).length;
  if (charted === cells.length) return ITEM.DONE;
  return charted ? ITEM.BEGUN : ITEM.LEFT;
}

// While answers are still to be coded, more students can come into the
// category, so its last box is not the end of the charting.
function soFarHtml(ws, sheet) {
  const { done, of } = codingCount(ws);
  return !sheet.byQuestion && done < of ? '<span>with a code of this category so far</span>' : '';
}

function partViewOf(ws, sheet, all, recoded = recodedIn(ws)) {
  const states = all.map((row) => rowState(ws, row, recoded));
  return { unit: 'student', verb: 'charted', states, at: openPartOf(ws, partKey(sheet), states) };
}

// The sheet being charted: the one chosen before, else the first with a
// cell left to chart, else the first.
function sheetOf(ws, sheets) {
  const chosen = sheets.find((s) => sheetKey(s) === ws.matrixSheet);
  if (chosen) return chosen;
  return sheets.find((s) => { const c = chartedIn(ws.project, ws.answers, s.codes); return c.charted < c.of; }) ?? sheets[0];
}
const sheetName = (s) => (s.byQuestion ? 'By question' : s.category ? s.category.name : 'Codes in no category yet');

const choiceOf = (ws, sheet) => ({ key: sheetKey(sheet), name: sheetName(sheet), ...chartedIn(ws.project, ws.answers, sheet.codes) });

// The codes' definitions, under Help: the field labels name the codes.
function definitionsHtml(ws, sheet) {
  if (sheet.byQuestion) return '';
  const own = (text) => esc(ws.project.deid.shown(text, null));
  const rows = sheet.codes.map((code) => {
    const card = ws.project.codeCards.of(code);
    return `<li><b>${esc(code)}</b>${card.definition ? `: ${own(card.definition)}` : ': no definition yet'}${card.rule ? ` <span class="small">Coding rule: ${own(card.rule)}</span>` : ''}</li>`;
  }).join('');
  return `<ul data-help="Definitions in this category">${rows}</ul>`;
}

// What a cell says beside its field when it is not charted yet.
function cellNote(state) {
  if (state === 'own') return '<span class="small cellNote">The student’s own words, not summarised</span>';
  if (state === 'copied') return '<span class="small cellNote">Copied from the answer, not summarised</span>';
  return '';
}

// Plan 6, week 2 (16 of 18 simulated users, 6 of 7 experts): the box being
// written in lights the words it summarises. With every coded part marked
// alike, 10 of 18 took other boxes' words for theirs. A code on the whole
// answer lights all of it. codes: the student's codes in this category, whose
// words are marked pale; label: the box in use, or null for none.
function litHtml(ws, answer, codes, label = null) {
  const lit = label === null ? [] : codedWordsOf(ws.project, [answer], label);
  if (lit.some((p) => p.from === 0 && p.to === answer.text.length)) return `<mark class="coded on">${markedHtml(ws, answer, null, label)}</mark>`;
  return markedHtml(ws, answer, label, codes);
}

function lightWords(ws, row, label) {
  const read = $('.chartRead', row);
  const codes = $$('.chartField', row).map((field) => field.dataset.code);
  for (const line of $$('[data-answer]', read)) {
    const answer = ws.answers.find((a) => String(a.id) === line.dataset.answer);
    line.innerHTML = litHtml(ws, answer, codes, label);
  }
  const lit = $('mark.on', read);
  if (!lit) return;
  // A long answer scrolls in its own box to the lit words; the page stays.
  const [box, words] = [read.getBoundingClientRect(), lit.getBoundingClientRect()];
  if (words.top < box.top || words.bottom > box.bottom) read.scrollTop += words.top - box.top;
}

// The same words for someone who hears the box instead of seeing the light.
const spokenWords = (ws, answers, code) => `Coded words: ${codedWordsOf(ws.project, answers, code).map((part) => quoteText(ws.project.deid, part, answers.find((a) => a.id === part.answerId).text)).join(' … ')}`;

// The answers are the data being charted, as in the analysis table
// (data-own, screenLoad).
function rowHtml(ws, row, recoded) {
  const name = ws.personName(row.personId);
  const asked = (a) => { const question = ws.corpus.questionLabel(a.question); return question && `<p class="small chartAsked" data-own>${esc(question)}</p>`; };
  const texts = row.answers.map((a) => `${asked(a)}<p class="quote" data-answer="${esc(a.id)}">${litHtml(ws, a, [...row.codes, ...row.gone])}</p>`).join('');
  const cells = rowCells(ws, row).map(({ code, answers }) => {
    const key = fieldKey(row.personId, code);
    const state = cellState(ws.project, { personId: row.personId, answers }, code);
    const again = recoded.has(cellKey(row.personId, code))
      ? `<p class="small chartAgain">${answers.length ? 'Coded differently since this was charted.' : 'No answer of theirs has this code now.'} <button class="btn small decide" data-stands="${esc(row.personId)}" data-code="${esc(code)}" data-focus="stands-${esc(key)}">Summary stands</button></p>` : '';
    const own = state === 'own' ? ` placeholder="${esc(ownWordsOf(answers))}"` : '';
    return `<div class="chartCell">${again}<label class="small" for="${key}">${esc(shownName(ws, code))}<span class="srOnly">, ${esc(name)}</span></label>
      <textarea class="field chartField" id="${key}" data-person="${esc(row.personId)}" data-code="${esc(code)}" data-focus="${key}" rows="1" aria-describedby="chartHelp words-${key}"${own}>${esc(ws.project.matrix.summary(row.personId, code))}</textarea><span class="srOnly" data-own id="words-${key}">${esc(spokenWords(ws, answers, code))}</span>${cellNote(state)}</div>`;
  }).join('');
  return `<li class="chartRow" id="row-${esc(row.personId)}">
    <h4>${esc(name)}</h4>
    <div class="chartRead"><div class="chartAnswer" data-own>${texts}</div></div>
    <div class="chartCells">${cells}</div>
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
// written (Gale et al. 2013, stage 7), under the matrix it reads.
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

function renderWhole(body, ws) {
  const { answers, numbers } = answersOf(ws);
  const context = { answers, numbers, groupNames: groupNamesOf(ws) };
  const it = interpretationOf(ws);
  body.innerHTML = `<div class="matrixStep matrixWhole">${it && ws.routeNav?.step?.tool === 'interpretMatrix' ? interpretationHtml(ws) : ''}${matrixHtml(ws, context)}</div>`;
  wireMatrix(body, ws, context);
  for (const area of $$('[data-interpret]', body)) {
    area.oninput = () => { setText(it.holder, Number(area.dataset.interpret), area.value); ws.save(); };
    area.onchange = () => { ws.project.noteAnalysis(it.holder); ws.save(); };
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
  const sheet = sheetOf(ws, sheets);
  const key = sheetKey(sheet);
  ws.matrixSheet = key;
  const recoded = recodedIn(ws);
  const all = studentsOf(ws, sheet, recoded);
  const view = partViewOf(ws, sheet, all, recoded);
  const { from, to } = partProgress(view.states, view.at);
  body.innerHTML = `<div class="matrixStep">
    <div class="matrixTop">${sheetPickerHtml(sheets.map((one) => choiceOf(ws, one)), sheets.indexOf(sheet), 'Category to chart')}</div>
    ${partStripHtml(view, { beside: soFarHtml(ws, sheet) })}
    ${definitionsHtml(ws, sheet)}
    <p class="small" id="chartHelp">${indexingAhead(ws) ? INDEX_FIRST : HELP} ${QUOTE_REMINDER} <span class="keysOnly"><kbd>Enter</kbd> keeps it and goes to the next cell, <kbd>Shift+Enter</kbd> to the one before.</span></p>
    <ol class="chartRows">${all.slice(from, to).map((r) => rowHtml(ws, r, recoded)).join('')}</ol>
    ${partFootHtml(view)}
  </div>`;
  wire(body, ws, sheet, all, view);
}

// The student's row moves to the top of the list, so their name and answer
// show beside the field; a field further down than the list is tall comes
// into view after it. Only the list scrolls where it has a height of its
// own, so the boxes above it stay in sight.
function goTo(field) {
  const row = field.closest('.chartRow');
  const list = field.closest('.chartRows.boundList');
  if (list) list.scrollTop += row.getBoundingClientRect().top - list.getBoundingClientRect().top;
  else row.scrollIntoView({ block: 'start' });
  field.focus({ preventScroll: true });
  const below = list ? field.getBoundingClientRect().bottom - list.getBoundingClientRect().bottom : 0;
  if (below > 0) list.scrollTop += below + FIELD_ROOM;
  else if (!list) keepInView(field);
}

const FIELD_ROOM = 28; // px: above the list's faded edge

const firstField = (row) => (row ? fieldKey(row.personId, [...row.codes, ...row.gone][0]) : '');

function wire(body, ws, sheet, all, view) {
  const key = sheetKey(sheet);
  wireParts(body, view, (at) => {
    setOpenPart(ws, partKey(sheet), at);
    ws.focusNext(firstField(all[at * PART_SIZE]));
    ws.render();
  });
  wireSheetPicker(body, ws);
  // A long answer scrolls beside its fields; the keyboard can reach it.
  for (const read of $$('.chartRead', body)) if (read.scrollHeight > read.clientHeight) read.tabIndex = 0;
  const fields = $$('.chartField', body);
  // Kept in place: the list is not drawn again, so nothing moves.
  const keep = (field) => {
    const { person, code } = field.dataset;
    const cell = field.closest('.chartCell');
    const mark = cell?.querySelector('.chartAgain');
    if (!ws.project.chartSummary(person, code, field.value, ws.personName(person).toLowerCase(), { again: Boolean(mark) })) return;
    ws.changedInPlace(); // the step's own count above follows, too
    if (mark) mark.hidden = true; // looked at again: the mark goes, the row stays where it is
    const row = all.find((r) => String(r.personId) === person);
    const answers = row ? theirAnswers(ws, row, code) : [];
    const note = cell?.querySelector('.cellNote');
    note?.remove();
    cell?.insertAdjacentHTML('beforeend', cellNote(cellState(ws.project, { personId: person, answers }, code)));
    $('#matrixSheet option:checked', body).innerHTML = sheetOptionText(choiceOf(ws, sheet));
    refreshParts(body, partViewOf(ws, sheet, all));
  };
  fields.forEach((field, i) => {
    field.onchange = () => keep(field);
    field.onfocus = () => lightWords(ws, field.closest('.chartRow'), field.dataset.code);
    field.onblur = () => lightWords(ws, field.closest('.chartRow'), null);
    field.onkeydown = (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      keep(field);
      const next = fields[i + (event.shiftKey ? -1 : 1)];
      const nextPart = $('#partNext', body);
      if (next) goTo(next);
      else if (nextPart && !event.shiftKey) nextPart.focus(); // the end of a box is a place to pause; Enter goes on
      else ws.say(event.shiftKey ? 'This is the first cell here.' : 'That was the last student in this category. Choose the next category above.');
    };
  });
  for (const button of $$('[data-stands]', body)) button.onclick = () => {
    const person = button.dataset.stands;
    const { code } = button.dataset;
    if (!ws.project.summaryStands(person, code, ws.personName(person).toLowerCase())) return;
    ws.save();
    ws.say(`The summary for ${ws.personName(person)} stands.`);
    ws.focusNext(fieldKey(person, code));
    ws.render();
  };
}
