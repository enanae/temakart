// Compare groups: faculty and year appear here for the first time. Rows are
// the person's categories, columns the groups; each cell counts students
// out of the students read in that group, so "not read yet" is never shown
// as "nobody". Empty cells are dashed and groups with few read are marked. Choosing a category shows one dot per student for each group
// (from mockup B); choosing a cell or a dot shows the answers beside the
// grid, next to what the person expected to find.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { groupStudents, countByGroup, SMALL_GROUP } from '../../core/groups.js';
import { shownHtml } from '../shownText.js';
import { wordsView, wireWords, countsView, wireCounts } from './corpusViews.js';
import { corpusToolOn } from '../../core/route.js';

// Each corpus view shows while its tool is on (epic C5).
const VIEWS = [['categories', 'Categories by group', null], ['codes', 'Codes by group', null], ['words', 'Keywords (keyness)', 'keywords'], ['counts', 'Word frequencies', 'wordCounts']];

// With more groups than this, the table takes the full width and the
// answers move under it.
const WIDE_FROM = 5;

const day = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });

// Light tint of the category's colour, stronger for a larger share.
const tint = (category, share) => `background:color-mix(in srgb, var(${category.colour}) ${Math.round(15 + share * 70)}%, white)`;

function switcher(ws) {
  const options = ws.hidden.map((name) => [name, [name]]);
  if (ws.hidden.length > 1) options.push(['Both', ws.hidden]);
  return `<div class="seg" role="group" aria-label="Compare by">${options.map(([label, by]) => {
    const on = by.join('\n') === ws.compareBy.join('\n');
    return `<button class="${on ? 'on' : ''}" data-by="${esc(by.join('\n'))}" data-focus="by-${esc(label)}" aria-pressed="${on}">${esc(label)}</button>`;
  }).join('')}</div>`;
}

// When every group is small, one line under the table says so, instead of
// a red mark on every column (user test round 3).
const readIn = (g, seen) => g.students.filter((id) => seen.has(id)).length;
const allFew = (groups, seen) => groups.every((g) => readIn(g, seen) < SMALL_GROUP);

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
const viewOf = (ws) => ws.compareView ?? (ws.project.method?.called === 'codes' ? 'codes' : 'categories');

function grid(ws, groups, seen) {
  const markEach = !allFew(groups, seen);
  const head = `<tr><th scope="col" class="rowName"><span class="srOnly">${rowWord(ws) === 'code' ? 'Code' : 'Category'}</span></th>${groups.map((g) => {
    const read = readIn(g, seen);
    const few = markEach && read < SMALL_GROUP;
    return `<th scope="col">${g.values.map(esc).join('<br>')}<small>${plural(g.students.length, 'student')}</small><small class="${few ? 'few' : ''}">${read} read</small></th>`;
  }).join('')}</tr>`;
  const rows = rowsOf(ws).map((category) => {
    const counts = countByGroup(groups, ws.categoryStudents(category), seen);
    const chosenRow = ws.compareChoice?.category === category.id;
    const cells = counts.map(({ group, count, read }) => {
      const chosen = chosenRow && ws.compareChoice.group === group.key;
      const kind = !read ? 'unread' : count ? '' : 'z';
      const style = count && read ? tint(category, count / read) : '';
      const text = read ? `${count} of ${read}` : 'not read yet';
      return `<td class="${kind}${chosen ? ' sel' : ''}" style="${style}"><button class="cellBtn" data-cat="${category.id}" data-group="${esc(group.key)}" data-focus="cell-${category.id}-${esc(group.key)}" aria-pressed="${chosen}">${text}</button></td>`;
    }).join('');
    return `<tr class="${chosenRow ? 'chosenRow' : ''}"><th scope="row" class="rowName"><button class="rowBtn" data-row="${category.id}" data-focus="row-${category.id}" aria-pressed="${chosenRow}">
      <span class="swatch" style="background:var(${category.colour})"></span> ${rowIndent(ws, category)}${esc(category.name)}</button></th>${cells}</tr>`;
  }).join('');
  return `<div class="gridWrap"><table class="cmp"><caption class="srOnly">Students with each ${rowWord(ws)}, out of the students read in each group</caption>${head}${rows}</table></div>`;
}

