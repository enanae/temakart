// Compare groups: faculty and year appear here for the first time. Rows are
// the person's categories, columns the groups; each cell counts students
// out of everyone in the group. Empty cells are dashed and small groups are
// marked. Choosing a category shows one dot per student for each group
// (from mockup B); choosing a cell or a dot shows the answers beside the
// grid, next to what the person expected to find.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { groupStudents, countByGroup, SMALL_GROUP } from '../../core/groups.js';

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

function grid(ws, groups) {
  const head = `<tr><th scope="col"><span class="srOnly">Category</span></th>${groups.map((g) => {
    const small = g.students.length < SMALL_GROUP;
    return `<th scope="col">${g.values.map(esc).join('<br>')}<small class="${small ? 'few' : ''}">${plural(g.students.length, 'student')}</small>${small ? '<small class="few">small group</small>' : ''}</th>`;
  }).join('')}</tr>`;
  const rows = ws.project.categories.categories.map((category) => {
    const counts = countByGroup(groups, ws.categoryStudents(category));
    const chosenRow = ws.compareChoice?.category === category.id;
    const cells = counts.map(({ group, count, size }) => {
      const chosen = chosenRow && ws.compareChoice.group === group.key;
      const style = count ? tint(category, count / size) : '';
      return `<td class="${count ? '' : 'z'}${chosen ? ' sel' : ''}" style="${style}"><button class="cellBtn" data-cat="${category.id}" data-group="${esc(group.key)}" data-focus="cell-${category.id}-${esc(group.key)}" aria-pressed="${chosen}">${count} of ${size}</button></td>`;
    }).join('');
    return `<tr class="${chosenRow ? 'chosenRow' : ''}"><th scope="row" class="rowName"><button class="rowBtn" data-row="${category.id}" data-focus="row-${category.id}" aria-pressed="${chosenRow}">
      <span class="swatch" style="background:var(${category.colour})"></span> ${esc(category.name)}</button></th>${cells}</tr>`;
  }).join('');
  return `<div class="gridWrap"><table class="cmp"><caption class="srOnly">Students in each category, by group</caption>${head}${rows}</table></div>`;
}

function sizesNote(groups) {
  const sizes = groups.map((g) => g.students.length);
  const range = sizes.length > 1 ? `${plural(groups.length, 'group')}, from ${Math.min(...sizes)} to ${Math.max(...sizes)} students. ` : '';
  return `<p class="small">${range}<span class="few">Groups under ${SMALL_GROUP} students are marked; a count there says little on its own.</span> Empty cells are dashed: nobody in that group is in that category.</p>`;
}

// One dot per student in each group, filled when the student is in the category.
function dotRows(ws, groups) {
  const category = ws.project.categories.byId(ws.compareChoice?.category);
  if (!category) return '<p class="small">Choose a category name in the table to see each student as a dot.</p>';
  const inCategory = ws.categoryStudents(category);
  const rows = groups.map((group) => `<div class="drow"><div class="lab">${esc(group.label)}<small>${group.students.filter((id) => inCategory.has(id)).length} of ${group.students.length}</small></div>
    <div class="dts">${group.students.map((id) => {
      const on = inCategory.has(id);
      return `<button class="dot${on ? ' f' : ''}" data-student="${esc(id)}" data-focus="dot-${esc(id)}" aria-label="Student ${esc(id)}${on ? ', in the category' : ''}" ${on ? `style="--dot:var(${category.colour})"` : ''}></button>`;
    }).join('')}</div></div>`).join('');
  return `<h2 class="dotHead"><span class="swatch" style="background:var(${category.colour})"></span> ${esc(category.name)}: each dot is a student</h2>
    <div class="dotrows">${rows}</div>`;
}

function answerLine(ws, i) {
  const answer = ws.answer(i);
  const groups = ws.hidden.map((name) => answer.background[name]).filter(Boolean);
  return `<p>${esc(answer.text)}<small>Student ${esc(answer.personId)} · ${groups.map(esc).join(' · ')}${answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : ''}</small></p>`;
}

function answersBox(ws, groups) {
  const choice = ws.compareChoice;
  if (choice?.student) {
    const indexes = ws.answers.map((a, i) => i).filter((i) => ws.answer(i).personId === choice.student);
    return `<div class="box"><b>Student ${esc(choice.student)}</b><div class="list">${indexes.map((i) => answerLine(ws, i)).join('')}</div></div>`;
  }
  const category = ws.project.categories.byId(choice?.category);
  const group = groups.find((g) => g.key === choice?.group);
  if (!category || !group) return '<div class="box"><p class="small">Choose a cell to read the answers behind it.</p></div>';
  const codes = new Set(category.codes.map((c) => c.toLocaleLowerCase()));
  const students = new Set(group.students);
  const indexes = ws.answers.map((a, i) => i).filter((i) => students.has(ws.answer(i).personId)
    && ws.project.codes.codesOf(ws.answer(i).id).some((c) => codes.has(c.toLocaleLowerCase())));
  const count = new Set(indexes.map((i) => ws.answer(i).personId)).size;
  return `<div class="box"><b>${esc(group.label)} · ${esc(category.name)} · ${plural(count, 'student')}</b>
    ${indexes.length ? `<div class="list">${indexes.map((i) => answerLine(ws, i)).join('')}</div>` : '<p class="small">Nobody in this group.</p>'}</div>`;
}

function expectationBox(ws) {
  const { expectation } = ws.project;
  if (!expectation) return '';
  return `<div class="box"><b>You expected (${day(expectation.at)})</b><p class="small expectText">${esc(expectation.text)}</p></div>`;
}

export function renderCompareTab(body, ws) {
  const intro = '<p class="small groupsNote"><b>Groups are shown from here on.</b> They stay hidden in Read and code.</p>';
  if (!ws.hidden.length) {
    body.innerHTML = `${intro}<div class="empty"><p>This file has no group columns to compare. Choose them when you check the columns.</p></div>`;
    return;
  }
  if (!ws.project.categories.categories.length) {
    body.innerHTML = `${intro}<div class="empty"><p>No categories yet. Group your codes into categories first, then compare them here.</p><button class="btn ghost" id="toCategories">Codes to categories</button></div>${expectationBox(ws)}`;
    $('#toCategories', body).onclick = () => ws.showTab('categories');
    return;
  }
  const groups = groupStudents(ws.students(), ws.compareBy);
  body.innerHTML = `${intro}
    <div class="cmpTop">
      <div><h2>Your categories by group</h2><span class="small">Students, out of everyone in the group. Choose a cell to read those answers, or a category to see each student.</span></div>
      ${switcher(ws)}
    </div>
    <div class="cmpBody${groups.length > WIDE_FROM ? ' wide' : ''}">
      <div class="cmpGrid">${grid(ws, groups)}${sizesNote(groups)}</div>
      <div class="side">${expectationBox(ws)}${answersBox(ws, groups)}</div>
      <div class="dotsWrap">${dotRows(ws, groups)}</div>
    </div>`;
  wire(body, ws);
}

function wire(body, ws) {
  for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
  for (const button of $$('[data-cat]', body)) button.onclick = () => ws.chooseCompare({ category: button.dataset.cat, group: button.dataset.group }, button.dataset.focus);
  for (const button of $$('[data-row]', body)) button.onclick = () => ws.chooseCompare({ category: button.dataset.row }, button.dataset.focus);
  for (const button of $$('[data-student]', body)) {
    button.onclick = () => ws.chooseCompare({ category: ws.compareChoice?.category, student: button.dataset.student }, button.dataset.focus);
  }
}
