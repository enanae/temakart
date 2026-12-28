// The corpus tools' views (epics C2, C3), shown in Compare groups with the
// groups, and on the Words steps of a route without them (epic C5).
//
// Design round 2 (6 December 2026, 19-user walk, option B): one set of
// counting rules (stop words, spoken fillers, the person's own changes)
// that every word tool follows, named in one line above each of them; the
// step header is the only heading; a word list sits beside its
// concordance where there is room (concordancePanel.js); the word itself
// opens its concordance, everywhere.
import { $, $$, esc } from '../dom.js';
import { choicePickHtml, bindChoicePick } from '../choicePick.js';
import { plural } from '../plural.js';
import { SMALL_GROUP } from '../../core/groups.js';
import { typicalWords, MIN_STUDENTS } from '../../core/keyness.js';
import { wordHeadOf, lexiconState } from '../lexicon.js';
import { COUNT_AS } from '../../core/wordList.js';
import { JOIN, LEXICON_NAME } from '../../core/lemmas.js';
import { openUses, mountPane, paneWord, paneShown } from '../concordancePanel.js';
import { mayIdentify } from '../shownText.js';
import { wordFrequencies, wordsOfStudent } from '../../core/wordCounts.js';
import { STOP_WORDS, STOP_WORDS_VERSION, SPOKEN_FILLERS } from '../../core/stopWords.js';
import { corpusToolOn } from '../../core/route.js';
import { stopWordsFor } from '../../core/corpusTools.js';
import { keepTyped } from '../typedFields.js';

// Design round 24: a list to look things up in opens on its top 10, with
// the find field above it, and "Show N more" adds the next ones.
const FIRST_SHOWN = 10;
const MORE_SHOWN = 40;
const shownOf = (ws, list) => ws.listShown?.[list] ?? FIRST_SHOWN;
function moreHtml(ws, list, total) {
  const left = total - shownOf(ws, list);
  return left > 0 ? `<button class="btn small show" data-more="${list}" data-focus="more-${list}">Show ${Math.min(MORE_SHOWN, left)} more of ${left}</button>` : '';
}
function wireMore(body, ws) {
  for (const button of body.querySelectorAll('[data-more]')) {
    button.onclick = () => {
      const list = button.dataset.more;
      ws.listShown = { ...ws.listShown, [list]: shownOf(ws, list) + MORE_SHOWN };
      ws.focusNext(button.dataset.focus);
      ws.render();
    };
  }
}
const SHIPPED = new Set([...STOP_WORDS, ...SPOKEN_FILLERS]);

// The paragraphs as they show, placeholders and all.
export const shownTexts = (ws) => ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id), personId: u.personId }));

// The words the counting rules leave out; none when stop words are off.
export const leftOut = (ws) => (ws.project.corpusTools.useStopWords ? stopWordsFor(ws.project) : new Set());

// ---- counting rules: one line on every word tool, one sheet to change them

export function rulesLine(ws) {
  const { useStopWords, leaveOutFillers } = ws.project.corpusTools;
  const { added, removed } = ws.project.stopWordChanges;
  const changes = added.length + removed.length;
  const parts = useStopWords
    ? [`stop words left out (${stopWordsFor(ws.project).size} words, list of ${STOP_WORDS_VERSION})`, leaveOutFillers ? 'spoken fillers left out' : 'spoken fillers counted', ...(changes ? [`${plural(changes, 'change')} of your own`] : [])]
    : ['every word counted, stop words too'];
  const joined = ws.project.countWordsAs === COUNT_AS.LEMMAS;
  const state = lexiconState(ws.project, ws.corpus);
  const forms = !joined || ws.asWritten ? 'each word counted as written'
    : state === 'ready' ? 'all forms of a word counted together' : state === 'failed' ? 'the dictionary did not load, so each word is counted as written' : 'joining the forms of each word…';
  const look = joined && state === 'ready'
    ? `<button class="btn small back" id="asWritten" data-focus="asWritten" aria-pressed="${Boolean(ws.asWritten)}">${ws.asWritten ? 'Back to all forms' : 'Look at them as written'}</button>` : '';
  return `<div class="rulesLine"><p class="small"><b>Counting rules:</b> ${forms} · ${parts.join(' · ')}.</p>
    ${look}<button class="btn small back" id="rulesOpen" data-focus="rulesOpen">Change counting rules</button></div>`;
}

