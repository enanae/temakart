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
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { memoWhen } from '../memoBlock.js';
import { interviewsOf, orderInterviews, orderAnswers, clustersOf, ORDERS, MODES } from '../../core/familiarisation.js';
import { typicalWordsOf } from '../../core/clusterWords.js';
import { stopWordsOf } from '../../core/wordCounts.js';
import { openHowItReadsNext } from './howItReads.js';
import { medianInterviewWords } from '../../core/overview.js';
import { groupSameText } from '../../core/challenge.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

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

const modeChoice = (mode) => `<label class="famOrder"><span class="small">Read</span>
  <select class="field small" id="famMode" data-focus="famMode">
    <option value="${MODES.INTERVIEW}"${mode === MODES.INTERVIEW ? ' selected' : ''}>One whole interview at a time</option>
    <option value="${MODES.QUESTION}"${mode === MODES.QUESTION ? ' selected' : ''}>Every answer to one question</option>
  </select></label>`;

export function renderFamiliariseTab(body, ws) {
  const fam = ws.project.familiarisation;
  if (fam.modeFor(medianInterviewWords(ws.answers)) === MODES.QUESTION) { renderByQuestion(body, ws); return; }
  const list = interviews(ws);
  let at = list.findIndex((iv) => iv.personId === fam.current);
  if (at < 0) { at = 0; fam.open(list[0].personId); ws.save(); }
  const interview = list[at];
  const memos = ws.project.memos.about('interview', interview.personId);
  const draft = ws.interviewDraft?.personId === interview.personId ? ws.interviewDraft.text : '';
  body.innerHTML = `<div class="famStep">
    <div class="famBar">
      <div class="nav moveBar">
        <button class="btn back" id="famBack" data-focus="famBack" aria-keyshortcuts="K"${at ? '' : ' disabled'}><span aria-hidden="true">←</span> Back ${key('K')}</button>
        <button class="btn go" id="famNext" data-focus="famNext" aria-keyshortcuts="J"${at < list.length - 1 ? '' : ' disabled'}>Next interview ${key('J')}</button>
      </div>
      ${modeChoice(MODES.INTERVIEW)}
      <p class="famCount" role="status"><b>Interview ${at + 1} of ${list.length}</b> · ${fam.read.size} read${fam.order === ORDERS.SPREAD ? ' · taking turns between groups; group names stay hidden' : ''}</p>
      <label class="famOrder"><span class="small">Order</span>
        <select class="field small" id="famOrder" data-focus="famOrder">
          <option value="${ORDERS.FILE}"${fam.order !== ORDERS.SPREAD ? ' selected' : ''}>File order</option>
          <option value="${ORDERS.SPREAD}"${fam.order === ORDERS.SPREAD ? ' selected' : ''}>A spread across groups</option>
        </select></label>
    </div>
    <div class="famCols">
      <article class="box famInterview" aria-labelledby="famWho">
        <h3 id="famWho" tabindex="-1" data-focus="famWho">${esc(ws.personName(interview.personId))} · ${plural(interview.answers.length, 'answer')}</h3>
        ${interview.answers.map((answer) => `<section class="famAnswer">${questionName(ws, answer.question) ? `<h4>${esc(questionName(ws, answer.question))}</h4>` : ''}<p class="quote">${markedHtml(ws, answer)}</p></section>`).join('')}
      </article>
      <section class="box famMemo" aria-labelledby="famMemoTitle">
        <h3 id="famMemoTitle">First ideas about this interview</h3>
        <p class="small" id="famMemoHelp">A memo, without codes.</p>
        <p data-help="Memo">Note what strikes you; coding comes in a later step.</p>
        <form id="famMemoForm" class="memoFormStep">
          <label class="srOnly" for="interviewMemo">First ideas about this interview</label>
          <textarea class="field" id="interviewMemo" data-focus="interviewMemo" rows="5" aria-describedby="famMemoHelp">${esc(draft)}</textarea>
          <p class="formError" id="famMemoError" role="alert"></p>
          <div class="nav"><button class="btn make" type="submit" data-focus="famMemoSave">Save memo</button></div>
        </form>
        ${memos.length ? `<ul class="memoList">${memos.map((m) => `<li><span class="small">${esc(memoWhen(m.at))}</span><p>${esc(m.text)}</p></li>`).join('')}</ul>` : ''}
      </section>
    </div>
  </div>`;
  wire(body, ws, list, at);
}

