// The project overview (design round 9, direction B): the page a kept
// project opens on, and what the Overview button in the step header opens
// (design round 13, 5A): it lists the steps with how far each one is. It is built
// only from what the project already keeps, so it adds no new record:
// where you were in your steps and your last session from the audit trail
// (one box, design round 17), the newest memo on the project, the data as
// one row per question with a strip of students (counts only),
// the themes with the quotes chosen for them (homeFindings.js, plan 10),
// with the step list carrying the codebook's counts. Last,
// folded, how the computer reads the answers (round 13): the one answer
// it uses as its example shows only once that section is opened.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { methodLabel } from '../methodScreen.js';
import { titleWithHelpHtml, fillHelp } from '../help.js';
import { memoBlockHtml, memoWhen } from '../memoBlock.js';
import { lastSession, dataGrid, gridBand, medianInterviewWords } from '../../core/overview.js';
import { MODES } from '../../core/familiarisation.js';
import { routeLineHtml } from '../routeLine.js';
import { stepStatus } from '../stepStatus.js';
import { whatIsLeft } from '../whatIsLeft.js';
import { notAppliedHtml, wireNotApplied } from '../notApplied.js';
import { leftWithTime } from '../timeToday.js';
import { goingThroughAgain } from '../../core/revision.js';
import { REVISION } from '../../core/changes.js';
import { nextBuilt } from '../../core/route.js';
import { passedSteps, passedWithNothingDone, carryOnFrom, stepState, optionalNotDone, isLeftOut, notStartedWords, OPTIONAL, LEFT_OUT } from '../passedSteps.js';
import { addedMarkHtml } from '../railHead.js';
import { findingsHtml, wireFindings } from './homeFindings.js';
import { stepProgress, isStarted, ringSvg, progressWords } from '../stepProgress.js';

const MEMOS_SHOWN = 1;
const share = (part, whole) => (whole ? Math.round((100 * part) / whole) : 0);
const num = (n) => n.toLocaleString('en-GB');
// Backlog 7.7: a survey file is read as students; a file of interviews
// (transcripts, or long answers) as interviews, as in Familiarisation.
const personWord = (ws) => (ws.isSurveyFile() ? 'student' : 'interview');

function questionLabels(ws, questions) {
  // Backlog 12.7: "Q1 Question 1" said the number twice. A numbered question
  // shows what was asked, when the file holds it; a named one shows its name.
  const numbered = (q) => ws.corpus.questionShort(q) !== String(q);
  return questions.map((q, i) => (numbered(q) ? { short: ws.corpus.questionShort(q), name: ws.corpus.questionWording(q) } : { short: `Q${i + 1}`, name: ws.corpus.questionName(q) || String(q) }));
}

// Design round 27: the steps are the route line, as in the Method panel
// and on the method page; each stop is the button that opens the step,
// with how far it is beside it. Guidelines assessment (8 Dec, Gestalt
// similarity, one way per job): each stop wears the same ring as the list
// of steps beside every other screen, filled by the same measure, in place
// of a plain circle and a second bar. Repeated steps are named in the
// round line under the list, not with a loop arrow (round 15: read as reload).
function stepsHtml(ws) {
  const { steps } = ws.routeNav;
  const at = ws.workStep ?? ws.routeNav.current;
  const shown = steps.map((step, i) => ({ step, i })).filter(({ step }) => step.home);
  const stops = shown.map(({ step }) => ({ step, tool: step.tool, name: step.label, switchable: false, chips: [] }));
  const ring = (step) => {
    if (!step.number) return '';
    let progress = { worked: false };
    try { progress = stepProgress(ws, step); } catch { /* counts not ready yet: an empty ring */ }
    return `<span class="stopRing">${ringSvg(progress, step.number)}<span class="srOnly">${progressWords(progress)},</span></span>`;
  };
  const button = (stop, k) => {
    const { i } = shown[k];
    return `${ring(stop.step)}<button class="btn small${i === at ? ' on' : ''}" data-home-step="${i}" data-focus="home-step-${i}"${i === at ? ' aria-current="step"' : ''}><span class="srOnly">${stop.step.number ?? ''} </span>${esc(stop.name)}${addedMarkHtml(stop.step)}</button>`;
  };
  // Plan 5, week 1: a step passed with nothing done says so here as well, in
  // the words of the list of steps; De-identify says how many words are left.
  const untouched = new Set(passedWithNothingDone(ws).map((i) => steps[i]));
  const inner = (stop) => {
    if (isLeftOut(ws, stop.step)) return `<span class="small">${LEFT_OUT}</span>`;
    if (untouched.has(stop.step) && stop.step.tool !== 'deidentify') return `<span class="small">${notStartedWords(ws, stop.step)}</span>`;
    const status = statusWithLeft(ws, stop.step) || (optionalNotDone(ws, stop.step) ? OPTIONAL : '');
    return status ? `<span class="small">${esc(status)}</span>` : '';
  };
  return `<section class="box homeRoute" aria-labelledby="homeRouteTitle">
    <h3 id="homeRouteTitle">Your steps</h3>
    ${routeLineHtml({ stops, before: [] }, { name: button, inner, here: shown.findIndex(({ i }) => i === at) }).replace('class="routeLine"', 'class="routeLine homeRouteList"')}
    <div id="loopBox"></div>
  </section>`;
}

