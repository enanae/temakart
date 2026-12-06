// The project overview (design round 9, direction B): the page a kept
// project opens on, and what the Overview button in the step header opens
// (design round 13, 5A): it lists the steps with how far each one is. It is built
// only from what the project already keeps, so it adds no new record:
// where you were in your steps, your last session from the audit trail,
// the memos on the project, the data as a table of students by questions
// (counts only, never interview text), and the codebook's counts. Last,
// folded, how the computer reads the answers (round 13): the one answer
// it uses as its example shows only once that section is opened.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { memoBlockHtml, memoWhen } from '../memoBlock.js';
import { lastSession, dataGrid, codebookCounts, medianInterviewWords } from '../../core/overview.js';
import { MODES } from '../../core/familiarisation.js';
import { howItReadsHtml, wireHowItReads } from './howItReads.js';
import { groupWords } from '../../core/methods.js';

const MEMOS_SHOWN = 3;
const share = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
const num = (n) => n.toLocaleString('en-GB');

function questionLabels(ws, questions) {
  return questions.map((q, i) => ({ short: `Q${i + 1}`, name: ws.corpus.questionName(q) || String(q) }));
}

// How far a step is, from counts the project already keeps; nothing for
// a step whose progress has no count.
function stepStatus(ws, step) {
  const coded = ws.project.codes.byAnswer.size;
  const total = ws.answers.length;
  if (step.tool === 'deidentify') return ws.wordsLeft ? `${plural(ws.wordsLeft, 'word')} to check` : 'all words checked';
  if (step.tool === 'familiarisation') return `${num(ws.project.readAnswers.size)} of ${num(total)} answers read`;
  if (['readCode', 'preliminaryCoding'].includes(step.tool)) return `${num(coded)} of ${num(total)} answers coded`;
  if (step.tool === 'codeCards') {
    const c = codebookCounts(ws.project);
    return c.codes ? `${plural(c.codes, 'code')}, ${num(c.undefinedCodes)} without a definition` : '';
  }
  if (step.tool === 'categories') {
    const n = ws.project.categories.categories.length;
    const g = groupWords(ws.project.method);
    return n ? plural(n, g.one, g.many) : '';
  }
  return '';
}

function stepsHtml(ws) {
  const { steps } = ws.routeNav;
  const at = ws.workStep ?? ws.routeNav.current;
  const items = steps.map((step, i) => {
    if (!step.home) return '';
    const status = stepStatus(ws, step);
    return `<li${i === at ? ' class="here"' : ''}><button class="btn small${i === at ? ' on' : ''}" data-home-step="${i}" data-focus="home-step-${i}"${i === at ? ' aria-current="step"' : ''}>${step.number ? `${step.number} ` : ''}${esc(step.label)}</button>${step.inLoop ? '<span class="loopMark" aria-hidden="true">↻</span>' : ''}${status ? `<span class="small">${esc(status)}</span>` : ''}</li>`;
  }).join('');
  return `<section class="box homeRoute" aria-labelledby="homeRouteTitle">
    <h3 id="homeRouteTitle">Your steps</h3>
    <ol class="homeRouteList">${items}</ol>
    <div id="loopBox"></div>
  </section>`;
}

function carryOnHtml(ws) {
  const { steps } = ws.routeNav;
  const step = steps[ws.workStep ?? ws.routeNav.current];
  if (!step) return '';
  const where = step.number ? `step ${step.number}: ${step.label}` : step.label;
  return `<div class="homeWhere"><p>You were at <b>${esc(where)}</b>.</p>
    <button class="btn go" id="homeCarryOn" data-focus="homeCarryOn">Carry on at ${esc(step.number ? `step ${step.number}` : step.label)}</button></div>`;
}

// What the session did, in one sentence, or nothing when it coded nothing.
function doneHtml(session) {
  const names = session.codesMade.slice(0, 5).map((c) => `“${esc(c)}”`).join(', ') + (session.codesMade.length > 5 ? ', …' : '');
  const made = session.codesMade.length ? `made ${plural(session.codesMade.length, 'code')} (${names})` : '';
  const coded = session.answersCoded ? `coded ${plural(session.answersCoded, 'answer')}` : '';
  const both = [coded, made].filter(Boolean).join(' and ');
  return both ? ` You ${both}.` : '';
}