// Design round 63: the forms a row counts, each one a button that counts it
// on its own again; and a form with two readings, with a button per reading.
export function formsHtml(ws, word, forms = []) {
  const head = wordHeadOf(ws);
  const others = forms.filter((f) => f.form !== word);
  const parts = [];
  if (others.length) {
    const shown = forms.slice(0, 5).map((f) => (f.form === word
      ? `<span>${esc(f.form)} ${f.uses}</span>`
      : `<button class="formApart" data-apart="${esc(f.form)}" data-of="${esc(word)}" data-focus="apart-${esc(f.form)}" aria-label="Count “${esc(f.form)}” on its own" title="Count on its own">${esc(f.form)} ${f.uses}</button>`)).join(' ');
    parts.push(`<span class="formsOf">${shown}${forms.length > 5 ? ' …' : ''}</span>`);
  }
  const why = head.why?.(word);
  if (why?.why === JOIN.TWO_READINGS) {
    const picks = why.readings.filter((r) => r !== word).map((r) => `<button class="btn small back" data-reading="${esc(r)}" data-form="${esc(word)}" data-focus="reading-${esc(word)}-${esc(r)}">Count as “${esc(r)}”</button>`).join(' ');
    parts.push(`<span class="twoReadings">two readings: ${why.readings.map(esc).join(' or ')} · left as written ${picks}</span>`);
  }
  return parts.length ? `<div class="rowForms small">${parts.join(' ')}</div>` : '';
}

export function wireForms(body, ws) {
  const named = (word) => ({ named: !mayIdentify(ws, word) });
  for (const button of $$('[data-apart]', body)) {
    button.onclick = () => {
      ws.project.separateForm(button.dataset.apart, button.dataset.of, named(button.dataset.apart));
      ws.say?.(`“${button.dataset.apart}” is counted on its own now. Counting rules lists it, to join it again.`);
      ws.focusNext(`uses-${button.dataset.of}`);
      ws.save();
      ws.render();
    };
  }
  for (const button of $$('[data-reading]', body)) {
    button.onclick = () => {
      ws.project.pickReading(button.dataset.form, button.dataset.reading, named(button.dataset.form));
      ws.say?.(`“${button.dataset.form}” is counted as a form of “${button.dataset.reading}” now.`);
      ws.focusNext(`uses-${button.dataset.reading}`);
      ws.save();
      ws.render();
    };
  }
}

let rulesDialog = null;

// Design round 63: forms the person counts on their own, and readings they
// chose, each with a way back to the dictionary's count.
function joinsHtml(ws) {
  const { separatedForms, pickedReadings } = ws.project;
  const items = [
    ...separatedForms.map((f) => `<li>“${esc(f)}” counted on its own <button class="btn small back" data-join-again="${esc(f)}" data-focus="join-${esc(f)}">Count it as the dictionary does</button></li>`),
    ...Object.entries(pickedReadings).map(([f, l]) => `<li>${esc(f)} counted as “${esc(l)}” <button class="btn small back" data-join-again="${esc(f)}" data-focus="join-${esc(f)}">Count it as the dictionary does</button></li>`),
  ];
  return items.length ? `<ul class="kwicFormList" aria-label="Your changes to how forms are counted">${items.join('')}</ul>` : '';
}

