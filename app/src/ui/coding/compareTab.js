// Compare groups: faculty and year appear here for the first time. Rows are
// the person's categories, columns the groups; each cell counts students
// out of the students read in that group, so "not read yet" is never shown
// as "nobody". Empty cells are dashed and groups with few read are marked.
// Each cell has a strip with one mark per student (design round 14: it
// replaced the shading by share, which made 3 of 7 look weightier than 20
// of 52, and the dot rows under the table). Choosing a cell shows the
// answers beside the grid, next to what the person expected to find.
import { columnsOf } from '../besideAnswers.js';
import { rulesOf } from '../../core/kindRules.js';
import { hlName } from '../highlight.js';
import { $, $$, esc } from '../dom.js';
import { sourceLine } from '../quoteSource.js';
import { plural } from '../plural.js';
import { groupStudents, countByGroup, SMALL_GROUP, smallGroupsWarning, overlapping } from '../../core/groups.js';
import { markedHtml } from './parts.js';
import { stripHtml, studentWidth, stripKeyHtml, groupReadHtml, UNREAD_CELL } from '../groupStrip.js';
import { wordsView, wireWords, countsView, wireCounts } from './corpusViews.js';
import { corpusToolOn, toolOn } from '../../core/route.js';
import { groupWords } from '../../core/methods.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { variablesView, wireVariables, againstButton, againstOf, variableThings, pickVariable } from './variablesView.js';
import { clustersView, clustersViewLabel, keptRun } from './clustersView.js';
import { usesVariables } from '../../core/variables.js';

// Each corpus view shows while its tool is on (epic C5).
import { topRows, topRowsButton } from '../topRows.js';
const VIEWS = [['categories', 'Categories by group', null], ['codes', 'Codes by group', null], ['words', 'Keywords (keyness)', 'keywords'], ['counts', 'Word frequencies', 'wordCounts']];

// With more groups than this, the table takes the full width and the
// answers move under it.
const WIDE_FROM = 5;

const day = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });


// extra: more buttons in the same row (design round 50: another code as
// the columns, in quantitative content analysis); while one of them is
// on, no group button is.
function switcher(ws, extra = '', groupsOn = true) {
  const options = ws.hidden.map((name) => [name, [name]]);
  if (ws.hidden.length > 1) options.push(['Both', ws.hidden]);
  return `<div class="seg" role="group" data-arrows aria-label="Compare by">${options.map(([label, by]) => {
    const on = groupsOn && by.join('\n') === ws.compareBy.join('\n');
    return `<button class="${on ? 'on' : ''}" data-by="${esc(by.join('\n'))}" data-focus="by-${esc(label)}" aria-pressed="${on}">${esc(label)}</button>`;
  }).join('')}${extra}</div>`;
}

// When every group is small, one line under the table says so, instead of
// a red mark on every column (user test round 3).
const readIn = (g, seen) => g.students.filter((id) => seen.has(id)).length;
const allFew = (groups, seen) => groups.every((g) => readIn(g, seen) < SMALL_GROUP);

// What to know before a count is read, above the table (version 1.3: below
// it, a table of ten categories pushed the caution out of the window).
const cautions = (groups, seen) => [
  smallGroupsWarning(groups, seen),
  // A tick-box set is compared box by box (multiple response set).
  overlapping(groups) ? 'A student who ticked more than one box is counted in each of those groups.' : '',
].filter(Boolean);

// The rows of the table: the categories, or each code as a row of its own
// (quantitative content analysis counts codes per group).
const CODE_ROW = 'code:';
function rowsOf(ws) {
  if (viewOf(ws) !== 'codes') return ws.project.categories.ordered();
  return ws.project.codes.names().map((code) => ({ id: `${CODE_ROW}${code}`, name: code, colour: '--lblue', codes: [code] }));
}
// A category under another shows a dash per level, so the tree reads.
const rowIndent = (ws, row) => (row.parent ? '– '.repeat(ws.project.categories.depthOf(row)) : '');
const rowById = (ws, id) => rowsOf(ws).find((row) => row.id === id) ?? null;
const rowWord = (ws) => (viewOf(ws) === 'codes' ? 'code' : 'category');