// A step's status, and what it has left where the status does not say how far
// it is ("10 themes, 15 codes in no theme").
const SAYS_WHAT_IS_LEFT = /\d of \d|to check|[1-9][\d,]* without/;
function statusWithLeft(ws, step) {
  const status = stepStatus(ws, step);
  if (SAYS_WHAT_IS_LEFT.test(status) || !isStarted(stepProgress(ws, step))) return status;
  return [...new Set([status, whatIsLeft(ws, step)])].filter(Boolean).join(', ');
}

// Design round 17 (round 8, problem 1): where you stopped and what you did
// last time are one box at the top, so coming back needs no scrolling.
// The audit trail itself is one press away.
// Design round 41 (round 14): where Continue goes. The step a memo on the
// project planned, while no work has been done since; else the step of the
// last work.
export function continueTarget(ws) {
  const { steps } = ws.routeNav;
  const planned = ws.project.plan ? steps.findIndex((s) => s.number && s.label === ws.project.plan.label) : -1;
  if (planned >= 0) return { at: planned, planned: true };
  // In the middle of a revision the work is on the coding step, not on the
  // step where the criterion was reworded (round 25).
  const again = goingThroughAgain(ws.project)?.label === REVISION ? steps.findIndex((s) => s.tool === 'readCode') : -1;
  if (again >= 0) return { at: again, planned: false };
  // A step at its end has nothing to continue: "896 of 896 coded" with a tick
  // and "Continue at" the same step contradicted each other (29 Dec 2026).
  return { at: carryOnFrom(ws, ws.workStep ?? ws.routeNav.current), planned: false };
}

// Plan 6, week 3 (12 of 18 simulated users, 7 of 8 experts): coming back asks
// what I did last, what is left and what comes next, so the block at the top
// answers in three rows with those names, from the audit trail and the
// steps' own counts. The button names the step, not only its number (sixth
// measure, 3 of 3: a memo saying "group the codes into categories" beside
// "Continue at step 3" read as two places).
function lastTimeHtml(ws) {
  const { steps } = ws.routeNav;
  const at = ws.workStep ?? ws.routeNav.current;
  const step = steps[at];
  if (!step) return '';
  const go = continueTarget(ws);
  const rows = [['Last time', lastSessionHtml(ws, step)], ['Still to do', stillToDoHtml(ws, at)], ['Next step', go.at === nextBuilt(steps, at) ? '' : nextStepHtml(steps, at)]].filter(([, html]) => html);
  return `<section class="homeWhere" aria-label="Where you stopped">
    <dl class="homeBack">${rows.map(([name, html]) => `<div><dt>${name}</dt><dd>${html}</dd></div>`).join('')}</dl>
    <div class="nav"><button class="btn go" id="homeCarryOn" data-focus="homeCarryOn">Continue at ${esc(nameOfStep(steps[go.at]))}${go.planned ? ', as planned' : ''}</button></div></section>`;
}