function rulesHtml(ws) {
  const { useStopWords, leaveOutFillers } = ws.project.corpusTools;
  const { added, removed } = ws.project.stopWordChanges;
  const changes = [
    ...added.map((w) => `<li>${esc(w)} left out <button class="btn small back" data-count-again="${esc(w)}" data-focus="again-${esc(w)}">Count it again</button></li>`),
    ...removed.map((w) => `<li>${esc(w)} counted <button class="btn small back" data-leave-out="${esc(w)}" data-focus="leave-${esc(w)}">Leave it out again</button></li>`),
  ].join('');
  return `<h2 id="rulesTitle">Counting rules</h2>
    <p data-help="Counting rules">Word frequencies, the most used words, keywords and the counts per group all follow these rules. Changes go in the audit trail.</p>
    <fieldset class="countAs"><legend>Count words</legend>
      <label class="check"><input type="radio" name="countAs" value="${COUNT_AS.LEMMAS}" data-focus="countAs-lemmas" ${ws.project.countWordsAs === COUNT_AS.LEMMAS ? 'checked' : ''}> All forms of a word together: “gruppe”, “gruppa” and “gruppene” are one word (lemmatisation with ${LEXICON_NAME})</label>
      <label class="check"><input type="radio" name="countAs" value="${COUNT_AS.FORMS}" data-focus="countAs-forms" ${ws.project.countWordsAs === COUNT_AS.FORMS ? 'checked' : ''}> Each word as written</label>
    </fieldset>
    ${joinsHtml(ws)}
    <label class="check"><input type="checkbox" id="useStop" data-focus="useStop" ${useStopWords ? 'checked' : ''}> Leave out stop words: common words such as “og”, “det” and “jeg” (list of ${STOP_WORDS_VERSION})</label>
    <label class="check"><input type="checkbox" id="useFillers" data-focus="useFillers" ${leaveOutFillers ? 'checked' : ''} ${useStopWords ? '' : 'disabled'}> Leave out spoken fillers too: ${SPOKEN_FILLERS.join(', ')}. Fillers and hedges can be data, so they are counted until you tick this.</label>
    <form class="kwicForms" id="stopForm">
      <label class="small" for="stopWord">Leave out another word, or count a stop word after all</label>
      <input class="field" id="stopWord" data-focus="stopWord" autocomplete="off" ${useStopWords ? '' : 'disabled'}>
      <button class="btn small back" data-focus="stopYes" ${useStopWords ? '' : 'disabled'}>Leave out</button>
      <button type="button" class="btn small back" id="stopCount" data-focus="stopCount" ${useStopWords ? '' : 'disabled'}>Count it</button>
      <span class="small" role="alert" id="stopError"></span>
    </form>
    ${changes ? `<ul class="kwicFormList" aria-label="Your changes to the stop words">${changes}</ul>` : ''}
    <p data-help="Counting rules">The concordance, word frequencies, keywords, topic models and the report all count by these rules. A form with two readings (“bruker”: the verb or the noun) is counted under one only when the word before settles it, or when you choose. Longer words count only with a wildcard: “fag*”.</p>
    <div class="rulesFoot"><button class="btn" id="rulesDone" data-focus="rulesDone">Done <kbd>Esc</kbd></button></div>`;
}

