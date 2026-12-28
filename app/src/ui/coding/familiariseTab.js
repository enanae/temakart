// Familiarisation (round 1 design, option A): one whole interview at a
// time, every answer under its question, a memo on the interview for first
// ideas, and no codes on this screen. J opens the next interview and K the
// one before, as in every other step. Group names stay hidden.
//
// Short answers (Ane, 6 Dec 2026): when answers are short, the same step
// reads by question instead: every answer to one question on one page, in
// random order, file order, a spread across groups, shortest first, or with similar
// answers in clusters. J and K move between questions. The choice
// follows the median answer length until the person picks one.
//
// Design round 18 (round 8, problem 4): "In clusters" folds a question's
// answers into clusters, each with its size, typical words (evidence,
// never a name) and its two most typical answers, so a question of 117
// answers fits about two screens. It is the default order where the
// method's computer help is "while reading".
import { writeInterviewMemo, writeQuestionMemo } from './readingMemo.js';
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { memoWhen } from '../memoBlock.js';
import { interviewsOf, orderInterviews, orderAnswers, clustersOf, ORDERS, MODES } from '../../core/familiarisation.js';
import { clusterGroups, runGroups, groupsHtml, wireGroups } from './readingGroups.js';
import { whatWasAskedHtml, wireWhatWasAsked } from './whatWasAsked.js';
import { medianInterviewWords } from '../../core/overview.js';
import { groupSameText } from '../../core/challenge.js';
import { readingProgress } from '../../core/familiarisation.js';
import { byLine } from '../../core/memos.js';
import { placesAccounts } from '../../core/accounts.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

const idsOf = (interview) => interview.answers.map((a) => a.id);

const studentOrder = (ws) => ws.project.familiarisation.orderOfStudents(ws.isSurveyFile());

// Interviews worked out once per file and order.
const known = new WeakMap();
function interviews(ws) {
  let kept = known.get(ws.answers);
  if (!kept) { kept = { all: interviewsOf(ws.answers) }; known.set(ws.answers, kept); }
  const order = studentOrder(ws);
  if (kept.order !== order) { kept.order = order; kept.list = orderInterviews(kept.all, order, (personId) => Number(ws.numbers.get(personId))); }
  return kept.list;
}

function questionName(ws, question) {
  const name = ws.corpus.questionName(question);
  return name ? name.charAt(0).toLocaleUpperCase() + name.slice(1) : '';
}

// The question over an answer: its name, and what was asked in the file's
// own words when the file has them (plan 5, week 3).
function questionHead(ws, question) {
  const name = questionName(ws, question);
  return `${name ? `<h4>${esc(name)}</h4>` : ''}${askedHtml(ws, question)}`;
}

function askedHtml(ws, question) {
  const wording = ws.corpus.questionWording(question);
  return wording ? `<p class="asked">${esc(wording)}</p>` : '';
}

// Round 16 cause A, problem 4: survey answers are a student's answers, not an interview.
const modeChoice = (ws, mode) => `<label class="famOrder"><span class="small">Read</span>
  <select class="field small" id="famMode" data-focus="famMode">
    <option value="${MODES.INTERVIEW}"${mode === MODES.INTERVIEW ? ' selected' : ''}>${ws.isSurveyFile() ? 'All of one student’s answers at a time' : 'One whole interview at a time'}</option>
    <option value="${MODES.QUESTION}"${mode === MODES.QUESTION ? ' selected' : ''}>Every answer to one question</option>
  </select></label>`;

