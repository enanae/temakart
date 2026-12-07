// The project overview (design round 9, direction B): the page a kept
// project opens on, and what the Overview button in the step header opens
// (design round 13, 5A): it lists the steps with how far each one is. It is built
// only from what the project already keeps, so it adds no new record:
// where you were in your steps and your last session from the audit trail
// (one box, design round 17), the newest memo on the project, the data as
// a table of students by questions (counts only, never interview text),
// with the step list carrying the codebook's counts. Last,
// folded, how the computer reads the answers (round 13): the one answer
// it uses as its example shows only once that section is opened.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { titleWithHelpHtml, fillHelp } from '../help.js';
import { memoBlockHtml, memoWhen } from '../memoBlock.js';
import { lastSession, dataGrid, gridBand, codebookCounts, medianInterviewWords } from '../../core/overview.js';
import { MODES } from '../../core/familiarisation.js';
import { howItReadsHtml, wireHowItReads } from './howItReads.js';
import { groupWords } from '../../core/methods.js';
import { routeLineHtml } from '../routeLine.js';

const MEMOS_SHOWN = 1;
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
  if (['readCode', 'preliminaryCoding'].includes(step.tool)) {
    // Design round 17: no codebook box, so a route without a Codebook step
    // gives the number of codes here.
    const codes = ws.keepsCodebook() ? 0 : codebookCounts(ws.project).codes;
    return `${num(coded)} of ${num(total)} answers coded${codes ? `, ${plural(codes, 'code')}` : ''}`;
  }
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

// A thin bar under a step whose progress is a share of the answers.
function stepShare(ws, step) {
  const total = ws.answers.length;
  if (!total) return null;
  if (step.tool === 'familiarisation') return { share: share(ws.project.readAnswers.size, total), kind: 'read' };
  if (['readCode', 'preliminaryCoding'].includes(step.tool)) return { share: share(ws.project.codes.byAnswer.size, total), kind: 'coded' };
  return null;
}

// Design round 27: the steps are the route line, as in the Method panel
// and on the method page; each stop is the button that opens the step,
// with how far it is beside it.
function stepsHtml(ws) {
  const { steps } = ws.routeNav;
  const at = ws.workStep ?? ws.routeNav.current;
  const shown = steps.map((step, i) => ({ step, i })).filter(({ step }) => step.home);
  const stops = shown.map(({ step }) => ({ step, tool: step.tool, name: step.label, switchable: false, chips: [] }));
  const button = (stop, k) => {
    const { i } = shown[k];
    return `<button class="btn small${i === at ? ' on' : ''}" data-home-step="${i}" data-focus="home-step-${i}"${i === at ? ' aria-current="step"' : ''}><span class="srOnly">${stop.step.number ?? ''} </span>${esc(stop.name)}</button>`;
  };
  const inner = (stop) => {
    const status = stepStatus(ws, stop.step);
    const bar = stepShare(ws, stop.step);
    return `${stop.step.inLoop ? '<span class="loopMark" aria-hidden="true">↻</span>' : ''}${status ? `<span class="small">${esc(status)}</span>` : ''}${bar ? `<span class="stopBar ${bar.kind}" aria-hidden="true"><i style="width:${bar.share}%"></i></span>` : ''}`;
  };
  return `<section class="box homeRoute" aria-labelledby="homeRouteTitle">
    <h3 id="homeRouteTitle">Your steps</h3>
    ${routeLineHtml({ stops, before: [] }, { name: button, inner, here: shown.findIndex(({ i }) => i === at) }).replace('class="routeLine"', 'class="routeLine homeRouteList"')}
    <div id="loopBox"></div>
  </section>`;
}