function drawRules(ws, focusKey = null) {
  rulesDialog.innerHTML = rulesHtml(ws);
  const redraw = (focus) => { ws.save(); ws.render(); drawRules(ws, focus); };
  const named = (word) => ({ named: !mayIdentify(ws, word) });
  $('#rulesDone', rulesDialog).onclick = () => rulesDialog.close();
  $('#useStop', rulesDialog).onchange = (event) => { ws.project.setUseStopWords(event.target.checked); redraw('useStop'); };
  for (const radio of $$('[name="countAs"]', rulesDialog)) radio.onchange = () => { ws.project.setCountWordsAs(radio.value); ws.asWritten = false; redraw(`countAs-${radio.value}`); };
  for (const button of $$('[data-join-again]', rulesDialog)) button.onclick = () => { ws.project.joinFormAgain(button.dataset.joinAgain, named(button.dataset.joinAgain)); redraw('countAs-lemmas'); };
  $('#useFillers', rulesDialog).onchange = (event) => { ws.project.setLeaveOutFillers(event.target.checked); redraw('useFillers'); };
  for (const button of $$('[data-leave-out]', rulesDialog)) button.onclick = () => { ws.project.leaveOutWord(button.dataset.leaveOut, named(button.dataset.leaveOut)); redraw('stopWord'); };
  for (const button of $$('[data-count-again]', rulesDialog)) button.onclick = () => { ws.project.countWordAgain(button.dataset.countAgain, SHIPPED, named(button.dataset.countAgain)); redraw('stopWord'); };
  const field = $('#stopWord', rulesDialog);
  $('#stopForm', rulesDialog).onsubmit = (event) => {
    event.preventDefault();
    try { ws.project.leaveOutWord(field.value, named(field.value)); } catch (error) { $('#stopError', rulesDialog).textContent = error.message; field.focus(); return; }
    redraw('stopWord');
  };
  $('#stopCount', rulesDialog).onclick = () => {
    if (!field.value.trim()) { $('#stopError', rulesDialog).textContent = 'Type a word first.'; field.focus(); return; }
    ws.project.countWordAgain(field.value, SHIPPED, named(field.value));
    redraw('stopWord');
  };
  if (focusKey) rulesDialog.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
}

export function openRules(ws) {
  if (!rulesDialog) {
    rulesDialog = document.createElement('dialog');
    rulesDialog.className = 'rulesDialog';
    rulesDialog.setAttribute('aria-labelledby', 'rulesTitle');
    rulesDialog.addEventListener('close', () => document.querySelector('#rulesOpen')?.focus());
    rulesDialog.addEventListener('keydown', (event) => event.stopPropagation()); // the step's keys stay with the step
    document.body.append(rulesDialog);
  }
  drawRules(ws);
  rulesDialog.showModal();
  $('#useStop', rulesDialog).focus();
}

// ---- a word list beside its concordance

// A word that opens its concordance, or plain text with the concordance off.
export function wordButton(ws, word, inner = esc(word), chosen = '') {
  if (!corpusToolOn(ws.project, 'concordance')) return inner;
  const on = word === chosen;
  return `<button class="wordPick${on ? ' chosen' : ''}" data-uses="${esc(word)}" data-focus="uses-${esc(word)}" aria-pressed="${on}">${inner}</button>`;
}

// The two columns: the list, and the pane its concordance shows in.
export const besidePane = (list, paneKey, { wide = false, narrow = false, quoting = true, coding = false } = {}) => `<div class="wordsTwo${wide ? ' wide' : ''}${narrow ? ' narrow' : ''}"><div class="wordList" data-pane="${esc(paneKey)}" data-quoting="${quoting}" data-coding="${coding}">${list}</div><section class="kwicHost" id="kwicHost"></section></div>`;

// J and K go through the words of a list, choosing each where the pane is
// in view; Enter on a word moves into its lines.
export function wireWordList(body, ws) {
  const list = $('.wordList', body);
  const host = $('#kwicHost', body);
  if (host) mountPane(ws, host, list.dataset.pane, { quoting: list.dataset.quoting !== 'false', coding: list.dataset.coding === 'true' });
  for (const button of $$('[data-uses]', body)) {
    button.onclick = (event) => openUses(ws, button.dataset.uses, button, { intoLines: event.detail === 0 && list?.contains(button) });
  }
  if (!list) return;
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea, dialog') || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'j' && key !== 'k') return;
    const words = $$('[data-uses]', list);
    if (!words.length) return;
    const at = words.indexOf(event.target.closest?.('[data-uses]'));
    const next = words[at < 0 ? 0 : Math.max(0, Math.min(words.length - 1, at + (key === 'j' ? 1 : -1)))];
    event.preventDefault();
    next.focus();
    // Without room for the pane (phones, tablets held upright) J and K only
    // move; the word opens its lines in the panel when pressed.
    if (paneShown()) openUses(ws, next.dataset.uses, next);
  };
}