export function renderFamiliariseTab(body, ws) {
  const fam = ws.project.familiarisation;
  if (fam.modeFor(medianInterviewWords(ws.answers)) === MODES.QUESTION) { renderByQuestion(body, ws); return; }
  // Design round 42: while there is a first sample, only its students.
  const list = interviews(ws).filter((iv) => ws.inSample(iv.personId));
  let at = list.findIndex((iv) => iv.personId === fam.current);
  if (at < 0) { at = 0; fam.open(list[0].personId, idsOf(list[0])); ws.save(); }
  const interview = list[at];
  // Design round 59: survey answers are a student's answers, not an interview.
  const who = ws.isSurveyFile() ? 'student' : 'interview';
  const memos = ws.project.memos.about('interview', interview.personId);
  const draft = ws.interviewDraft?.personId === interview.personId ? ws.interviewDraft.text : '';
  body.innerHTML = `<div class="famStep">
    <div class="famBar">
      <div class="nav moveBar">
        <button class="btn back" id="famBack" data-focus="famBack" aria-keyshortcuts="K"${at ? '' : ' disabled'}><span aria-hidden="true">←</span> Back ${key('K')}</button>
        <button class="btn go" id="famNext" data-focus="famNext" aria-keyshortcuts="J"${at < list.length - 1 ? '' : ' disabled'}>Next ${who} ${key('J')}</button>
      </div>
      ${modeChoice(ws, MODES.INTERVIEW)}
      <p class="famCount" role="status"><b>${who === 'student' ? 'Student' : 'Interview'} ${at + 1} of ${list.length}</b>${readElsewhere(at, readingProgress(fam, ws.sampleAnswers(), MODES.INTERVIEW, ws.project.readIds()).done)}${fam.order === ORDERS.SPREAD ? ' · taking turns between groups; group names stay hidden' : ''}</p>
      <label class="famOrder"><span class="small">Order</span>
        <select class="field small" id="famOrder" data-focus="famOrder">
          ${[[ORDERS.FILE, 'File order'], [ORDERS.RANDOM, 'Random order'], [ORDERS.SPREAD, 'A spread across groups']].map(([value, label]) => `<option value="${value}"${studentOrder(ws) === value ? ' selected' : ''}>${label}</option>`).join('')}
        </select></label>
    </div>
    <div class="famCols">
      <article class="box famInterview" aria-labelledby="famWho" tabindex="0">
        <h3 id="famWho" tabindex="-1" data-focus="famWho">${esc(ws.personName(interview.personId))} · ${plural(interview.answers.length, 'answer')}</h3>
        ${interview.answers.map((answer) => `<section class="famAnswer">${questionHead(ws, answer.question)}<p class="quote">${markedHtml(ws, answer)}</p></section>`).join('')}
      </article>
      ${memoSectionHtml(ws, ...interviewMemoWords(ws.project.method, ws.isSurveyFile()), draft, memos.length ? `<ul class="memoList">${memos.map((m) => `<li><span class="small">${esc(memoWhen(m.at))}${esc(byLine(m))}</span><p>${esc(m.text)}</p></li>`).join('')}</ul>` : '')}
    </div>
  </div>`;
  wire(body, ws, list, at);
}

// Design round 28 (round 11, problem 5): a reading step opens on the
// answers. On a narrow screen the memo is one "Write a memo" button above
// them, as in the coding steps, and its box opens when pressed (or when a
// draft is waiting); on a wide screen it stays open beside the answers.
function memoSectionHtml(ws, title, help, more, draft, list, save = 'Save memo') {
  const open = Boolean(ws.famMemoOpen || draft);
  return `<section class="box famMemo${open ? ' open' : ''}" aria-labelledby="famMemoTitle">
        <div class="famMemoHead"><button class="btn small make" id="famMemoOpen" data-focus="famMemoOpen" aria-expanded="${open}" aria-controls="famMemoForm" aria-keyshortcuts="W">Write a memo <kbd class="keyHint" aria-hidden="true">W</kbd></button></div>
        <h3 id="famMemoTitle">${title}</h3>
        <p class="small" id="famMemoHelp">${help}</p>
        <p data-help="Memo">${more}</p>
        <form id="famMemoForm" class="memoFormStep">
          <label class="srOnly" for="interviewMemo">${title}</label>
          <textarea class="field" id="interviewMemo" data-focus="interviewMemo" rows="5" aria-describedby="famMemoHelp">${esc(draft)}</textarea>
          <div class="nav"><button class="btn make" type="submit" data-focus="famMemoSave">${save}</button></div>
          <p class="formError" id="famMemoError" role="alert"></p>
        </form>
        ${list}
      </section>`;
}

