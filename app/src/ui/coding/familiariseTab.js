// Familiarisation (round 1 design, option A): one whole interview at a
// time, every answer under its question, a memo on the interview for first
// ideas, and no codes on this screen. J opens the next interview and K the
// one before, as in every other step. Group names stay hidden.
//
// Short answers (Ane, 6 Dec 2026): when answers are short, the same step
// reads by question instead: every answer to one question on one page, in
// file order, a spread across groups, shortest first, or with similar
// answers in clusters. J and K move between questions. The choice
// follows the median answer length until the person picks one.
//
// Design round 18 (round 8, problem 4): "In clusters" folds a question's
// answers into clusters, each with its size, typical words (evidence,
// never a name) and its two most typical answers, so a question of 117
// answers fits about two screens. It is the default order where the
// method's computer help is "while reading".
import { wordHeadOf } from '../lexicon.js';
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { memoWhen } from '../memoBlock.js';
import { interviewsOf, orderInterviews, orderAnswers, clustersOf, runsOf, ORDERS, MODES } from '../../core/familiarisation.js';
import { typicalWordsOf } from '../../core/clusterWords.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { showHowItReads } from './howItReads.js';
import { medianInterviewWords } from '../../core/overview.js';
import { groupSameText } from '../../core/challenge.js';
import { readingProgress } from '../../core/familiarisation.js';
import { byLine } from '../../core/memos.js';
import { placesAccounts } from '../../core/accounts.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

const idsOf = (interview) => interview.answers.map((a) => a.id);