const nameOfStep = (step) => (step.number ? `step ${step.number}: ${step.label}` : step.label);
const lower = (text) => `${text.charAt(0).toLowerCase()}${text.slice(1)}`;
const upper = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

function lastSessionHtml(ws, step) {
  const session = lastSession(ws.project.history.entries, ws.project.codingTimes.byAnswer, { noun: ws.project.codeNoun[0] });
  const about = session?.minutes >= 5 ? `, for about ${lengthWords(session.minutes)}` : '';
  const when = session ? ` · ${esc(memoWhen(session.start))}${about}` : '';
  const done = session ? doneWords(session, (code) => ws.project.findCode(code) ?? code, ws.project.codeNoun) : '';
  return `<p><b>${esc(upper(nameOfStep(step)))}</b>${when}</p>${done ? `<p>${esc(done)}</p>` : ''}${lastMemoHtml(ws)}`;
}

// "35 minutes", "2 hours 20 minutes".
function lengthWords(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = Math.round((minutes % 60) / 5) * 5;
  if (!hours) return plural(minutes, 'minute');
  return `${plural(hours, 'hour')}${rest && rest < 60 ? ` ${rest} minutes` : ''}`;
}

const CODES_NAMED = 3;
const named = (codes) => codes.slice(0, CODES_NAMED).map((c) => `“${c}”`).join(', ') + (codes.length > CODES_NAMED ? ', …' : '');

// What the session did. One with no coding in it says its last entries in the
// audit trail instead.
function doneWords(session, nameOf, nouns) {
  const { answersCoded, codesMade, lastCodes, lastSteps } = session;
  const coded = answersCoded ? `Coded ${plural(answersCoded, 'answer')}, the last ones with ${named(lastCodes.map(nameOf))}.` : '';
  const made = codesMade.length ? `Made ${plural(codesMade.length, ...nouns.map((noun) => `new ${noun}`))}: ${named(codesMade)}.` : '';
  return [coded, made].filter(Boolean).join(' ') || `${lastSteps.slice(0, 2).join('. ')}.`;
}

// Round 12 walk + Ane, 7 Dec (main job first): the note you left yourself for
// next time sits with where you stopped. (A memo the user wrote.)
const MEMO_CUT = 280;
function lastMemoHtml(ws) {
  const [newest] = ws.memosAbout({ kind: 'project' });
  if (!newest) return '';
  const { text, at } = newest;
  const go = continueTarget(ws);
  const planned = go.planned ? ` · planned next: ${nameOfStep(ws.routeNav.steps[go.at])}` : '';
  return `<p class="homeLastMemo"><span class="small">Your last memo, ${esc(memoWhen(at))}${esc(planned)}</span><br>${esc(text.length > MEMO_CUT ? `${text.slice(0, MEMO_CUT)}…` : text)}</p>`;
}

// The step you stopped on first, then the others with work begun or gone past.
const OTHERS_SHOWN = 2;
function stillToDoHtml(ws, at) {
  const { steps } = ws.routeNav;
  const untouched = new Set(passedWithNothingDone(ws));
  const leftAt = (i) => (untouched.has(i) && steps[i].tool !== 'deidentify' ? lower(notStartedWords(ws, steps[i])) : leftWithTime(ws, steps[i]));
  const passed = new Set(passedSteps(ws));
  const begun = (i) => { const state = stepState(ws, steps[i]); return Boolean(state?.started) && !state.met; };
  const others = steps.map((_, i) => i).filter((i) => i !== at && (passed.has(i) || begun(i)) && leftAt(i));
  const more = others.length - OTHERS_SHOWN;
  // The step the work stopped on is the one Continue opens; each other step
  // is opened here.
  const here = steps[at].number && whatIsLeft(ws, steps[at]) ? `<b>Step ${steps[at].number}: ${esc(leftAt(at))}</b>` : '';
  const other = (i) => `<button class="btn small" data-home-step="${i}" data-focus="left-step-${i}">Step ${steps[i].number}: ${esc(leftAt(i))}</button>`;
  const typed = notAppliedHtml(ws, 'overview');
  if (!here && !others.length && !typed) return '';
  return `<div class="stillToDo">${here}${others.slice(0, OTHERS_SHOWN).map(other).join('')}${more > 0 ? `<span>${plural(more, 'more step')}, under Your steps</span>` : ''}${typed}</div>`;
}

