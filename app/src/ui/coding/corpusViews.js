// The corpus tools' views (epics C2, C3), shown in Compare groups with the
// groups, and on the Words step of a route without them (epic C5).
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { SMALL_GROUP } from '../../core/groups.js';
import { typicalWords, MIN_STUDENTS } from '../../core/keyness.js';
import { openUses } from '../concordancePanel.js';
import { mayIdentify } from '../shownText.js';
import { wordFrequencies, wordsOfStudent, stopWordsOf } from '../../core/wordCounts.js';
import { STOP_WORDS, STOP_WORDS_VERSION, SPOKEN_FILLERS } from '../../core/stopWords.js';
import { corpusToolOn } from '../../core/route.js';
import { stopWordsFor } from '../../core/corpusTools.js';

const SHOWN_WORDS = 40;
const SHOWN_COUNTS = 50;
const SHIPPED = new Set([...STOP_WORDS, ...SPOKEN_FILLERS]);

// Epic C2: keywords (keyness), the words of one group against all the others.
export function wordsView(ws, groups) {
  const target = groups.find((g) => g.key === ws.keyGroup) ?? groups[0];
  const groupOf = new Map(groups.flatMap((g) => g.students.map((id) => [id, g.key])));
  const { deid } = ws.project;
  const texts = ws.corpus.units.map((u) => ({ text: deid.shown(u.text, u.personId, u.id), personId: u.personId }));
  const min = ws.project.corpusTools.keyMinStudents;
  const { words } = typicalWords(texts, (id) => groupOf.get(id), target.key, { minStudents: min });
  const kwic = corpusToolOn(ws.project, 'concordance');
  const picker = `<div class="seg keyGroups" role="group" aria-label="Group">${groups.map((g) => `<button class="${g === target ? 'on' : ''}" data-key-group="${esc(g.key)}" data-focus="kg-${esc(g.key)}" aria-pressed="${g === target}">${esc(g.label)}</button>`).join('')}</div>`;
  const small = target.students.length < SMALL_GROUP
    ? `<p class="small few">${esc(target.label)} has ${plural(target.students.length, 'student')}, under ${SMALL_GROUP}, so its keywords say little on their own.</p>` : '';
  const rows = words.slice(0, SHOWN_WORDS).map((w) => `<tr><th scope="row">${esc(w.word)}</th>
      <td>${w.timesMore >= 100 ? 'over 100' : w.timesMore.toFixed(1)}</td><td>${w.logLikelihood.toFixed(1)}</td><td>${w.students}</td><td>${w.uses}</td>
      <td>${kwic ? `<button class="btn small show" data-uses="${esc(w.word)}" data-focus="uses-${esc(w.word)}">Concordance</button>` : ''}</td></tr>`).join('');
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

export function wireWords(body, ws) {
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
export function countsView(ws, groups) {
  const groupOf = new Map(groups.flatMap((g) => g.students.map((id) => [id, g.key])));
  const { deid } = ws.project;
  const texts = ws.corpus.units.map((u) => ({ text: deid.shown(u.text, u.personId, u.id), personId: u.personId }));
  const useStop = ws.project.corpusTools.useStopWords;
  const stopWords = useStop ? stopWordsFor(ws.project) : new Set();
  const { words, counted } = wordFrequencies(texts, { stopWords, groupOf: (id) => groupOf.get(id) ?? null });
  const shown = words.slice(0, ws.countsShown ?? SHOWN_COUNTS);
  const kwic = corpusToolOn(ws.project, 'concordance');
  const groupHeads = groups.map((g) => `<th scope="col">${esc(g.label)}<small>uses · students</small></th>`).join('');
  // Round 4, R9: the word itself opens its concordance, as in Words in
  // context; leaving a word out has one place, the field above the table.
  const wordCell = (w) => (kwic
    ? `<button class="wordPick" data-uses="${esc(w.word)}" data-focus="uses-${esc(w.word)}" aria-label="${esc(w.word)}: show every use">${esc(w.word)}</button>`
    : esc(w.word));
  const rows = shown.map((w) => `<tr><th scope="row">${wordCell(w)}</th><td>${w.uses}</td><td>${w.students}</td>
      ${groups.map((g) => { const c = w.byGroup[g.key]; return `<td>${c ? `${c.uses} · ${c.students}` : '–'}</td>`; }).join('')}</tr>`).join('');
  const { added, removed } = ws.project.stopWordChanges;
  const changes = [
    ...added.map((w) => `<li>${esc(w)} left out <button class="btn small back" data-count-again="${esc(w)}" data-focus="again-${esc(w)}">Count it again</button></li>`),
    ...removed.map((w) => `<li>${esc(w)} counted <button class="btn small back" data-leave-out="${esc(w)}" data-focus="leave-${esc(w)}">Leave it out again</button></li>`),
  ].join('');
  const student = ws.countsStudent && ws.students().some((st) => st.id === ws.countsStudent) ? ws.countsStudent : '';
  const studentWords = student ? wordsOfStudent(texts, student, stopWords).slice(0, 20) : [];
  return `<div class="keyWords countWords">
    <h2 class="toolHead">Word frequencies</h2>
    <p class="small">How often each word is used, and by how many students, in all answers${groups.length ? ' and in each group' : ''}. ${counted.toLocaleString('en-GB')} words counted.</p>
    <label class="check small"><input type="checkbox" id="useStop" data-focus="useStop" ${useStop ? 'checked' : ''}> Leave out stop words: common words such as “og”, “det” and “jeg” (${stopWordsOf(ws.project.stopWordChanges).size} words, list of ${STOP_WORDS_VERSION})</label>
    ${useStop ? `<label class="check small"><input type="checkbox" id="useFillers" data-focus="useFillers" ${ws.project.corpusTools.leaveOutFillers ? 'checked' : ''}> Leave out spoken fillers too: ${SPOKEN_FILLERS.join(', ')}. Fillers and hedges can be data, so they are counted until you tick this.</label>` : ''}
    ${useStop ? `<form class="kwicForms" id="stopForm">
        <label class="small" for="stopWord">Leave out another word, or count a stop word after all</label>
        <input class="field" id="stopWord" data-focus="stopWord" autocomplete="off">
        <button class="btn small back" data-focus="stopYes">Leave out</button>
        <button type="button" class="btn small back" id="stopCount" data-focus="stopCount">Count it</button>
        <span class="small" role="alert" id="stopError"></span>
      </form>${changes ? `<ul class="kwicFormList" aria-label="Your changes to the stop words">${changes}</ul>` : ''}` : ''}
    <div class="gridWrap"><table class="keyTable countTable"><caption>Uses and students for each word, most used first</caption>
      <thead><tr><th scope="col">Word${kwic ? '<small>press for every use</small>' : ''}</th><th scope="col">Uses</th><th scope="col">Students</th>${groupHeads}</tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${words.length > shown.length ? `<button class="btn small show" id="countsMore" data-focus="countsMore">Show ${Math.min(SHOWN_COUNTS, words.length - shown.length)} more of ${words.length - shown.length}</button>` : ''}
    <h3>One student’s words</h3>
    <label class="small" for="countsStudent">Student</label>
    <select class="field" id="countsStudent" data-focus="countsStudent"><option value="">Choose a student</option>${ws.students().map((st) => `<option value="${esc(st.id)}" ${st.id === student ? 'selected' : ''}>${esc(ws.personName(st.id))}</option>`).join('')}</select>
    ${student ? `<p class="small">${studentWords.map((w) => `${esc(w.word)} (${w.uses})`).join(', ') || 'No words left after the stop words.'}</p>` : ''}
    <p class="small kwicNote"><b>What this shows and what it misses.</b> Words counted as written: “samarbeid” and “samarbeidet” are two words, and a word means different things in different answers. Placeholders are not counted. It needs no embedding model. Tables go to the export with the report, in a later update.</p>
  </div>`;
}

export function wireCounts(body, ws) {
  const redraw = (focus) => { ws.focusNext(focus); ws.save(); ws.render(); };
  const named = (word) => ({ named: !mayIdentify(ws, word) });
  $('#useStop', body)?.addEventListener('change', (event) => { ws.project.setUseStopWords(event.target.checked); redraw('useStop'); });
  $('#useFillers', body)?.addEventListener('change', (event) => { ws.project.setLeaveOutFillers(event.target.checked); redraw('useFillers'); });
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