export function wireRulesLine(body, ws) {
  $('#rulesOpen', body)?.addEventListener('click', () => openRules(ws));
  // A look at the tables as written: not saved, the setting stays.
  $('#asWritten', body)?.addEventListener('click', () => { ws.asWritten = !ws.asWritten; ws.focusNext('asWritten'); ws.render(); });
  wireForms(body, ws);
}

// ---- Epic C2: keywords (keyness), the words of one group against all the others.

export function wordsView(ws, groups) {
  const target = groups.find((g) => g.key === ws.keyGroup) ?? groups[0];
  const groupOf = new Map(groups.flatMap((g) => g.students.map((id) => [id, g.key])));
  const min = ws.project.corpusTools.keyMinStudents;
  const out = leftOut(ws);
  // Round 2: keywords follow the counting rules, so “i” and “en” are not
  // listed; the sums the test uses still count every word.
  const words = typicalWords(shownTexts(ws), (id) => groupOf.get(id), target.key, { minStudents: min, head: wordHeadOf(ws) }).words.filter((w) => !out.has(w.word));
  const paneKey = `keywords:${target.key}`;
  const chosen = paneWord(paneKey);
  const picker = choicePickHtml({ label: 'Group', attr: 'key-group', focusPrefix: 'kg', items: groups.map((g) => ({ value: g.key, text: g.label, on: g === target })) });
  const small = target.students.length < SMALL_GROUP
    ? `<p class="small few">${esc(target.label)} has ${plural(target.students.length, 'student')}, under ${SMALL_GROUP}, so its keywords say little on their own.</p>` : '';
  const formsOf = new Map(wordFrequencies(shownTexts(ws), { head: wordHeadOf(ws) }).words.map((w) => [w.word, w.forms]));
  const rows = words.slice(0, shownOf(ws, 'keywords')).map((w) => `<tr><th scope="row">${wordButton(ws, w.word, esc(w.word), chosen)}${formsHtml(ws, w.word, formsOf.get(w.word))}</th>
      <td>${w.timesMore >= 100 ? 'over 100' : w.timesMore.toFixed(1)}</td><td>${w.logLikelihood.toFixed(1)}</td><td>${w.students}</td><td>${w.uses}</td></tr>`).join('');
  const table = words.length
    ? `<div class="gridWrap"><table class="keyTable"><caption>More common in ${esc(target.label)} than in the other groups, and not likely by chance${corpusToolOn(ws.project, 'concordance') ? '. Press a word for every use.' : ''}</caption>
        <thead><tr><th scope="col">Word</th><th scope="col">Times more often</th><th scope="col">Log-likelihood</th><th scope="col">Students here</th><th scope="col">Frequency here</th></tr></thead>
        <tbody>${rows}</tbody></table></div>${moreHtml(ws, 'keywords', words.length)}`
    : `<p class="small" role="status">No word is used by at least ${plural(min, 'student')} in ${esc(target.label)} and clearly more often than in the other groups.</p>`;
  const list = `${table}
    <label class="small keyMin">Leave out words used by fewer than <input class="field" type="number" min="1" max="50" id="keyMin" data-focus="keyMin" value="${min}"> students</label>`;
  return `<div class="keyWords">
    <p data-help="Keywords (keyness)" data-computer="keywords">Words much more common in this group than in the others. Each word in the group is compared with the same word in all the other groups. “Times more often” comes from the log ratio, the size of the difference. Log-likelihood (G²) says how unlikely the difference is by chance; a word is kept at 3.84 or more (p &lt; 0.05).</p>
    ${rulesLine(ws)}
    ${picker}${small}
    ${corpusToolOn(ws.project, 'concordance') ? besidePane(list, paneKey, { wide: true }) : list}
    <p data-help="What this shows and what it misses">Words, counted by the counting rules, that set a group apart. It misses ideas said in different words. A word can also look typical because of how a group writes, such as nynorsk or dialect spelling (“eg”, “ein”), or because one question was asked only in some groups. Placeholders are not counted. It needs no embedding model.</p>
  </div>`;
}