function wire(body, ws, list, at) {
  const fam = ws.project.familiarisation;
  const move = (to) => {
    if (to < 0 || to >= list.length) return;
    fam.open(list[to].personId);
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${ws.personName(list[to].personId)}, interview ${to + 1} of ${list.length}.`);
    $('.famStep')?.scrollIntoView({ block: 'start' });
  };
  $('#famBack', body).onclick = () => move(at - 1);
  $('#famNext', body).onclick = () => move(at + 1);
  wireChoices(body, ws);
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

// ---- reading by question ----
function byQuestion(ws) {
  const questions = [];
  const answers = new Map();
  for (const a of ws.answers) {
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
  const item = (a) => `<li><span class="small">${a.same.length > 1 ? `${plural(a.same.length, 'student')}` : esc(ws.personName(a.personId))}</span><p class="quote">${markedHtml(ws, a)}</p></li>`;
  const name = questionName(ws, question) || `Question ${at + 1}`;
  const draft = ws.questionDraft?.question === question ? ws.questionDraft.text : '';
  const opt = (value, label, disabled = false) => `<option value="${value}"${order === value ? ' selected' : ''}${disabled ? ' disabled' : ''}>${label}</option>`;
  body.innerHTML = `<div class="famStep">
    <div class="famBar">
      <div class="nav moveBar">
        <button class="btn back" id="famBack" data-focus="famBack" aria-keyshortcuts="K"${at ? '' : ' disabled'}><span aria-hidden="true">←</span> Back ${key('K')}</button>
        <button class="btn go" id="famNext" data-focus="famNext" aria-keyshortcuts="J"${at < questions.length - 1 ? '' : ' disabled'}>Next question ${key('J')}</button>
      </div>
      ${modeChoice(MODES.QUESTION)}
      <p class="famCount" role="status"><b>Question ${at + 1} of ${questions.length}</b> · ${plural(ordered.length, 'answer')}${list.length < ordered.length ? `, ${plural(ordered.length - list.length, 'repeat')} shown once` : ''}${order === ORDERS.SPREAD ? ' · taking turns between groups; group names hidden' : ''}</p>
      <label class="famOrder"><span class="small">Order</span>
        <select class="field small" id="famOrder" data-focus="famOrder">
          ${opt(ORDERS.FILE, 'File order')}${opt(ORDERS.SPREAD, 'A spread across groups')}${opt(ORDERS.LENGTH, 'Shortest first')}${opt(ORDERS.SIMILAR, 'In clusters of similar answers', Boolean(ws.meaningStatus.error))}
        </select></label>
    </div>
    <div class="famCols">
      <article class="box famInterview" aria-labelledby="famWho">
        <h3 id="famWho" tabindex="-1" data-focus="famWho">${esc(name)}</h3>
        ${waiting ? waitingHtml(ws) : clusters ? clustersHtml(ws, question, answers.get(question), clusters, once, item) : `<ol class="famAnswers">${list.map(item).join('')}</ol>`}
      </article>
      <section class="box famMemo" aria-labelledby="famMemoTitle">
        <h3 id="famMemoTitle">First ideas about this question</h3>
        <p class="small" id="famMemoHelp">A memo on the project, without codes.</p>
        <p data-help="Memo">It starts with the question’s name. Note the range you see: what most say, what few say, what surprises you.</p>
        <form id="famMemoForm" class="memoFormStep">
          <label class="srOnly" for="interviewMemo">First ideas about this question</label>
          <textarea class="field" id="interviewMemo" data-focus="interviewMemo" rows="5" aria-describedby="famMemoHelp">${esc(draft)}</textarea>
          <p class="formError" id="famMemoError" role="alert"></p>
          <div class="nav"><button class="btn make" type="submit" data-focus="famMemoSave">Save memo</button></div>
        </form>
      </section>
    </div>
  </div>`;
  const move = (to) => {
    if (to < 0 || to >= questions.length) return;
    fam.openQuestion(questions[to]);
    ws.focusNext('famWho');
    ws.changed();
    ws.say(`${questionName(ws, questions[to]) || `Question ${to + 1}`}, ${to + 1} of ${questions.length}.`);
    $('.famStep')?.scrollIntoView({ block: 'start' });
  };
  $('#famBack', body).onclick = () => move(at - 1);
  $('#famNext', body).onclick = () => move(at + 1);
  wireChoices(body, ws);
  wireClusters(body, ws);
  const text = $('#interviewMemo', body);
  text.oninput = () => { ws.questionDraft = { question, text: text.value }; $('#famMemoError', body).textContent = ''; };
  text.onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); $('#famWho', body).focus(); } };
  $('#famMemoForm', body).onsubmit = (event) => {
    event.preventDefault();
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
    if (k === 'j') { event.preventDefault(); move(at + 1); }
    else if (k === 'k') { event.preventDefault(); move(at - 1); }
  };
}

// While the computer reads: where the clusters will be, its progress line,
// and the way to read now (the Order menu above).
const waitingHtml = (ws) => `<div class="famWaiting">${ws.meaningStatus.slot()}
  <p class="small">The answers show here in clusters when it is done. To read them now, choose another order above.</p></div>`;

// ---- clusters (design round 18) ----
const SHOWN_FIRST = 2; // the most typical answers shown while a cluster is folded
const TYPICAL_SHOWN = 5;

// Clusters opened with "Show all", per question, for this visit.
const opened = (ws) => (ws.famOpened ??= new Set());
const clusterKey = (question, n) => `${question}\u0000${n}`;

function clustersHtml(ws, question, answers, clusters, once, item) {
  const items = answers.map((a) => ({ text: ws.project.deid.shown(a.text, a.personId), personId: a.personId }));
  const words = typicalWordsOf(items, clusters, { stopWords: stopWordsOf(ws.project.stopWordChanges), top: TYPICAL_SHOWN });
  const folded = clusters.filter((_, n) => !opened(ws).has(clusterKey(question, n))).length;
  return `<p data-help="Clusters">Clusters are made by the computer from the embedding model, for an overview before coding; they are not codes or themes. Most typical answers come first in each.</p>
    <p class="small famClusterNote" id="famClusterNote">${plural(clusters.length, 'cluster')}, most typical answers first.${folded ? ` ${folded} of ${clusters.length} collapsed.` : ''}</p>
    <div class="nav"><button class="btn small show" id="famHow" data-focus="famHow">How the computer reads</button></div>
    ${clusters.map((cluster, n) => {
      const all = cluster.indexes.map((i) => answers[i]);
      const open = opened(ws).has(clusterKey(question, n));
      const shown = once(open ? all : all.slice(0, SHOWN_FIRST));
      const left = all.length - (open ? all.length : Math.min(SHOWN_FIRST, all.length));
      return `<section class="famCluster" aria-labelledby="famCl${n}">
        <h4 id="famCl${n}">Cluster ${n + 1} · ${plural(all.length, 'answer')}</h4>
        ${words[n]?.length ? `<p class="small">Typical words: ${words[n].map((w) => esc(w.word ?? w)).join(', ')}</p>` : ''}
        <ol class="famAnswers">${shown.map(item).join('')}</ol>
        ${all.length > SHOWN_FIRST ? `<button class="btn small" data-fam-cluster="${n}" data-focus="famCluster${n}" aria-expanded="${open}">${open ? 'Show the most typical only' : `Show all ${all.length} (${left} more)`}</button>` : ''}
      </section>`;
    }).join('')}`;
}

function wireClusters(body, ws) {
  $('#famHow', body)?.addEventListener('click', () => { openHowItReadsNext(); ws.showTab('home', 'howReads'); });
  for (const button of body.querySelectorAll('[data-fam-cluster]')) {
    button.onclick = () => {
      const key = clusterKey(ws.project.familiarisation.question, Number(button.dataset.famCluster));
      if (opened(ws).has(key)) opened(ws).delete(key); else opened(ws).add(key);
      ws.focusNext(button.dataset.focus);
      ws.changed();
    };
  }
}