// Codes by group is the first view where the method counts codes.
// Design round 48: quantitative content analysis has one view, Variables
// by group, in place of Categories by group and Codes by group.
const viewOf = (ws) => {
  if (ws.compareView === 'clusters' && keptRun(ws.project)) return 'clusters';
  if (usesVariables(ws.project.method)) return ['words', 'counts'].includes(ws.compareView) ? ws.compareView : 'variables';
  const noCategories = ws.project.method && !toolOn(ws.project, 'categories') && !ws.project.categories.categories.length;
  if (noCategories && (ws.compareView ?? 'categories') === 'categories') return 'codes';
  return ws.compareView ?? (ws.project.method?.called === 'codes' ? 'codes' : 'categories');
};

function grid(ws, groups, seen) {
  const markEach = !allFew(groups, seen);
  const head = `<tr><th scope="col" class="rowName"><span class="srOnly">${ws.project.words(rowWord(ws) === 'code' ? 'Code' : 'Category')}</span></th>${groups.map((g) => {
    const read = readIn(g, seen);
    // Guidelines round (8 Dec, rule 0 and Cleveland and McGill): how much
    // of the group is read is a position on a ruler, not a red number.
    const few = markEach && read < SMALL_GROUP;
    return `<th scope="col"><span data-own>${g.values.map(esc).join('<br>')}</span>${groupReadHtml(read, g.students.length, few)}</th>`;
  }).join('')}</tr>`;
  const unit = studentWidth(Math.max(...groups.map((g) => g.students.length)));
  const listed = shownRows(ws, seen);
  const rows = listed.rows.map((category) => {
    const counts = countByGroup(groups, ws.categoryStudents(category), seen);
    const chosenRow = ws.compareChoice?.category === category.id;
    const cells = counts.map(({ group, count, read, size }) => {
      const chosen = chosenRow && ws.compareChoice.group === group.key;
      const kind = !read ? 'unread' : count ? '' : 'z';
      const text = read ? `${count} of ${read}` : UNREAD_CELL;
      return `<td class="${kind}${chosen ? ' sel' : ''}" data-own><button class="cellBtn" data-arrow-cell data-cat="${category.id}" data-group="${esc(group.key)}" data-focus="cell-${category.id}-${esc(group.key)}" aria-pressed="${chosen}">${text}${stripHtml({ count, read, size }, unit, category.colour)}</button></td>`;
    }).join('');
    // The cells count the person's own coding, read by position like the
    // strips; the names are theirs and their file's (data-own, screenLoad).
    return `<tr class="${chosenRow ? 'chosenRow' : ''}"><th scope="row" class="rowName" data-own>
      ${rowIndent(ws, category)}${viewOf(ws) === 'codes' ? esc(category.name) : hlName(category)}</th>${cells}</tr>`;
  }).join('');
  const more = listed.cut || ws.compareAllCodes ? topRowsButton('cmpAllCodes', listed.total, Boolean(ws.compareAllCodes)) : '';
  return `<div class="gridWrap"><table class="cmp" data-arrows data-columns="${groups.length}"><caption class="srOnly">Students with each ${rowWord(ws)}, out of the students with an answer opened for coding in each group</caption>${head}${rows}</table></div>${more}`;
}

// Codes by group: the 10 codes the most read students have, then Show all
// (topRows.js). Categories keep their tree, which is short.
function shownRows(ws, seen) {
  const rows = rowsOf(ws);
  if (viewOf(ws) !== 'codes') return { rows, cut: false, total: rows.length };
  const size = (row) => [...ws.categoryStudents(row)].filter((id) => seen.has(id)).length;
  const kept = (row) => ws.compareChoice?.category === row.id;
  const top = topRows(rows, size, Boolean(ws.compareAllCodes), kept);
  return { rows: top.rows, cut: top.cut, total: rows.length };
}

// Only says what the table actually shows.
function sizesNote(ws, groups, seen) {
  const sizes = groups.map((g) => g.students.length);
  const reads = groups.map((g) => g.students.filter((id) => seen.has(id)).length);
  const parts = [];
  if (sizes.length > 1) parts.push(`${plural(groups.length, 'group')}, from ${Math.min(...sizes)} to ${Math.max(...sizes)} students.`);
  parts.push(ws.project.words('Each count is out of the students in that group with at least one answer opened for coding. Answers only read before coding do not count, as reading them says nothing about whether a code is missing.'));
  if (reads.some((n) => n === 0)) parts.push('“Not opened for coding yet” means you have opened no answer in that group while coding.');
  parts.push(`Pale cells: nobody with an answer opened for coding in that group ${ws.project.words(rowWord(ws) === 'code' ? 'has that code' : 'is in that category')}.`);
  // Design round 23: the key stays; the rest is under Help.
  return `${stripKeyHtml()}<p data-help="Compare groups">${parts.join(' ')} A short strip is a small group.</p>`;
}