// Interviews worked out once per file and order.
const known = new WeakMap();
function interviews(ws) {
  let kept = known.get(ws.answers);
  if (!kept) { kept = { all: interviewsOf(ws.answers) }; known.set(ws.answers, kept); }
  const { order } = ws.project.familiarisation;
  if (kept.order !== order) { kept.order = order; kept.list = orderInterviews(kept.all, order); }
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
          <option value="${ORDERS.FILE}"${fam.order !== ORDERS.SPREAD ? ' selected' : ''}>File order</option>
          <option value="${ORDERS.SPREAD}"${fam.order === ORDERS.SPREAD ? ' selected' : ''}>A spread across groups</option>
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
    fam.open(list[to].personId, idsOf(list[to]));
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${ws.personName(list[to].personId)}, ${ws.isSurveyFile() ? 'student' : 'interview'} ${to + 1} of ${list.length}.`);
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
    try { ws.project.writeMemo({ kind: 'interview', ref: personId }, text.value, `${ws.personName(personId).toLowerCase()}'s interview`); } catch (error) {
      $('#famMemoError', body).textContent = error.message;
      text.focus();
      return;
    }
    ws.interviewDraft = null;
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
    answers.get(a.question).push({ ...a, group: Object.values(a.background ?? {}).join(' · ') });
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
  const once = (some) => groupSameText(some.map((a, index) => ({ ...a, index })), some.map((a) => a.text));
  const list = once(ordered);
  const groups = waiting ? [] : clusters ? clusterGroups(ws, answers.get(question), clusters, once) : runGroups(list, ordered);
  // A question short enough for one group is read whole when it opens.
  if (groups.length === 1 && groups[0].ids.some((id) => !fam.seen.has(id))) { fam.markSeen(groups[0].ids); ws.save(); }
  const item = (a) => `<li><span class="small">${a.same.length > 1 ? `${plural(a.same.length, 'student')}` : esc(ws.personName(a.personId))}</span><p class="quote">${markedHtml(ws, a)}</p></li>`;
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
      <p class="famCount" role="status"><b>Question ${at + 1} of ${questions.length}</b> · ${plural(ordered.length, 'answer')}${list.length < ordered.length ? `, ${plural(ordered.length - list.length, 'repeat')} shown once` : ''}${order === ORDERS.SPREAD ? ' · taking turns between groups; group names hidden' : ''}</p>
      <label class="famOrder"><span class="small">Order</span>
        <select class="field small" id="famOrder" data-focus="famOrder">
          ${opt(ORDERS.FILE, 'File order')}${opt(ORDERS.SPREAD, 'A spread across groups')}${opt(ORDERS.LENGTH, 'Shortest first')}${opt(ORDERS.SIMILAR, 'In clusters of similar answers', Boolean(ws.meaningStatus.error), 'clusters')}
        </select></label>
    </div>
    <div class="famCols">
      <article class="box famInterview" aria-labelledby="famWho">
        <h3 id="famWho" tabindex="-1" data-focus="famWho">${esc(name)}</h3>
        ${askedHtml(ws, question)}
        ${waiting ? waitingHtml(ws) : groupsHtml(ws, question, order, groups, item)}
      </article>
      ${summarises
        ? memoSectionHtml(ws, 'Summary of this question', 'In your words, without codes.', 'Summarise what the students say to this question: the main points and the range (Fereday and Muir-Cochrane 2006, stage 3). It is kept with the question and goes in the analysis table.', draft, '', 'Save summary')
        : memoSectionHtml(ws, 'First ideas about this question', 'A memo on the project, without codes.', 'It starts with the question’s name. Note the range you see: what most say, what few say, what surprises you.', draft, '')}
    </div>
  </div>`;
  const move = (to) => {
    if (to < 0 || to >= questions.length) return;
    fam.openQuestion(questions[to]);
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${questionName(ws, questions[to]) || `Question ${to + 1}`}, ${to + 1} of ${questions.length}.`);
    toTop();
  };
  $('#famBack', body).onclick = () => move(at - 1);
  $('#famNext', body).onclick = () => move(at + 1);
  wireChoices(body, ws);
  wireGroups(body, ws, question, order, groups);
  wireMemoOpen(body, ws);
  const text = $('#interviewMemo', body);
  text.oninput = () => { ws.questionDraft = { question, text: text.value }; $('#famMemoError', body).textContent = ''; };
  text.onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); $('#famWho', body).focus(); } };
  $('#famMemoForm', body).onsubmit = (event) => {
    event.preventDefault();
    if (summarises) {
      ws.project.setQuestionSummary(question, text.value, name);
      ws.questionDraft = null;
      ws.focusNext('interviewMemo');
      ws.changed();
      ws.say('Summary saved.');
      return;
    }
    if (!text.value.trim()) { $('#famMemoError', body).textContent = 'Write the memo first.'; text.focus(); return; }
    ws.project.writeMemo({ kind: 'project' }, `${name}: ${text.value.trim()}`, 'the project');
    ws.questionDraft = null;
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

// ---- groups you finish (design round 24) ----
// A question's answers come in groups: the clusters of similar answers
// (design round 18), or runs of 20 in the chosen order. One group is open
// with all its answers; the others are one line each, ticked when read.
// "Next" finishes the open group and opens the next unread one. Where a
// reader stopped is kept for when they come back.
const TYPICAL_SHOWN = 5;

// The group opened by hand, per question and order, for this visit.
const openedByHand = (ws) => (ws.famOpenGroup ??= new Map());
const handKey = (question, order) => `${order}\u0000${question}`;

// Clusters as groups: [{ name, words, items, size }].
function clusterGroups(ws, answers, clusters, once) {
  const texts = answers.map((a) => ({ text: ws.project.deid.shown(a.text, a.personId), personId: a.personId }));
  const words = typicalWordsOf(texts, clusters, { stopWords: stopWordsOf(ws.project.stopWordChanges), top: TYPICAL_SHOWN, head: wordHeadOf(ws) });
  return clusters.map((cluster, n) => ({
    name: `Cluster ${n + 1}`,
    words: (words[n] ?? []).map((w) => w.word ?? w),
    items: once(cluster.indexes.map((i) => answers[i])),
    size: cluster.indexes.length,
    ids: cluster.indexes.map((i) => answers[i].id),
  }));
}

// Runs of answers in the chosen order as groups. list: answers with the
// same text already shown once; ordered: the answers it was made from.
function runGroups(list, ordered) {
  let first = 1;
  return runsOf(list.length).map((run) => {
    const items = run.indexes.map((i) => list[i]);
    const size = items.reduce((sum, a) => sum + a.same.length, 0);
    const ids = items.flatMap((a) => a.same.map((i) => ordered[i].id));
    const group = { name: `Answers ${first}–${first + size - 1}`, words: [], items, size, ids };
    first += size;
    return group;
  });
}

// The group open now: the one opened by hand, else the first unread.
function openGroup(ws, question, order, groups, done) {
  const byHand = openedByHand(ws).get(handKey(question, order));
  if (byHand !== undefined && byHand < groups.length) return byHand;
  return groups.findIndex((_, n) => !done.has(n));
}

function groupsHtml(ws, question, order, groups, item) {
  const clustered = order === ORDERS.SIMILAR;
  const about = clustered ? `<div class="nav"><button class="btn small show" id="famHow" data-focus="famHow">How similar answers are found</button></div>` : '';
  if (groups.length < 2) return `${about}<ol class="famAnswers">${groups.flatMap((g) => g.items).map(item).join('')}</ol>`;
  const done = ws.project.familiarisation.groupsReadIn(question, order);
  const at = openGroup(ws, question, order, groups, done);
  const total = groups.reduce((sum, g) => sum + g.size, 0);
  const read = groups.reduce((sum, g, n) => sum + (done.has(n) ? g.size : 0), 0);
  const kind = clustered ? 'cluster' : 'group';
  const nextUnread = groups.some((_, n) => n !== at && !done.has(n));
  const progress = `<p class="famProgress"><b>${done.size} of ${plural(groups.length, kind)} read</b> · ${read} of ${plural(total, 'answer')}</p>
    <progress class="famDone" max="${total}" value="${read}" aria-label="Answers read">${read} of ${total}</progress>`;
  const line = (g, n) => `<button class="famGroupLine" data-fam-group="${n}" data-focus="famGroup${n}" aria-expanded="false">${done.has(n) ? '<span class="famTick" aria-label="read">✓</span> ' : ''}<b>${esc(g.name)}</b>${clustered ? ` · ${plural(g.size, 'answer')}` : ''}${g.words.length ? ` · ${g.words.slice(0, 3).map(esc).join(', ')}` : ''}</button>`;
  const open = (g, n) => `<section class="famCluster" aria-labelledby="famCl${n}">
      <h4 id="famCl${n}" tabindex="-1" data-focus="famGroup${n}">${esc(g.name)}${clustered ? ` · ${plural(g.size, 'answer')}` : ''}</h4>
      ${g.words.length ? `<p class="small">Typical words: ${g.words.map(esc).join(', ')}</p>` : ''}
      <ol class="famAnswers" data-own>${g.items.map(item).join('')}</ol>
      <div class="nav"><button class="btn go" id="famGroupDone"${done.has(n) && !nextUnread ? '' : ' data-unread'} data-group="${n}" data-focus="famGroupDone">${nextUnread ? (clustered ? 'Next cluster' : 'Next answers') : 'Mark as read'}</button></div>
    </section>`;
  // Week 3 (survey export at real size, 16 groups): the closed groups are
  // one list moved through with the arrow keys, one Tab stop and one door
  // (arrowGroups.js, screenLoad), as the codebook's folds by category; the
  // answers read are the person's data file, as in the analysis table.
  return `${about}${progress}<div class="famGroups" data-arrows role="group" aria-label="${clustered ? 'Clusters' : 'Groups of answers'}">${groups.map((g, n) => (n === at ? open(g, n) : line(g, n))).join('')}</div>`;
}

function wireGroups(body, ws, question, order, groups) {
  $('#famHow', body)?.addEventListener('click', () => showHowItReads(ws));
  for (const button of body.querySelectorAll('[data-fam-group]')) {
    button.onclick = () => {
      const n = Number(button.dataset.famGroup);
      openedByHand(ws).set(handKey(question, order), n);
      ws.focusNext(`famGroup${n}`);
      ws.changed();
    };
  }
  const finish = $('#famGroupDone', body);
  if (!finish) return;
  finish.onclick = () => {
    const fam = ws.project.familiarisation;
    const n = Number(finish.dataset.group);
    fam.finishGroup(question, order, n, groups[n]?.ids ?? []);
    openedByHand(ws).delete(handKey(question, order));
    ws.changed();
    const heading = $('.famCluster h4', body);
    if (heading) { heading.focus(); heading.scrollIntoView({ block: 'start' }); ws.say(`${heading.textContent}.`); }
    else ws.say('All answers to this question read.');
  };
}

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