// Design round 17 (round 8, problem 1): where you stopped and what you did
// last time are one box at the top, so coming back needs no scrolling.
// The audit trail itself is one press away.
function lastTimeHtml(ws) {
  const { steps } = ws.routeNav;
  const step = steps[ws.workStep ?? ws.routeNav.current];
  if (!step) return '';
  const where = step.number ? `step ${step.number}: ${step.label}` : step.label;
  const session = lastSession(ws.project.history.entries, ws.project.codingTimes.byAnswer);
  const length = session?.minutes >= 5 ? `, for about ${plural(session.minutes, 'minute')}` : '';
  const last = session ? ` Last session ${esc(memoWhen(session.start))}${length}.${doneHtml(session)}` : '';
  return `<section class="homeWhere" aria-label="Where you stopped"><p>You were at <b>${esc(where)}</b>.${last}</p>
    <div class="nav"><button class="btn go" id="homeCarryOn" data-focus="homeCarryOn">Continue at ${esc(step.number ? `step ${step.number}` : step.label)}</button></div></section>`;
}

// What the session did, in one sentence, or nothing when it coded nothing.
function doneHtml(session) {
  const names = session.codesMade.slice(0, 5).map((c) => `“${esc(c)}”`).join(', ') + (session.codesMade.length > 5 ? ', …' : '');
  const made = session.codesMade.length ? `made ${plural(session.codesMade.length, 'code')} (${names})` : '';
  const coded = session.answersCoded ? `coded ${plural(session.answersCoded, 'answer')}` : '';
  const both = [coded, made].filter(Boolean).join(' and ');
  return both ? ` You ${both}.` : '';
}

// The newest memo on the project only; the rest are on the Memos page.
function memosHtml(ws) {
  const all = ws.memosAbout({ kind: 'project' });
  const memos = all.slice(0, MEMOS_SHOWN);
  // The hint shows until the first memo on the project; then the memos speak for themselves.
  return `<section class="box homeMemos">
    ${memos.length ? '' : '<p class="small">No memo yet. Before you stop, note what you were doing and what to try next.</p>'}
    ${memoBlockHtml({ kind: 'project' }, memos, ws.memoWriting, { heading: 'Memos on the project' })}
    ${all.length > MEMOS_SHOWN ? `<div class="nav"><button class="btn small show" id="homeMemosAll" data-focus="homeMemosAll">All memos</button></div>` : ''}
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
  const band = gridBand(new Set(ws.answers.map((x) => x.personId)).size);
  const grid = dataGrid(ws.answers, (id) => ws.numbers.get(id), ws.project.readAnswers, coded, band);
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
    <p class="small">Up to ${band} students a square. <span class="key read"></span> read, <span class="key coded"></span> coded.</p>
    <p data-help="Your data">Each square is up to ${band} students’ answers to one question. Choose a square to open an answer there you haven’t read; the arrow keys move between squares.</p>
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
    ${titleWithHelpHtml('<h1 class="homeTitle" id="homeTitle" tabindex="-1" data-focus="homeTitle">Project overview</h1>', 'homeHelp')}
    <p class="lede">${esc(ws.fileName ?? '')}: ${plural(ws.answers.length, 'answer')} from ${plural(people, 'student')} to ${plural(questions, 'question')}. You have read ${num(ws.project.readAnswers.size)}.</p>
    ${lastTimeHtml(ws)}
    <div class="homeCols">
      <div class="homeCol">${stepsHtml(ws)}${memosHtml(ws)}</div>
      <div class="homeCol">${gridHtml(ws)}${howItReadsHtml(ws)}</div>
    </div>
  </div>`;
  $('#homeCarryOn', body)?.addEventListener('click', () => ws.routeNav.open(ws.workStep ?? ws.routeNav.current, ws));
  for (const button of $$('[data-home-step]', body)) button.onclick = () => ws.routeNav.open(Number(button.dataset.homeStep), ws);
  $('#homeMemosAll', body)?.addEventListener('click', () => ws.showTab('memos', 'memoText'));
  fillHelp($('#homeHelp', body), $('#homeHelpBtn', body), body);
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
