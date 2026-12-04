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
import { typicalWords, MIN_STUDENTS } from '../../core/keyness.js';
import { openUses } from '../concordancePanel.js';
import { mayIdentify } from '../shownText.js';
import { mapOn } from '../../map/readingMap.js';
import { renderGroupMaps } from '../../map/groupMaps.js';
import { wordFrequencies, wordsOfStudent, stopWordsOf } from '../../core/wordCounts.js';
import { STOP_WORDS, STOP_WORDS_VERSION } from '../../core/stopWords.js';

const SHOWN_WORDS = 40;
const VIEWS = [['categories', 'Categories by group'], ['words', 'Keywords (keyness)'], ['counts', 'Word frequencies']];
const SHOWN_COUNTS = 50;
const SHIPPED = new Set(STOP_WORDS);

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

function grid(ws, groups, seen) {
  const markEach = !allFew(groups, seen);
  const head = `<tr><th scope="col" class="rowName"><span class="srOnly">Category</span></th>${groups.map((g) => {
    const read = readIn(g, seen);
    const few = markEach && read < SMALL_GROUP;
    return `<th scope="col">${g.values.map(esc).join('<br>')}<small>${plural(g.students.length, 'student')}</small><small class="${few ? 'few' : ''}">${read} read</small></th>`;
  }).join('')}</tr>`;
  const rows = ws.project.categories.categories.map((category) => {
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
      <span class="swatch" style="background:var(${category.colour})"></span> ${esc(category.name)}</button></th>${cells}</tr>`;
  }).join('');
  return `<div class="gridWrap"><table class="cmp"><caption class="srOnly">Students in each category, out of the students read in each group</caption>${head}${rows}</table></div>`;
}

// Only says what the table actually shows.
function sizesNote(groups, seen) {
  const sizes = groups.map((g) => g.students.length);
  const reads = groups.map((g) => g.students.filter((id) => seen.has(id)).length);
  const parts = [];
  if (sizes.length > 1) parts.push(`${plural(groups.length, 'group')}, from ${Math.min(...sizes)} to ${Math.max(...sizes)} students.`);
  parts.push('Each count is out of the students you have read in that group.');
  if (allFew(groups, seen)) parts.push(`<span class="few">Every group has under ${SMALL_GROUP} students read, so each count says little on its own.</span>`);
  else if (reads.some((n) => n > 0 && n < SMALL_GROUP)) parts.push(`<span class="few">Groups with under ${SMALL_GROUP} students read are marked; a count there says little on its own.</span>`);
  if (reads.some((n) => n === 0)) parts.push('“Not read yet” means you have read nobody in that group.');
  parts.push('Empty cells are dashed: nobody you have read in that group is in that category.');
  return `<p class="small">${parts.join(' ')}</p>`;
}

// One dot per student in each group: filled when the student is in the
// category, faint when nobody has read the student yet.
function dotRows(ws, groups, seen) {
  const category = ws.project.categories.byId(ws.compareChoice?.category);
  if (!category) return '<p class="small">Choose a category name in the table to see each student as a dot.</p>';
  const inCategory = ws.categoryStudents(category);
  const chosen = ws.compareChoice?.student;
  const rows = groups.map((group) => {
    const read = group.students.filter((id) => seen.has(id)).length;
    return `<div class="drow"><div class="lab">${esc(group.label)}<small>${group.students.filter((id) => inCategory.has(id)).length} of ${read} read</small></div>
    <div class="dts">${group.students.map((id) => {
      const on = inCategory.has(id);
      const unread = !on && !seen.has(id);
      const state = on ? ', in the category' : unread ? ', not read yet' : '';
      return `<button class="dot${on ? ' f' : ''}${unread ? ' u' : ''}${chosen === id ? ' sel' : ''}" data-student="${esc(id)}" data-focus="dot-${esc(id)}" aria-pressed="${chosen === id}" aria-label="${esc(ws.personName(id))}${state}" ${on ? `style="--dot:var(${category.colour})"` : ''}></button>`;
    }).join('')}</div></div>`;
  }).join('');
  return `<h2 class="dotHead"><span class="swatch" style="background:var(${category.colour})"></span> ${esc(category.name)}: each dot is a student</h2>
    <p class="small dotKey">Filled: in the category. Open: read, not in it. Small and dotted: not read yet.</p>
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
  const category = ws.project.categories.byId(choice?.category);
  const group = groups.find((g) => g.key === choice?.group);
  if (!category || !group) return '<div class="box"><p class="small">Choose a cell to read the answers behind it.</p></div>';
  const codes = new Set(category.codes.map((c) => c.toLocaleLowerCase()));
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
  const view = ws.compareView ?? 'categories';
  // Epic G3: the Map view comes with the Whole map tool.
  const views = mapOn(ws) ? [...VIEWS, ['map', 'Map']] : VIEWS;
  return `<div class="seg cmpView" role="group" aria-label="Show">${views.map(([id, label]) => `<button class="${view === id ? 'on' : ''}" data-view="${id}" data-focus="view-${id}" aria-pressed="${view === id}">${label}</button>`).join('')}</div>`;
}

// Epic C2: keywords (keyness), the words of one group against all the others.
function wordsView(ws, groups) {
  const target = groups.find((g) => g.key === ws.keyGroup) ?? groups[0];
  const groupOf = new Map(groups.flatMap((g) => g.students.map((id) => [id, g.key])));
  const { deid } = ws.project;
  const texts = ws.corpus.units.map((u) => ({ text: deid.shown(u.text, u.personId, u.id), personId: u.personId }));
  const min = ws.project.corpusTools.keyMinStudents;
  const { words } = typicalWords(texts, (id) => groupOf.get(id), target.key, { minStudents: min });
  const picker = `<div class="seg keyGroups" role="group" aria-label="Group">${groups.map((g) => `<button class="${g === target ? 'on' : ''}" data-key-group="${esc(g.key)}" data-focus="kg-${esc(g.key)}" aria-pressed="${g === target}">${esc(g.label)}</button>`).join('')}</div>`;
  const small = target.students.length < SMALL_GROUP
    ? `<p class="small few">${esc(target.label)} has ${plural(target.students.length, 'student')}, under ${SMALL_GROUP}, so its keywords say little on their own.</p>` : '';
  const rows = words.slice(0, SHOWN_WORDS).map((w) => `<tr><th scope="row">${esc(w.word)}</th>
      <td>${w.timesMore >= 100 ? 'over 100' : w.timesMore.toFixed(1)}</td><td>${w.logLikelihood.toFixed(1)}</td><td>${w.students}</td><td>${w.uses}</td>
      <td><button class="btn small show" data-uses="${esc(w.word)}" data-focus="uses-${esc(w.word)}">Concordance</button></td></tr>`).join('');
  const table = words.length
    ? `<div class="gridWrap"><table class="keyTable"><caption>More common in ${esc(target.label)} than in the other groups, and not likely by chance</caption>
        <thead><tr><th scope="col">Word</th><th scope="col">Times more often</th><th scope="col">Log-likelihood</th><th scope="col">Students here</th><th scope="col">Uses here</th><th scope="col"><span class="srOnly">Concordance</span></th></tr></thead>
        <tbody>${rows}</tbody></table></div>${words.length > SHOWN_WORDS ? `<p class="small">The ${SHOWN_WORDS} most typical of ${words.length}.</p>` : ''}`
    : `<p class="small" role="status">No word is used by at least ${plural(min, 'student')} in ${esc(target.label)} and clearly more often than in the other groups.</p>`;
  return `<div class="keyWords">
    <h2>Keywords (keyness)</h2>
    <p class="small">Words much more common in this group than in the others. Each word in the group is compared with the same word in all the other groups. “Times more often” comes from the log ratio, the size of the difference. Log-likelihood (G²) says how unlikely the difference is by chance; a word is kept at 3.84 or more (p &lt; 0.05).</p>
    ${picker}${small}
    <label class="small keyMin">Leave out words used by fewer than <input class="field" type="number" min="1" max="50" id="keyMin" data-focus="keyMin" value="${min}"> students</label>
    ${table}
    <p class="small kwicNote"><b>What this shows and what it misses.</b> Words, counted as written, that set a group apart. It misses ideas said in different words. A word can also look typical because of how a group writes, such as nynorsk or dialect spelling (“eg”, “ein”), or because one question was asked only in some groups. Placeholders are not counted. It needs no embedding model.</p>
  </div>`;
}

function wireWords(body, ws) {
  for (const button of $$('[data-key-group]', body)) button.onclick = () => { ws.keyGroup = button.dataset.keyGroup; ws.focusNext(button.dataset.focus); ws.render(); };
  for (const button of $$('[data-uses]', body)) button.onclick = () => openUses(ws, button.dataset.uses, button);
  const min = $('#keyMin', body);
  if (min) {
    min.onchange = () => {
      const n = Number(min.value);
      ws.project.setKeyMinStudents(Number.isFinite(n) && n >= 1 ? n : MIN_STUDENTS);
      ws.focusNext('keyMin');
      ws.save();
      ws.render();
    };
  }
}

// Epic C3: word frequencies, uses and students side by side, per group.
function countsView(ws, groups) {
  const groupOf = new Map(groups.flatMap((g) => g.students.map((id) => [id, g.key])));
  const { deid } = ws.project;
  const texts = ws.corpus.units.map((u) => ({ text: deid.shown(u.text, u.personId, u.id), personId: u.personId }));
  const useStop = ws.project.corpusTools.useStopWords;
  const stopWords = useStop ? stopWordsOf(ws.project.stopWordChanges) : new Set();
  const { words, counted } = wordFrequencies(texts, { stopWords, groupOf: (id) => groupOf.get(id) ?? null });
  const shown = words.slice(0, ws.countsShown ?? SHOWN_COUNTS);
  const groupHeads = groups.map((g) => `<th scope="col">${esc(g.label)}<small>uses · students</small></th>`).join('');
  const rows = shown.map((w) => `<tr><th scope="row">${esc(w.word)}</th><td>${w.uses}</td><td>${w.students}</td>
      ${groups.map((g) => { const c = w.byGroup[g.key]; return `<td>${c ? `${c.uses} · ${c.students}` : '–'}</td>`; }).join('')}
      <td class="rowActs"><button class="btn small show" data-uses="${esc(w.word)}" data-focus="uses-${esc(w.word)}">Concordance</button>
        ${useStop ? `<button class="btn small back" data-leave-out="${esc(w.word)}" data-focus="leave-${esc(w.word)}" aria-label="Leave ${esc(w.word)} out as a stop word">Leave out</button>` : ''}</td></tr>`).join('');
  const { added, removed } = ws.project.stopWordChanges;
  const changes = [
    ...added.map((w) => `<li>${esc(w)} left out <button class="btn small back" data-count-again="${esc(w)}" data-focus="again-${esc(w)}">Count it again</button></li>`),
    ...removed.map((w) => `<li>${esc(w)} counted <button class="btn small back" data-leave-out="${esc(w)}" data-focus="leave-${esc(w)}">Leave it out again</button></li>`),
  ].join('');
  const student = ws.countsStudent && ws.students().some((st) => st.id === ws.countsStudent) ? ws.countsStudent : '';
  const studentWords = student ? wordsOfStudent(texts, student, stopWords).slice(0, 20) : [];
  return `<div class="keyWords countWords">
    <h2>Word frequencies</h2>
    <p class="small">How often each word is used, and by how many students, in all answers and in each group. ${counted.toLocaleString('en-GB')} words counted.</p>
    <label class="check small"><input type="checkbox" id="useStop" data-focus="useStop" ${useStop ? 'checked' : ''}> Leave out stop words: common words such as “og”, “det” and “jeg” (${stopWordsOf(ws.project.stopWordChanges).size} words, list of ${STOP_WORDS_VERSION})</label>
    ${useStop ? `<form class="kwicForms" id="stopForm">
        <label class="small" for="stopWord">Leave out another word, or count a stop word after all</label>
        <input class="field" id="stopWord" data-focus="stopWord" autocomplete="off">
        <button class="btn small make" data-focus="stopYes">Leave out</button>
        <button type="button" class="btn small back" id="stopCount" data-focus="stopCount">Count it</button>
        <span class="small" role="alert" id="stopError"></span>
      </form>${changes ? `<ul class="kwicFormList" aria-label="Your changes to the stop words">${changes}</ul>` : ''}` : ''}
    <div class="gridWrap"><table class="keyTable countTable"><caption>Uses and students for each word, most used first</caption>
      <thead><tr><th scope="col">Word</th><th scope="col">Uses</th><th scope="col">Students</th>${groupHeads}<th scope="col"><span class="srOnly">Actions</span></th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${words.length > shown.length ? `<button class="btn small show" id="countsMore" data-focus="countsMore">Show ${Math.min(SHOWN_COUNTS, words.length - shown.length)} more of ${words.length - shown.length}</button>` : ''}
    <h3>One student’s words</h3>
    <label class="small" for="countsStudent">Student</label>
    <select class="field" id="countsStudent" data-focus="countsStudent"><option value="">Choose a student</option>${ws.students().map((st) => `<option value="${esc(st.id)}" ${st.id === student ? 'selected' : ''}>${esc(ws.personName(st.id))}</option>`).join('')}</select>
    ${student ? `<p class="small">${studentWords.map((w) => `${esc(w.word)} (${w.uses})`).join(', ') || 'No words left after the stop words.'}</p>` : ''}
    <p class="small kwicNote"><b>What this shows and what it misses.</b> Words counted as written: “samarbeid” and “samarbeidet” are two words, and a word means different things in different answers. Placeholders are not counted. It needs no embedding model. Tables go to the export with the report, in a later update.</p>
  </div>`;
}

function wireCounts(body, ws) {
  const redraw = (focus) => { ws.focusNext(focus); ws.save(); ws.render(); };
  const named = (word) => ({ named: !mayIdentify(ws, word) });
  $('#useStop', body)?.addEventListener('change', (event) => { ws.project.setUseStopWords(event.target.checked); redraw('useStop'); });
  for (const button of $$('[data-leave-out]', body)) button.onclick = () => { ws.project.leaveOutWord(button.dataset.leaveOut, named(button.dataset.leaveOut)); redraw('stopWord'); };
  for (const button of $$('[data-count-again]', body)) button.onclick = () => { ws.project.countWordAgain(button.dataset.countAgain, SHIPPED, named(button.dataset.countAgain)); redraw('stopWord'); };
  const form = $('#stopForm', body);
  if (form) {
    const field = $('#stopWord', body);
    form.onsubmit = (event) => {
      event.preventDefault();
      try { ws.project.leaveOutWord(field.value, named(field.value)); } catch (error) { $('#stopError', body).textContent = error.message; field.focus(); return; }
      redraw('stopWord');
    };
    $('#stopCount', body).onclick = () => {
      if (!field.value.trim()) { $('#stopError', body).textContent = 'Type a word first.'; field.focus(); return; }
      ws.project.countWordAgain(field.value, SHIPPED, named(field.value));
      redraw('stopWord');
    };
  }
  $('#countsMore', body)?.addEventListener('click', () => { ws.countsShown = (ws.countsShown ?? SHOWN_COUNTS) + SHOWN_COUNTS; ws.focusNext('countsMore'); ws.render(); });
  $('#countsStudent', body)?.addEventListener('change', (event) => { ws.countsStudent = event.target.value; ws.focusNext('countsStudent'); ws.render(); });
  for (const button of $$('[data-uses]', body)) button.onclick = () => openUses(ws, button.dataset.uses, button);
}

function wireViews(body, ws) {
  for (const button of $$('[data-view]', body)) button.onclick = () => { ws.compareView = button.dataset.view; ws.focusNext(button.dataset.focus); ws.render(); };
}

export function renderCompareTab(body, ws) {
  const intro = `<p class="small groupsNote"><b>Groups are shown from here on.</b> They stay hidden in ${ws.routeNav.nameOf(['readCode'], 'the coding step')}.</p>`;
  if (!ws.hidden.length) {
    body.innerHTML = `${intro}<div class="empty"><p>This file has no group columns to compare. Choose them when you check the columns.</p></div>`;
    return;
  }
  if (ws.compareView === 'map' && mapOn(ws)) {
    const groups = groupStudents(ws.students(), ws.compareBy);
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div><div id="groupMapsBox"></div>`;
    wireViews(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    renderGroupMaps($('#groupMapsBox', body), ws, groups);
    return;
  }
  if (ws.compareView === 'counts') {
    const groups = groupStudents(ws.students(), ws.compareBy);
    if (ws.project.useCorpusTool('counts')) ws.save();
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${countsView(ws, groups)}`;
    wireViews(body, ws);
    wireCounts(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (ws.compareView === 'words') {
    const groups = groupStudents(ws.students(), ws.compareBy);
    if (ws.project.useCorpusTool('keyness')) ws.save();
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}${switcher(ws)}</div>${wordsView(ws, groups)}`;
    wireViews(body, ws);
    wireWords(body, ws);
    for (const button of $$('[data-by]', body)) button.onclick = () => ws.compareOn(button.dataset.by.split('\n'), button.dataset.focus);
    return;
  }
  if (!ws.project.categories.categories.length) {
    body.innerHTML = `${intro}<div class="cmpTop">${viewSwitch(ws)}</div><div class="empty"><p>No categories yet. Group your codes into categories first, then compare them here. Keywords need no categories.</p><button class="btn go" id="toCategories">Codes to categories</button></div>${expectationBox(ws)}`;
    $('#toCategories', body).onclick = () => ws.showTab('categories');
    wireViews(body, ws);
    return;
  }
  const groups = groupStudents(ws.students(), ws.compareBy);
  const seen = ws.seenStudents();
  body.innerHTML = `${intro}
    <div class="cmpTop">${viewSwitch(ws)}</div>
    <div class="cmpTop">
      <div><h2>Your categories by group</h2><span class="small">Students, out of those you have read in each group. Choose a cell to read those answers, or a category to see each student.</span></div>
      ${switcher(ws)}
    </div>
    <div class="cmpBody${groups.length > WIDE_FROM ? ' wide' : ''}">
      <div class="cmpGrid">${grid(ws, groups, seen)}${sizesNote(groups, seen)}</div>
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