function answerLine(ws, i) {
  const answer = ws.answer(i);
  const groups = ws.hidden.map((name) => answer.background[name]).filter(Boolean);
  return `<p>${markedHtml(ws, answer)}<small>${sourceLine([ws.personInFile(answer.personId), ...groups.map(esc)].join(' · '), ws.corpus.questionLabel(answer.question))}</small></p>`;
}

function answersBox(ws, groups) {
  const choice = ws.compareChoice;
  const category = rowById(ws, choice?.category);
  const group = groups.find((g) => g.key === choice?.group);
  if (!category || !group) return '<div class="box"><p class="small">Choose a cell to read the answers behind it.</p></div>';
  const codes = new Set((viewOf(ws) === 'codes' ? category.codes : ws.project.categories.allCodes(category)).map((c) => c.toLocaleLowerCase()));
  const students = new Set(group.students);
  const indexes = ws.answers.map((a, i) => i).filter((i) => students.has(ws.answer(i).personId)
    && ws.project.codes.codesOf(ws.answer(i).id).some((c) => codes.has(c.toLocaleLowerCase())));
  const count = new Set(indexes.map((i) => ws.answer(i).personId)).size;
  return `<div class="box"><b>${esc(group.label)} · ${esc(category.name)} · ${plural(count, 'student')}</b>
    ${indexes.length ? `<div class="list">${indexes.map((i) => answerLine(ws, i)).join('')}</div>` : '<p class="small">No answer opened for coding in this group.</p>'}</div>`;
}

function expectationBox(ws) {
  const { expectation } = ws.project;
  if (!expectation) return '';
  return `<div class="box"><b>Your preconceptions (${day(expectation.at)})</b><p class="small expectText">${esc(expectation.text)}</p></div>`;
}

function viewSwitch(ws) {
  const view = viewOf(ws);
  // The Map view (one map per group, G3) was dropped after round 5 (G5).
  // Method review (8 Dec, S12, F17, H10): the tab says the method's own
  // word for a group of codes, and a route without categories has none.
  const own = VIEWS.map(([id, label, tool]) => [id, ws.project.words(label), tool])
    .filter(([id]) => id !== 'categories' || !ws.project.method || toolOn(ws.project, 'categories') || ws.project.categories.categories.length);
  const views = (usesVariables(ws.project.method) ? [['variables', 'Variables by group', null], ...VIEWS.slice(2)] : own).filter(([, , tool]) => !tool || corpusToolOn(ws.project, tool));
  // Method variants, item 4: a kept clustering or topic run, counted by group.
  const run = keptRun(ws.project);
  if (run) views.push(['clusters', clustersViewLabel(run), 'patterns']);
  // A view the computer makes is named in Help (data-computer).
  return `<div class="seg cmpView" role="group" data-arrows aria-label="Show">${views.map(([id, label, tool]) => `<button class="${view === id ? 'on' : ''}" data-view="${id}" data-focus="view-${id}" aria-pressed="${view === id}"${tool ? ` data-computer="${tool}"` : ''}>${label}</button>`).join('')}</div>`;
}

function wireViews(body, ws) {
  for (const button of $$('[data-view]', body)) button.onclick = () => { ws.compareView = button.dataset.view; ws.focusNext(button.dataset.focus); ws.render(); };
}

// The groups keep their real values on this screen only, so a screenshot is
// not what the report shows. Said for the columns compared now.
function readersNote(ws) {
  const { columns } = ws.project.deid;
  const covered = columnsOf(ws).map(({ name }) => name).filter((name) => ws.compareBy.includes(name) && (columns.isReplaced(name) || !columns.isChecked(name)));
  return covered.length ? `<p class="small groupsNote"><span data-own>${esc(covered.join(', '))}:</span> placeholders in the report</p><p data-help="Placeholders in the report">Here you see the real values, so that you can compare the groups. The report and the files you save show placeholders, or your own labels from De-identify.</p>` : '';
}