// Only says what the table actually shows.
function sizesNote(ws, groups, seen) {
  const sizes = groups.map((g) => g.students.length);
  const reads = groups.map((g) => g.students.filter((id) => seen.has(id)).length);
  const parts = [];
  if (sizes.length > 1) parts.push(`${plural(groups.length, 'group')}, from ${Math.min(...sizes)} to ${Math.max(...sizes)} students.`);
  parts.push('Each count is out of the students you have read in that group.');
  if (allFew(groups, seen)) parts.push(`<span class="few">Every group has under ${SMALL_GROUP} students read, so each count says little on its own.</span>`);
  else if (reads.some((n) => n > 0 && n < SMALL_GROUP)) parts.push(`<span class="few">Groups with under ${SMALL_GROUP} students read are marked; a count there says little on its own.</span>`);
  if (reads.some((n) => n === 0)) parts.push('“Not read yet” means you have read nobody in that group.');
  parts.push(`Empty cells are dashed: nobody you have read in that group ${rowWord(ws) === 'code' ? 'has that code' : 'is in that category'}.`);
  return `<p class="small">${parts.join(' ')}</p>`;
}

// One dot per student in each group: filled when the student is in the
// category, faint when nobody has read the student yet.
function dotRows(ws, groups, seen) {
  const category = rowById(ws, ws.compareChoice?.category);
  const word = rowWord(ws);
  if (!category) return `<p class="small">Choose a ${word} name in the table to see each student as a dot.</p>`;
  const inCategory = ws.categoryStudents(category);
  const chosen = ws.compareChoice?.student;
  const rows = groups.map((group) => {
    const read = group.students.filter((id) => seen.has(id)).length;
    return `<div class="drow"><div class="lab">${esc(group.label)}<small>${group.students.filter((id) => inCategory.has(id)).length} of ${read} read</small></div>
    <div class="dts">${group.students.map((id) => {
      const on = inCategory.has(id);
      const unread = !on && !seen.has(id);
      const state = on ? (word === 'code' ? ', has the code' : ', in the category') : unread ? ', not read yet' : '';
      return `<button class="dot${on ? ' f' : ''}${unread ? ' u' : ''}${chosen === id ? ' sel' : ''}" data-student="${esc(id)}" data-focus="dot-${esc(id)}" aria-pressed="${chosen === id}" aria-label="${esc(ws.personName(id))}${state}" ${on ? `style="--dot:var(${category.colour})"` : ''}></button>`;
    }).join('')}</div></div>`;
  }).join('');
  return `<h2 class="dotHead"><span class="swatch" style="background:var(${category.colour})"></span> ${esc(category.name)}: each dot is a student</h2>
    <p class="small dotKey">Filled: ${word === 'code' ? 'has the code. Open: read, does not have it.' : 'in the category. Open: read, not in it.'} Small and dotted: not read yet.</p>
    <div class="dotrows">${rows}</div>`;
}

function answerLine(ws, i) {
  const answer = ws.answer(i);
  const groups = ws.hidden.map((name) => answer.background[name]).filter(Boolean);
  return `<p>${shownHtml(ws.project, answer)}<small>${esc(ws.personInFile(answer.personId))} · ${groups.map(esc).join(' · ')}${answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : ''}</small></p>`;
}

function answersBox(ws, groups) {
  const choice = ws.compareChoice;
  if (choice?.student) {
    const indexes = ws.answers.map((a, i) => i).filter((i) => ws.answer(i).personId === choice.student);
    return `<div class="box"><b>${esc(ws.personInFile(choice.student))}</b><div class="list">${indexes.map((i) => answerLine(ws, i)).join('')}</div></div>`;
  }
  const category = rowById(ws, choice?.category);
  const group = groups.find((g) => g.key === choice?.group);
  if (!category || !group) return '<div class="box"><p class="small">Choose a cell to read the answers behind it.</p></div>';
  const codes = new Set((viewOf(ws) === 'codes' ? category.codes : ws.project.categories.allCodes(category)).map((c) => c.toLocaleLowerCase()));
  const students = new Set(group.students);
  const indexes = ws.answers.map((a, i) => i).filter((i) => students.has(ws.answer(i).personId)
    && ws.project.codes.codesOf(ws.answer(i).id).some((c) => codes.has(c.toLocaleLowerCase())));
  const count = new Set(indexes.map((i) => ws.answer(i).personId)).size;
  return `<div class="box"><b>${esc(group.label)} · ${esc(category.name)} · ${plural(count, 'student')}</b>
    ${indexes.length ? `<div class="list">${indexes.map((i) => answerLine(ws, i)).join('')}</div>` : '<p class="small">Nobody you have read in this group.</p>'}</div>`;
}