export function wireWords(body, ws) {
  bindChoicePick(body, 'key-group', (value, focus) => { ws.keyGroup = value; ws.focusNext(focus); ws.render(); });
  wireRulesLine(body, ws);
  wireWordList(body, ws);
  wireMore(body, ws);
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

// ---- Epic C3: word frequencies, uses and students side by side.

const bar = (n, most) => `<span class="useBar" style="--w:${Math.max(2, Math.round((100 * n) / most))}%" aria-hidden="true"></span>`;

// The ranked list for the Words steps: one column, a bar for uses.
function rankedList(ws, words, shown, chosen) {
  const most = words[0]?.uses ?? 1;
  const rows = shown.map((w, i) => `<tr><td class="rank">${i + 1}</td><th scope="row">${wordButton(ws, w.word, esc(w.word), chosen)}${formsHtml(ws, w.word, w.forms)}</th><td>${w.uses}</td><td class="barCell">${bar(w.uses, most)}</td><td>${w.students}</td></tr>`).join('');
  return `<div class="gridWrap"><table class="keyTable countTable rankTable"><caption class="srOnly">Frequency and students for each word, most frequent first</caption>
      <thead><tr><th scope="col"><span class="srOnly">Rank</span></th><th scope="col">Word</th><th scope="col">Frequency</th><th scope="col"><span class="srOnly">Frequency as a bar</span></th><th scope="col">Students</th></tr></thead>
      <tbody>${rows}</tbody></table></div>`;
}

// The wide table for Compare groups: uses and students in each group.
function groupTable(ws, groups, shown) {
  const groupHeads = groups.map((g) => `<th scope="col">${esc(g.label)}<small>frequency · students</small></th>`).join('');
  const rows = shown.map((w) => `<tr><th scope="row">${wordButton(ws, w.word)}${formsHtml(ws, w.word, w.forms)}</th><td>${w.uses}</td><td>${w.students}</td>
      ${groups.map((g) => { const c = w.byGroup[g.key]; return `<td>${c ? `${c.uses} · ${c.students}` : '–'}</td>`; }).join('')}</tr>`).join('');
  return `<div class="gridWrap"><table class="keyTable countTable"><caption>Frequency and students for each word, most frequent first${corpusToolOn(ws.project, 'concordance') ? '. Press a word for every use.' : ''}</caption>
      <thead><tr><th scope="col">Word</th><th scope="col">Frequency</th><th scope="col">Students</th>${groupHeads}</tr></thead>
      <tbody>${rows}</tbody></table></div>`;
}

function oneStudent(ws, texts, out) {
  const student = ws.countsStudent && ws.students().some((st) => st.id === ws.countsStudent) ? ws.countsStudent : '';
  const words = student ? wordsOfStudent(texts, student, out, wordHeadOf(ws)).slice(0, 20) : [];
  return `<div class="oneStudent"><label class="small" for="countsStudent">One student’s words</label>
    <select class="field" id="countsStudent" data-focus="countsStudent"><option value="">Choose a student</option>${ws.students().map((st) => ({ id: st.id, name: ws.personName(st.id) })).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })).map((st) => `<option value="${esc(st.id)}" ${st.id === student ? 'selected' : ''}>${esc(st.name)}</option>`).join('')}</select>
    ${student ? `<p class="small">${words.map((w) => `${esc(w.word)} (${w.uses})`).join(', ') || 'No words left after the counting rules.'}</p>` : ''}</div>`;
}

export const findForm = () => `<form class="kwicForms findWord" id="lookUp">
    <label class="small" for="lookWord">Find a word, or the start of one</label>
    <input class="field" id="lookWord" data-focus="lookWord" ${keepTyped()} autocomplete="off">
    <button class="btn small show" data-focus="lookGo">Show every use</button>
    <span class="small" role="alert" id="lookError"></span>
  </form>`;

export function wireFind(body, ws) {
  const form = $('#lookUp', body);
  if (!form) return;
  const field = $('#lookWord', body);
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!field.value.trim()) { $('#lookError', body).textContent = 'Type a word first.'; field.focus(); return; }
    openUses(ws, field.value.trim().toLocaleLowerCase('nb'), field, { intoLines: true });
  };
}