function sessionHtml(ws) {
  const session = lastSession(ws.project.history.entries, ws.project.codingTimes.byAnswer);
  if (!session) return '';
  const length = session.minutes >= 5 ? `, about ${plural(session.minutes, 'minute')}` : '';
  return `<section class="box homeSession" aria-labelledby="homeSessionTitle">
    <h3 id="homeSessionTitle">Your last session</h3>
    <p>${esc(memoWhen(session.start))}${length}.${doneHtml(session)}</p>
    <p class="small">Last in the audit trail:</p>
    <ul class="homeSteps">${session.lastSteps.map((text) => `<li>${esc(text)}</li>`).join('')}</ul>
    <div class="nav"><button class="btn small show" id="homeTrail" data-focus="homeTrail">Audit trail</button></div>
  </section>`;
}

function memosHtml(ws) {
  const memos = ws.memosAbout({ kind: 'project' }).slice(0, MEMOS_SHOWN);
  // The hint shows until the first memo on the project; then the memos speak for themselves.
  return `<section class="box homeMemos">
    ${memos.length ? '' : '<p class="small">A memo on the project before you stop is the quickest way back in: what you were doing, and what you meant to try next.</p>'}
    ${memoBlockHtml({ kind: 'project' }, memos, ws.memoWriting, { heading: 'Memos on the project' })}
  </section>`;
}

function cellHtml(cell, label) {
  if (!cell.answers) return '<td class="gridCell none">–</td>';
  const read = share(cell.read, cell.answers);
  const coded = share(cell.coded, cell.answers);
  const words = `${label}: ${plural(cell.answers, 'answer')}, ${cell.read} read, ${cell.coded} coded`;
  return `<td class="gridCell"><button class="gridOpen" tabindex="-1" style="--readW:${read}%;--codedW:${coded}%" data-ids="${esc(cell.ids.join(' '))}" aria-label="${esc(words)}. Open an unread answer" title="${esc(words)}"></button></td>`;
}

function gridHtml(ws) {
  const coded = new Set(ws.project.codes.byAnswer.keys());
  const grid = dataGrid(ws.answers, (id) => ws.numbers.get(id), ws.project.readAnswers, coded);
  const labels = questionLabels(ws, grid.questions);
  const head = labels.map((l) => `<th scope="col" title="${esc(l.name)}">${l.short}</th>`).join('');
  const rows = grid.rows.map((row) => {
    const who = `Students ${row.from}–${row.to}`;
    return `<tr><th scope="row"><span class="srOnly">Students </span>${esc(`${row.from}–${row.to}`)}</th>${row.cells.map((cell, i) => cellHtml(cell, `${who}, ${labels[i].short}`)).join('')}</tr>`;
  }).join('');
  const total = (key) => grid.totals.map((t) => `<td>${key(t)}</td>`).join('');
  const chosen = ws.project.codingQuestion;
  const questions = grid.totals.map((t, i) => `<li><span><b>${labels[i].short}</b> ${esc(labels[i].name)} · ${plural(t.answers, 'answer')}, about ${plural(t.medianWords, 'word')} each (median)</span>
    <button class="btn small${t.question === chosen ? ' on' : ''}" data-question="${i}" data-focus="question-${i}"${t.question === chosen ? ' aria-pressed="true"' : ''}>Code ${labels[i].short} only</button></li>`).join('');
  return `<section class="box homeData" aria-labelledby="homeDataTitle">
    <h3 id="homeDataTitle">Your data</h3>
    <p class="small">Each square is up to ten students’ answers to one question. <span class="key read"></span> read, <span class="key coded"></span> coded. Choose a square to open an answer there you haven’t read; the arrow keys move between squares.</p>
    <div class="gridScroll"><table class="dataGrid">
      <thead><tr><th scope="col">Students</th>${head}</tr></thead>
      <tbody>${rows}</tbody>
      <tfoot><tr><th scope="row">Read</th>${total((t) => `${share(t.read, t.answers)}%`)}</tr>
        <tr><th scope="row">Coded</th>${total((t) => `${share(t.coded, t.answers)}%`)}</tr></tfoot>
    </table></div>
    <ul class="homeQuestions">${questions}</ul>
    ${chosen === null ? '' : '<div class="nav"><button class="btn small" id="homeAllQuestions" data-focus="homeAllQuestions">Code all questions</button></div>'}
    <div class="nav"><button class="btn small show" id="homeInterview" data-focus="homeInterview">${ws.project.familiarisation.modeFor(medianInterviewWords(ws.answers)) === MODES.QUESTION ? 'Read every answer to one question' : 'Read one whole interview'}</button></div>
  </section>`;
}