function nextStepHtml(steps, at) {
  const next = steps[nextBuilt(steps, at)];
  return next?.number ? `<p>${esc(upper(nameOfStep(next)))}</p>` : '';
}

// The newest memo on the project only; the rest are on the Memos page.
function memosHtml(ws) {
  const all = ws.memosAbout({ kind: 'project' });
  const memos = all.slice(0, MEMOS_SHOWN);
  // The hint shows until the first memo on the project; then the memos speak for themselves.
  return `<section class="box homeMemos">
    ${memos.length ? '' : '<p class="small">No memo yet. Before you stop, note what you were doing and what to try next.</p>'}
    ${memoBlockHtml({ kind: 'project' }, memos, { heading: 'Memos on the project' })}
    ${all.length > MEMOS_SHOWN ? `<div class="nav"><button class="btn small show" id="homeMemosAll" data-focus="homeMemosAll">All memos</button></div>` : ''}
  </section>`;
}

function cellHtml(cell, label) {
  if (!cell.answers) return '<span class="gridCell none" aria-hidden="true"></span>';
  const read = share(cell.read, cell.answers);
  const coded = share(cell.coded, cell.answers);
  const words = `${label}: ${plural(cell.answers, 'answer')}, ${cell.read} opened for coding, ${cell.coded} coded`;
  return `<button class="gridOpen" data-arrow-cell tabindex="-1" style="--readW:${read}%;--codedW:${coded}%" data-ids="${esc(cell.ids.join(' '))}" aria-label="${esc(words)}. Open an answer not opened yet" title="${esc(words)}"></button>`;
}

function gridHtml(ws) {
  const coded = new Set(ws.project.codes.byAnswer.keys());
  const band = gridBand(new Set(ws.answers.map((x) => x.personId)).size);
  // Plan 6, week 3 (10 judges: "100% read" beside "896 opened for coding"):
  // the strip opens an answer not opened for coding yet, so that is what it
  // counts. What was read in Familiarisation is said on that step.
  const opened = new Set([...ws.project.readAnswers, ...coded]);
  const grid = dataGrid(ws.answers, (id) => ws.numbers.get(id), opened, coded, band);
  const labels = questionLabels(ws, grid.questions);
  const chosen = ws.project.codingQuestion;
  const who = personWord(ws);
  const Who = `${who.charAt(0).toUpperCase()}${who.slice(1)}s`;
  // Design round 27 (2B): one row per question. The grid of squares turned
  // on its side and joined the line about each question, which said the
  // same thing in another shape: the strip runs over the students in file
  // order, each piece up to `band` students, and still opens an unread
  // answer there. The strips are one Tab stop (arrowGroups.js): the arrow
  // keys move along a strip and up or down to the next question.
  const first = grid.rows[0]?.from;
  const last = grid.rows.at(-1)?.to;
  const questions = grid.totals.map((t, i) => {
    const cells = grid.rows.map((row) => cellHtml(row.cells[i], `${labels[i].short}, ${who}s ${row.from}–${row.to}`)).join('');
    return `<li class="qRow">
      <p class="qHead"><b>${labels[i].short}</b> ${labels[i].name ? `<span class="qName" data-own title="${esc(labels[i].name)}">${esc(labels[i].name)}</span> ` : ''}<span class="small">· ${plural(t.answers, 'answer')}, median ${plural(t.medianWords, 'word')} · ${share(t.read, t.answers)}% opened for coding, ${share(t.coded, t.answers)}% coded</span></p>
      <div class="qStrip" role="group" aria-label="${esc(`${labels[i].short} by ${who}s`)}">${cells}</div>
      <button class="btn small${t.question === chosen ? ' on' : ''}" data-question="${i}" data-focus="question-${i}"${t.question === chosen ? ' aria-pressed="true"' : ''}>Code ${labels[i].short} only</button></li>`;
  }).join('');
  return `<section class="box homeData" aria-labelledby="homeDataTitle">
    <h3 id="homeDataTitle">Your data</h3>
    <p class="small">${Who} ${esc(String(first ?? ''))} to ${esc(String(last ?? ''))}, left to right, up to ${band} a piece. <span class="key read"></span> opened for coding, <span class="key coded"></span> coded.</p>
    <p data-help="Your data">Each row is one question; each piece of its strip is up to ${band} ${who}s’ answers. Choose a piece to open an answer there that you have not opened for coding; the arrow keys move between pieces and questions.</p>
    <ul class="homeQuestions" data-arrows data-columns="${grid.rows.length}" aria-label="Your data by question and ${who}s">${questions}</ul>
    ${chosen === null ? '' : '<div class="nav"><button class="btn small" id="homeAllQuestions" data-focus="homeAllQuestions">Code all questions</button></div>'}
    <div class="nav"><button class="btn small show" id="homeInterview" data-focus="homeInterview">${ws.project.familiarisation.modeFor(medianInterviewWords(ws.answers)) === MODES.QUESTION ? 'Read every answer to one question' : ws.isSurveyFile() ? 'Read all of one student’s answers' : 'Read one whole interview'}</button></div>
  </section>`;
}