export function renderCompareTab(body, ws) {
  if (ws.compareView === 'map') ws.compareView = 'categories'; // the Map view was dropped (round 5, G5)
  // The framework matrix shows them already, so there only the second half is true.
  const matrix = ws.routeNav.steps.some((s) => s.tool === 'frameworkMatrix');
  // Abductive analysis codes with the groups in view (rulesOf groupsIn).
  const inView = rulesOf(ws.project.method).groupsIn.includes('code');
  const intro = inView ? '' : `<p class="small groupsNote">${matrix ? 'Groups stay hidden' : '<b>Groups are shown here,</b> not'} in ${ws.routeNav.nameOf(['readCode'], 'the coding step')}.</p>`;
  const readers = readersNote(ws);
  if (!ws.hidden.length) {
    body.innerHTML = `${intro}<div class="empty"><p>This file has no group columns to compare. Choose them when you check the columns.</p></div>`;
    return;
  }
  if (ws.compareView === 'counts' && corpusToolOn(ws.project, 'wordCounts')) {
    const groups = groupStudents(ws.students(), ws.compareBy);
    if (ws.project.useCorpusTool('counts')) ws.save();
    body.innerHTML = `${intro}${readers}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${countsView(ws, groups)}`;
    wireViews(body, ws);
    wireCounts(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (ws.compareView === 'words' && corpusToolOn(ws.project, 'keywords')) {
    const groups = groupStudents(ws.students(), ws.compareBy);
    if (ws.project.useCorpusTool('keyness')) ws.save();
    body.innerHTML = `${intro}${readers}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${wordsView(ws, groups)}`;
    wireViews(body, ws);
    wireWords(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (viewOf(ws) === 'clusters') {
    const groups = groupStudents(ws.students(), ws.compareBy);
    body.innerHTML = `${intro}${readers}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${clustersView(ws, groups)}`;
    wireViews(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (viewOf(ws) === 'variables') {
    const groups = groupStudents(ws.students(), ws.compareBy);
    body.innerHTML = `${intro}${readers}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws, againstButton(ws), !againstOf(ws))}</div>${variablesView(ws, groups)}`;
    wireViews(body, ws);
    wireVariables(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => { ws.compareAgainst = null; ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus); };
    return;
  }
  if (viewOf(ws) === 'codes' && !ws.project.codes.names().length) {
    body.innerHTML = `${intro}${readers}<div class="cmpTop">${viewSwitch(ws)}</div>${readyLineHtml(ws, ws.project.words('Codes are counted by group here. You have no codes yet.'), { tab: 'code' })}${expectationBox(ws)}`;
    wireViews(body, ws);
    wireReadyLine(body, ws);
    return;
  }
  if (viewOf(ws) === 'categories' && !ws.project.categories.categories.length) {
    const codes = ws.project.codes.names().length;
    body.innerHTML = `${intro}${readers}<div class="cmpTop">${viewSwitch(ws)}</div>${readyLineHtml(ws, `${ws.project.words('Categories')} are compared by group here. You have ${plural(codes, ...ws.project.codeNoun)} ${ws.project.words(' and no categories yet. Keywords need no categories.')}`)}${expectationBox(ws)}`;
    wireViews(body, ws);
    wireReadyLine(body, ws);
    return;
  }
  const groups = groupStudents(ws.students(), ws.compareBy);
  const seen = ws.studentsRead();
  body.innerHTML = `${intro}${readers}
    <div class="cmpTop">${viewSwitch(ws)}</div>
    <div class="cmpTop">
      <div><h2>Your ${rowWord(ws) === 'code' ? ws.project.codeNoun[1] : groupWords(ws.project.method).many} by group</h2><span class="small">Students out of those with an answer opened for coding (under each group’s name)${cautions(groups, seen).map((line) => `<br>${line}`).join('')}</span></div>
      ${switcher(ws)}
    </div>
    <div class="cmpBody${groups.length > WIDE_FROM ? ' wide' : ''}">
      <div class="cmpGrid">${grid(ws, groups, seen)}${sizesNote(ws, groups, seen)}</div>
      <div class="side">${expectationBox(ws)}${answersBox(ws, groups)}</div>
    </div>`;
  wire(body, ws);
}

function wire(body, ws) {
  wireViews(body, ws);
  for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
  const allCodes = $('#cmpAllCodes', body);
  if (allCodes) allCodes.onclick = () => { ws.compareAllCodes = !ws.compareAllCodes; ws.focusNext('cmpAllCodes'); ws.render(); };
  for (const button of $$('[data-cat]', body)) button.onclick = () => ws.chooseCompare({ category: button.dataset.cat, group: button.dataset.group }, button.dataset.focus);
}

// Design round 9 Dec (Counts per code per group): the variables are the
// step's things in the step list, only where the step counts variables.
export const compareThings = (ws) => (viewOf(ws) === 'variables' && ws.hidden?.length ? variableThings(ws) : []);
export { pickVariable };