// What the screen reader hears before the name of the next one.
function saveBeforeMove(ws) {
  return ws.saveReadingMemo() ? 'Memo saved. ' : '';
}

function wireMemoOpen(body, ws) {
  const open = $('#famMemoOpen', body);
  if (!open) return;
  open.onclick = () => {
    ws.famMemoOpen = true;
    $('.famMemo', body).classList.add('open');
    open.setAttribute('aria-expanded', 'true');
    $('#interviewMemo', body).focus();
  };
}

// Stillness (8 Dec): the next interview starts at its top, but the page
// moves only when the step's top has scrolled out of the window, so Next
// and Back stay under the pointer.
function toTop() {
  const step = $('.famStep');
  if (step && step.getBoundingClientRect().top < 0) step.scrollIntoView({ block: 'start' });
  const text = $('.famInterview');
  if (text) text.scrollTop = 0;
}

function wire(body, ws, list, at) {
  const fam = ws.project.familiarisation;
  const move = (to) => {
    if (to < 0 || to >= list.length) return;
    const saved = saveBeforeMove(ws);
    fam.open(list[to].personId, idsOf(list[to]));
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${saved}${ws.personName(list[to].personId)}, ${ws.isSurveyFile() ? 'student' : 'interview'} ${to + 1} of ${list.length}.`);
    toTop();
  };
  $('#famBack', body).onclick = () => move(at - 1);
  $('#famNext', body).onclick = () => move(at + 1);
  wireChoices(body, ws);
  wireMemoOpen(body, ws);
  const personId = list[at].personId;
  const text = $('#interviewMemo', body);
  text.oninput = () => { ws.interviewDraft = { personId, text: text.value }; $('#famMemoError', body).textContent = ''; };
  text.onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); $('#famWho', body).focus(); } };
  $('#famMemoForm', body).onsubmit = (event) => {
    event.preventDefault();
    try { writeInterviewMemo(ws, { personId, text: text.value }); } catch (error) {
      $('#famMemoError', body).textContent = error.message;
      text.focus();
      return;
    }
    ws.focusNext('interviewMemo');
    ws.changed();
    ws.say('Memo saved.');
  };
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    if ((k === 'j' || k === 'k') && event.repeat) { event.preventDefault(); return; } // design round 64: one per press
    if (k === 'j') { event.preventDefault(); move(at + 1); }
    else if (k === 'k') { event.preventDefault(); move(at - 1); }
  };
}

function wireChoices(body, ws) {
  $('#famOrder', body).onchange = (event) => {
    ws.project.setFamiliarisationOrder(event.target.value);
    ws.focusNext('famOrder');
    ws.changed();
  };
  $('#famMode', body).onchange = (event) => {
    ws.project.setFamiliarisationMode(event.target.value);
    ws.focusNext('famMode');
    ws.changed();
  };
}

// How many are read, only where the place in the list does not say it
// already: "Student 1 of 200 · 1 read" read as done on opening.
const readElsewhere = (at, done) => (done > at + 1 ? ` · ${done} read` : '');

// ---- reading by question ----
function byQuestion(ws) {
  const questions = [];
  const answers = new Map();
  for (const a of ws.sampleAnswers()) {
    if (!answers.has(a.question)) { answers.set(a.question, []); questions.push(a.question); }
    answers.get(a.question).push({ ...a, number: Number(ws.numbers.get(a.personId)), group: Object.values(a.background ?? {}).join(' · ') });
  }
  return { questions, answers };
}

function renderByQuestion(body, ws) {
  const fam = ws.project.familiarisation;
  const { questions, answers } = byQuestion(ws);
  let at = questions.indexOf(fam.question);
  if (at < 0) { at = 0; fam.openQuestion(questions[0]); ws.save(); }
  const question = questions[at];
  const ready = ws.hasMeaning;
  const chosen = fam.orderIn(ws.project.help);
  const vectorOf = (id) => (ready ? ws.vectors[ws.indexById.get(id)] : null);
  const clusters = chosen === ORDERS.SIMILAR ? clustersOf(answers.get(question), vectorOf) : null;
  // Round 9, problem 1: the page never re-orders itself under a reader.
  // While the computer is still reading, clusters wait in place (the same
  // progress line as the coding screen) instead of showing the list in
  // file order and then turning into clusters. A question too short for
  // clusters, or a model that failed, reads in file order.
  const waiting = chosen === ORDERS.SIMILAR && !ready && !ws.meaningStatus.error;
  const order = chosen === ORDERS.SIMILAR && !clusters && !waiting ? ORDERS.FILE : chosen;
  const ordered = clusters || waiting ? answers.get(question) : orderAnswers(answers.get(question), order, vectorOf);
  // The same short answer from many students ("None") shows once, with who wrote it.
  const once = (some) => groupSameText(some.map((a, index) => ({ ...a, index })), some.map((a) => a.text)).map((a) => ({ ...a, ids: a.same.map((i) => some[i].id) }));
  const list = once(ordered);
  const reading = { question, order, groups: waiting ? [] : clusters ? clusterGroups(ws, answers.get(question), clusters, once) : runGroups(list) };
  const item = (a) => `<span class="small">${a.same.length > 1 ? `${plural(a.same.length, 'student')}` : esc(ws.personName(a.personId))}</span><p class="quote">${markedHtml(ws, a)}</p>`;
  const name = questionName(ws, question) || `Question ${at + 1}`;
  // Design round 57: Fereday and Muir-Cochrane (2006) summarise each
  // question; the summary is kept on the question and opens filled in.
  const summarises = summarisesQuestions(ws.project.method);
  const draft = ws.questionDraft?.question === question ? ws.questionDraft.text : summarises ? ws.project.questionSummary(question) : '';
  // computer: the tool an order comes from, named in Help while it can be chosen.
  const opt = (value, label, disabled = false, computer = null) => `<option value="${value}"${order === value ? ' selected' : ''}${disabled ? ' disabled' : ''}${computer && !disabled ? ` data-computer="${computer}"` : ''}>${label}</option>`;
  body.innerHTML = `<div class="famStep">
    <div class="famBar">
      <div class="nav moveBar">
        <button class="btn back" id="famBack" data-focus="famBack" aria-keyshortcuts="K"${at ? '' : ' disabled'}><span aria-hidden="true">←</span> Back ${key('K')}</button>
        <button class="btn go" id="famNext" data-focus="famNext" aria-keyshortcuts="J"${at < questions.length - 1 ? '' : ' disabled'}>Next question ${key('J')}</button>
      </div>
      ${modeChoice(ws, MODES.QUESTION)}
      <label class="famOrder"><span class="small">Order</span>
        <select class="field small" id="famOrder" data-focus="famOrder">
          ${opt(ORDERS.RANDOM, 'Random order')}${opt(ORDERS.FILE, 'File order')}${opt(ORDERS.SPREAD, 'A spread across groups')}${opt(ORDERS.LENGTH, 'Shortest first')}${opt(ORDERS.SIMILAR, 'In clusters of similar answers', Boolean(ws.meaningStatus.error), 'clusters')}
        </select></label>
    </div>
    <p data-help="Order">Random order is drawn once and stays the same every time you come back. A file is often sorted by group or by date, and then its first answers come from the same few groups. The student numbers follow the random order.</p>
    <p data-help="What is counted">An answer counts as shown once all of it has been on the screen. Only you know whether you read it.</p>
    <div class="famCols">
      <article class="box famInterview byQuestion" aria-labelledby="famWho">
        <div class="famHead"><h3 id="famWho" tabindex="-1" data-focus="famWho">${esc(ws.corpus.questionWording(question) || name)}</h3>
          <p class="famCount small" role="status">${[...(ws.corpus.questionWording(question) ? [name] : []), `Question ${at + 1} of ${questions.length}`, list.length < ordered.length ? `${plural(ordered.length - list.length, 'repeat')} shown once` : '', order === ORDERS.SPREAD ? 'taking turns between groups; group names hidden' : '', order === ORDERS.RANDOM ? 'students numbered at random' : ''].filter(Boolean).join(' · ')}</p>${whatWasAskedHtml(ws, question)}</div>
        ${waiting ? waitingHtml(ws) : groupsHtml(ws, reading, item)}
      </article>
      ${summarises
        ? memoSectionHtml(ws, 'Summary of this question', 'In your words, without codes.', 'Summarise what the students say to this question: the main points and the range (Fereday and Muir-Cochrane 2006, stage 3). It is kept with the question and goes in the analysis table.', draft, '', 'Save summary')
        : memoSectionHtml(ws, 'First ideas about this question', 'A memo on the project, without codes.', 'It starts with the question’s name. Note the range you see: what most say, what few say, what surprises you.', draft, '')}
    </div>
  </div>`;
  const move = (to) => {
    if (to < 0 || to >= questions.length) return;
    const saved = saveBeforeMove(ws);
    fam.openQuestion(questions[to]);
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${saved}${questionName(ws, questions[to]) || `Question ${to + 1}`}, ${to + 1} of ${questions.length}.`);
    toTop();
  };
  $('#famBack', body).onclick = () => move(at - 1);
  $('#famNext', body).onclick = () => move(at + 1);
  wireChoices(body, ws);
  wireWhatWasAsked(body, ws, question);
  wireGroups(body, ws, reading);
  wireMemoOpen(body, ws);
  const text = $('#interviewMemo', body);
  text.oninput = () => { ws.questionDraft = { question, text: text.value, name, summary: summarises }; $('#famMemoError', body).textContent = ''; };
  text.onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); $('#famWho', body).focus(); } };
  $('#famMemoForm', body).onsubmit = (event) => {
    event.preventDefault();
    if (summarises) {
      writeQuestionMemo(ws, { question, text: text.value, name, summary: true });
      ws.focusNext('interviewMemo');
      ws.changed();
      ws.say('Summary saved.');
      return;
    }
    if (!text.value.trim()) { $('#famMemoError', body).textContent = 'Write the memo first.'; text.focus(); return; }
    writeQuestionMemo(ws, { question, text: text.value, name });
    ws.focusNext('interviewMemo');
    ws.changed();
    ws.say('Memo saved on the project.');
  };
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    if ((k === 'j' || k === 'k') && event.repeat) { event.preventDefault(); return; } // design round 64: one per press
    if (k === 'j') { event.preventDefault(); move(at + 1); }
    else if (k === 'k') { event.preventDefault(); move(at - 1); }
  };
}

// While the computer reads: where the clusters will be, its progress line,
// and the way to read now (the Order menu above).
const waitingHtml = (ws) => `<div class="famWaiting">${ws.meaningStatus.slot()}
  <p class="small">The answers show here in clusters when it is done. To read them now, choose another order above.</p></div>`;

// Design round 57: kinds that summarise each question (Fereday and
// Muir-Cochrane 2006, stage 3, per focus-group question).
const summarisesQuestions = (method) => method?.id === 'hyb';

// Method review H9: Fereday and Muir-Cochrane (2006) summarise each
// participant's data; elsewhere this memo holds first ideas.
// Round 16 cause A: on a survey file the memo is about a student, as the reader says.
function interviewMemoWords(method, survey = false) {
  return method?.id === 'hyb'
    ? ['Summary of this student', 'A memo, without codes.', 'Summarise what this student says, in your words.']
    : [survey ? 'First ideas about this student' : 'First ideas about this interview', 'A memo, without codes.', placesAccounts(method) ? 'Note what strikes you about this account as a whole.' : 'Note what strikes you; coding comes in a later step.'];
}