// Returning-user walk (9 Dec, cause 3): the overview never named the
// method, so a person back after weeks could not tell which analysis this
// was. Design round A6: the heading is the method.
export function overviewTitle(project) {
  return project.method ? methodLabel(project.method.id, project.method.kind) : 'Project overview';
}

// Design round A6: on a separate analysis of a file, what came along from
// the first analysis, as marks: the de-identification (the words, on
// press), and no codes or memos (all seven method experts agreed).
export function firstAnalysisHtml(project) {
  const first = project.firstAnalysis;
  if (!first) return '';
  const words = Object.values(project.deid.replaced).map((r) => r.form);
  const deid = words.length
    ? `<details class="carriedDeid"><summary><span class="mark yes" aria-hidden="true">✓</span> De-identification, ${plural(words.length, 'word')}</summary><p class="small">${words.map(esc).join(', ')}</p></details>`
    : '<span><span class="mark yes" aria-hidden="true">✓</span> De-identification</span>';
  return `<div class="carried small"><p>Separate analysis of this file. Copied from the first analysis (${esc(first.label)}):</p>
    <div class="carriedMarks">${deid}<span><span class="mark no" aria-hidden="true">–</span> Codes not copied</span><span><span class="mark no" aria-hidden="true">–</span> Memos not copied</span></div></div>`;
}

export function renderHomeTab(body, ws) {
  const people = new Set(ws.answers.map((a) => a.personId)).size;
  const questions = new Set(ws.answers.map((a) => a.question)).size;
  // First hour measured a sixth time (9 Dec, 3 of 3): "read 800" in this
  // line beside "620 of 1,195 answers coded" in the step list asked which
  // to trust. What was read and coded is shown once, together, per
  // question under Your data.
  body.innerHTML = `<div class="homePage">
    ${titleWithHelpHtml(`<h1 class="homeTitle" id="homeTitle" tabindex="-1" data-focus="homeTitle">${esc(overviewTitle(ws.project))}</h1>`, 'homeHelp')}
    <p class="lede">${esc(ws.fileName ?? '')}: ${plural(ws.answers.length, 'answer')} from ${plural(people, personWord(ws))} to ${plural(questions, 'question')}.</p>
    ${firstAnalysisHtml(ws.project)}
    ${lastTimeHtml(ws)}
    <div class="homeCols">
      <div class="homeCol">${stepsHtml(ws)}${memosHtml(ws)}</div>
      <div class="homeCol">${findingsHtml(ws)}${gridHtml(ws)}</div>
    </div>
  </div>`;
  $('#homeCarryOn', body)?.addEventListener('click', () => ws.routeNav.open(continueTarget(ws).at, ws));
  for (const button of $$('[data-home-step]', body)) button.onclick = () => ws.routeNav.open(Number(button.dataset.homeStep), ws);
  $('#homeMemosAll', body)?.addEventListener('click', () => ws.showTab('memos', 'memoText'));
  wireFindings(body, ws);
  wireNotApplied(body, ws, () => { ws.focusNext('notApplied-overview'); ws.render(); });
  fillHelp($('#homeHelp', body), $('#homeHelpBtn', body), body);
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