function codebookHtml(ws) {
  const c = codebookCounts(ws.project);
  if (!c.codes) return '';
  const parts = [plural(c.codes, 'code'), c.categories ? plural(c.categories, 'category', 'categories') : ''].filter(Boolean).join(' in ');
  const notes = [c.loose && c.categories ? `${plural(c.loose, 'code')} in no category yet` : '', c.undefinedCodes ? `${num(c.undefinedCodes)} without a definition` : ''].filter(Boolean);
  return `<section class="box homeCodebook" aria-labelledby="homeBookTitle">
    <h3 id="homeBookTitle">Your codebook</h3>
    <p>${esc(parts)}.${notes.length ? ` ${esc(notes.join('; '))}.` : ''}</p>
    <div class="nav"><button class="btn small show" id="homeBook" data-focus="homeBook">Review the codebook</button></div>
  </section>`;
}

// The table is one stop for Tab; the arrow keys move between squares
// (the grid pattern), so a keyboard user does not tab through 120 squares.
function wireGridKeys(body) {
  const rows = $$('.dataGrid tbody tr', body).map((tr) => $$('.gridOpen', tr));
  const all = rows.flat();
  if (!all.length) return;
  all[0].tabIndex = 0;
  const STEP = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
  $('.dataGrid', body).addEventListener('keydown', (event) => {
    const move = STEP[event.key];
    const at = rows.findIndex((r) => r.includes(event.target));
    if (!move || at < 0) return;
    const col = rows[at].indexOf(event.target);
    const row = rows[Math.max(0, Math.min(rows.length - 1, at + move[0]))];
    const next = row[Math.max(0, Math.min(row.length - 1, col + move[1]))];
    if (!next) return;
    event.preventDefault();
    for (const b of all) b.tabIndex = -1;
    next.tabIndex = 0;
    next.focus();
  });
}

export function renderHomeTab(body, ws) {
  const people = new Set(ws.answers.map((a) => a.personId)).size;
  const questions = new Set(ws.answers.map((a) => a.question)).size;
  body.innerHTML = `<div class="homePage">
    <h1 class="homeTitle" id="homeTitle" tabindex="-1" data-focus="homeTitle">Project overview</h1>
    <p class="lede">${esc(ws.fileName ?? '')}: ${plural(ws.answers.length, 'answer')} from ${plural(people, 'student')} to ${plural(questions, 'question')}. You have read ${num(ws.project.readAnswers.size)}.</p>
    ${carryOnHtml(ws)}
    <div class="homeCols">
      <div class="homeCol">${stepsHtml(ws)}${memosHtml(ws)}${codebookHtml(ws)}${sessionHtml(ws)}</div>
      <div class="homeCol">${gridHtml(ws)}${howItReadsHtml(ws)}</div>
    </div>
  </div>`;
  $('#homeCarryOn', body)?.addEventListener('click', () => ws.routeNav.open(ws.workStep ?? ws.routeNav.current, ws));
  for (const button of $$('[data-home-step]', body)) button.onclick = () => ws.routeNav.open(Number(button.dataset.homeStep), ws);
  $('#homeTrail', body)?.addEventListener('click', () => ws.projectBar.open('history'));
  $('#homeBook', body)?.addEventListener('click', () => ws.openStepWithTab('codebook'));
  wireGridKeys(body);
  wireHowItReads(body, ws);
  const values = [...new Set(ws.answers.map((a) => a.question))];
  const codeQuestion = (question) => { ws.openStepWithTab('code'); ws.codeQuestion(question); };
  for (const button of $$('[data-question]', body)) button.onclick = () => codeQuestion(values[Number(button.dataset.question)]);
  $('#homeAllQuestions', body)?.addEventListener('click', () => codeQuestion(null));
  $('#homeInterview', body)?.addEventListener('click', () => ws.openStepWithTab('familiarise'));
  for (const button of $$('.gridOpen', body)) {
    button.onclick = () => {
      const ids = button.dataset.ids.split(' ');
      const id = ids.find((x) => !ws.project.readAnswers.has(x)) ?? ids[0];
      ws.go(ws.indexById.get(id));
    };
  }
}