// Backlog 6.7: in summative content analysis, search terms from an earlier
// study come in where terms are chosen; the file is the codebook file
// Draft and exports saves, or any sheet called Search terms with the
// columns Search term and Word.
function termsImportHtml(ws) {
  if (ws.project.method?.id !== 'sum') return '';
  const names = [...new Set((ws.project.studiedWords ?? []).map((w) => ws.project.termName(w)))];
  const chosen = names.length ? `<span class="small">Your search terms: ${names.map(esc).join(' · ')}</span>` : '';
  return `<p class="termsImport"><label class="btn small make fileBtn">Import search terms
    <input type="file" id="termsFile" data-focus="termsFile" accept=".xlsx,.xls,.ods,.csv" class="srOnly"></label>${chosen}</p>`;
}

export function wireTermsImport(body, ws) {
  const input = $('#termsFile', body);
  if (!input) return;
  input.onchange = async () => {
    const [file] = input.files;
    if (file) ws.importSearchTerms(file.name, await file.arrayBuffer(), 'termsFile');
  };
}

// groups: [] on the Words steps, where groups stay hidden.
export function countsView(ws, groups, paneKey = 'counts') {
  const groupOf = new Map(groups.flatMap((g) => g.students.map((id) => [id, g.key])));
  const texts = shownTexts(ws);
  const out = leftOut(ws);
  const { words, counted } = wordFrequencies(texts, { stopWords: out, groupOf: (id) => groupOf.get(id) ?? null, head: wordHeadOf(ws) });
  const shown = words.slice(0, shownOf(ws, 'counts'));
  const kwic = corpusToolOn(ws.project, 'concordance');
  const more = moreHtml(ws, 'counts', words.length);
  const total = `<p class="small">${counted.toLocaleString('en-GB')} words counted, ${words.length.toLocaleString('en-GB')} different.</p>`;
  if (groups.length) {
    return `<div class="keyWords countWords">
      <p data-help="">How often each word is used, and by how many students, in all answers and in each group.</p>
      ${rulesLine(ws)}${total}${groupTable(ws, groups, shown)}${more}${oneStudent(ws, texts, out)}
      <p data-help="What this shows and what it misses" data-computer="wordCounts">Words counted by the counting rules: with all forms of a word together, “samarbeid” and “samarbeidet” are one word; a compound such as “gruppearbeid” stays a word of its own. A word means different things in different answers. Placeholders are not counted. It needs no embedding model.</p>
    </div>`;
  }
  const list = `${kwic ? findForm() : ''}${termsImportHtml(ws)}${total}${rankedList(ws, words, shown, paneWord(paneKey))}${more}${oneStudent(ws, texts, out)}`;
  return `<div class="keyWords countWords">
    ${rulesLine(ws)}
    ${kwic ? besidePane(list, paneKey, { quoting: false }) : `<div class="wordList">${list}</div>`}
    <p data-help="What this shows and what it misses" data-computer="wordCounts">Words counted by the counting rules: with all forms of a word together, “samarbeid” and “samarbeidet” are one word; a compound such as “gruppearbeid” stays a word of its own. A word means different things in different answers. Placeholders are not counted. It needs no embedding model.</p>
  </div>`;
}

export function wireCounts(body, ws) {
  wireRulesLine(body, ws);
  wireTermsImport(body, ws);
  wireFind(body, ws);
  wireWordList(body, ws);
  wireMore(body, ws);
  $('#countsStudent', body)?.addEventListener('change', (event) => { ws.countsStudent = event.target.value; ws.focusNext('countsStudent'); ws.render(); });
}