function expectationBox(ws) {
  const { expectation } = ws.project;
  if (!expectation) return '';
  return `<div class="box"><b>Your preconceptions (${day(expectation.at)})</b><p class="small expectText">${esc(expectation.text)}</p></div>`;
}

function viewSwitch(ws) {
  const view = viewOf(ws);
  // The Map view (one map per group, G3) was dropped after round 5 (G5).
  const views = VIEWS.filter(([, , tool]) => !tool || corpusToolOn(ws.project, tool));
  return `<div class="seg cmpView" role="group" aria-label="Show">${views.map(([id, label]) => `<button class="${view === id ? 'on' : ''}" data-view="${id}" data-focus="view-${id}" aria-pressed="${view === id}">${label}</button>`).join('')}</div>`;
}

function wireViews(body, ws) {
  for (const button of $$('[data-view]', body)) button.onclick = () => { ws.compareView = button.dataset.view; ws.focusNext(button.dataset.focus); ws.render(); };
}

export function renderCompareTab(body, ws) {
  if (ws.compareView === 'map') ws.compareView = 'categories'; // the Map view was dropped (round 5, G5)
  const intro = `<p class="small groupsNote"><b>Groups are shown from here on.</b> They stay hidden in ${ws.routeNav.nameOf(['readCode'], 'the coding step')}.</p>`;
  if (!ws.hidden.length) {
    body.innerHTML = `${intro}<div class="empty"><p>This file has no group columns to compare. Choose them when you check the columns.</p></div>`;
    return;
  }
  if (ws.compareView === 'counts' && corpusToolOn(ws.project, 'wordCounts')) {
    const groups = groupStudents(ws.students(), ws.compareBy);
    if (ws.project.useCorpusTool('counts')) ws.save();
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${countsView(ws, groups)}`;
    wireViews(body, ws);
    wireCounts(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (ws.compareView === 'words' && corpusToolOn(ws.project, 'keywords')) {
    const groups = groupStudents(ws.students(), ws.compareBy);
    if (ws.project.useCorpusTool('keyness')) ws.save();
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${wordsView(ws, groups)}`;
    wireViews(body, ws);
    wireWords(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (viewOf(ws) === 'codes' && !ws.project.codes.names().length) {
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}</div><div class="empty"><p>No codes yet. Code some answers first, then count them by group here.</p></div>${expectationBox(ws)}`;
    wireViews(body, ws);
    return;
  }
  if (viewOf(ws) === 'categories' && !ws.project.categories.categories.length) {
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}</div><div class="empty"><p>No categories yet. Group your codes into categories first, then compare them here. Keywords need no categories.</p><button class="btn go" id="toCategories">Group codes into categories</button></div>${expectationBox(ws)}`;
    $('#toCategories', body).onclick = () => ws.showTab('categories');
    wireViews(body, ws);
    return;
  }
  const groups = groupStudents(ws.students(), ws.compareBy);
  const seen = ws.seenStudents();
  body.innerHTML = `${intro}
    <div class="cmpTop">${viewSwitch(ws)}</div>
    <div class="cmpTop">
      <div><h2>Your ${rowWord(ws) === 'code' ? 'codes' : 'categories'} by group</h2><span class="small">Students, out of those you have read in each group. Choose a cell to read those answers, or a ${rowWord(ws)} to see each student.</span></div>
      ${switcher(ws)}
    </div>
    <div class="cmpBody${groups.length > WIDE_FROM ? ' wide' : ''}">
      <div class="cmpGrid">${grid(ws, groups, seen)}${sizesNote(ws, groups, seen)}</div>
      <div class="side">${expectationBox(ws)}${answersBox(ws, groups)}</div>
      <div class="dotsWrap">${dotRows(ws, groups, seen)}</div>
    </div>`;
  wire(body, ws);
}

function wire(body, ws) {
  wireViews(body, ws);
  for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
  for (const button of $$('[data-cat]', body)) button.onclick = () => ws.chooseCompare({ category: button.dataset.cat, group: button.dataset.group }, button.dataset.focus);
  for (const button of $$('[data-row]', body)) button.onclick = () => ws.chooseCompare({ category: button.dataset.row }, button.dataset.focus);
  for (const button of $$('[data-student]', body)) {
    button.onclick = () => ws.chooseCompare({ category: ws.compareChoice?.category, student: button.dataset.student }, button.dataset.focus);
  }
}
