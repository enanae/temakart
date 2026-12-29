// "This is enough", the person's own word on a step (session 1C, 30 Dec 2026).
// Reviewing themes or relating categories has no number that ends it, and a
// person may stop coding with answers left. The app knew only its own counts,
// so it said "Started" for ever and suggested the same step at every visit.
// The state of the work stays in view, and the judgement is the person's
// (ecological interface design, Vicente and Rasmussen 1992); it is kept with
// its date and reason, as any decision about the method (audit trail, Lincoln
// and Guba 1985). In the design walk a question on the way out was pressed
// from habit, so the choice stands on the step and nobody is asked. Nothing is
// blocked, and a tick is never given for it. Laptop only, like the line beside.
import { $, esc } from './dom.js';
import { WIDE } from './wide.js';
import { askReason } from './leaveOutStep.js';
import { plural } from './plural.js';
import { whatIsLeft, codesInNoGroup } from './whatIsLeft.js';
import { goingThroughAgain } from '../core/revision.js';
import { isEnough, isOptional, stepState } from './passedSteps.js';
import { isCoding, codingStepCount, readsPart, sampleOf, stepProgress } from './stepProgress.js';

export const ENOUGH = 'Enough, your decision';

const day = (at) => new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

// Work with an end of its own: once it is there, the step is finished.
const ONE_PIECE = new Set(['preconceptions', 'hypotheses', 'interpretMatrix', 'intercoder', 'finalReliability']);
// De-identify protects others; the report is what the decisions are told in.
const NEVER = new Set(['deidentify', 'report']);
// Reading through the themes leaves no trace, so this step can be judged
// before the app has seen any work on it (backlog 15.2).
const JUDGED_BY_READING = new Set(['reviewThemes']);

// The answers the step goes through are being changed by something that has an
// end: a first sample, a revision, or a part in the Read list.
const inTheMiddle = (ws, step) => (isCoding(step.tool) || step.tool === 'familiarisation')
  && Boolean(sampleOf(ws) || goingThroughAgain(ws.project) || readsPart(ws.project));

export function canSayEnough(ws, step) {
  if (!step?.home || !step.number || NEVER.has(step.tool) || isOptional(step) || inTheMiddle(ws, step)) return false;
  const state = stepState(ws, step);
  if (!state || !(state.started || JUDGED_BY_READING.has(step.tool))) return false;
  return !state.met || (stepProgress(ws, step).share === undefined && !ONE_PIECE.has(step.tool));
}

// "299 answers left", also for codes grounded theory leaves out on purpose.
const leftOn = (ws, step) => whatIsLeft(ws, step) || (step.tool === 'categories' ? codesInNoGroup(ws) : '');

// "Enough, your decision 15 Dec", and the work done there since.
const since = ({ project }, { label }) => {
  const { at, workedAt } = project.enoughSteps[label];
  return `${day(at)}${workedAt ? ', more work since' : ''}`;
};

const reasonOf = ({ project }, { label }) => project.deid.shown(project.enoughSteps[label].reason ?? '', null);

// The step with what it has left, for the list of steps and the Overview.
export const leftAndEnough = (ws, step) => [ENOUGH, leftOn(ws, step)].filter(Boolean).join(', ');

// Every step decided on: [{ step, at, left, reason }], in the method's order.
export function stepsEnough(ws) {
  return (ws.routeNav?.steps ?? []).filter((step) => isEnough(ws, step))
    .map((step) => ({ step, at: ws.project.enoughSteps[step.label].at, left: leftOn(ws, step), reason: ws.project.enoughSteps[step.label].reason }));
}

// The same steps on the Overview, in a row of their own. Under "Continue at", in
// small grey words, 8 of 9 simulated users found them easy to miss or misplaced, and "299
// answers left. Enough" took a second reading (30 Dec 2026). The row's name and
// the line read as one sentence: "You decided: Step 3: Coding is enough".
export function enoughListHtml(ws) {
  const row = ({ step, left }) => {
    const reason = reasonOf(ws, step);
    return `<li><b>Step ${step.number}: ${esc(step.label)}</b> is enough${left ? `, with ${esc(left)}` : ''} (${esc(since(ws, step))})${reason ? `: <span data-own>${esc(reason)}</span>` : ''}</li>`;
  };
  const rows = stepsEnough(ws).map(row).join('');
  return rows && `<ul class="homeEnough">${rows}</ul>`;
}

// What stopping means for the results, said before the decision.
function whatItMeans(ws, step) {
  if (isCoding(step.tool)) {
    const { done, of, open } = codingStepCount(ws, step);
    if (!open && of > done) return `${plural(of - done, 'answer')} not opened. Your results describe the ${done.toLocaleString('en-GB')} you opened.`;
  }
  const left = leftOn(ws, step);
  return left ? `${left[0].toUpperCase()}${left.slice(1)}.` : '';
}

function decide(ws, step, reason) {
  $('#nextWarn', ws.container)?.remove();
  ws.undoPoint?.();
  ws.project.decideEnough(step.label, { reason, left: leftOn(ws, step) });
  redraw(ws, `${step.label}: ${ENOUGH.toLowerCase()}.`);
}

function goOnWith(ws, step) {
  ws.undoPoint?.();
  ws.project.continueStep(step.label);
  redraw(ws, `${step.label} is under way again.`);
}

function redraw(ws, said) {
  ws.save();
  ws.focusNext?.('enoughStep');
  ws.render();
  $('#enoughStep', ws.container)?.focus({ preventScroll: true });
  ws.say(said);
}

function ask(container, ws, step, button) {
  $('#nextWarn', container)?.remove();
  const box = document.createElement('div');
  box.id = 'nextWarn';
  box.className = 'nextWarn';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Is this enough for you?');
  const close = () => { box.remove(); button.focus(); };
  box.onkeydown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); close(); } };
  button.closest('.stepMoves').append(box);
  askReason(box, `enough ${step.label}`, {
    title: 'Is this enough for you?', about: whatItMeans(ws, step), question: 'Your reason (optional)', yes: 'Yes, this is enough',
    after: 'Your reason is shown in the report, the methods section draft and the audit trail. You can continue the step at any time.',
    decide: (reason) => decide(ws, step, reason), cancel: close,
  });
}

// The button beside Next: say that the step is enough, or take it up again.
export function markEnough(container, ws, step) {
  const next = $('#nextStep', container);
  const old = $('#enoughStep', container);
  const decided = isEnough(ws, step);
  if (!next || !matchMedia(WIDE).matches || !(decided || canSayEnough(ws, step))) { old?.remove(); return; }
  const button = old ?? document.createElement('button');
  if (!old) {
    Object.assign(button, { id: 'enoughStep', className: 'btn small' });
    button.dataset.focus = 'enoughStep';
    next.before(button);
  }
  button.textContent = decided ? 'Continue this step' : 'This is enough';
  button.onclick = () => (decided ? goOnWith(ws, step) : ask(container, ws, step, button));
}

// The end of the line under the title, in place of the method's rule.
const SHOWN = 90;
export function enoughLineHtml(ws, step) {
  const reason = reasonOf(ws, step);
  const short = reason.length > SHOWN ? `${reason.slice(0, SHOWN).trimEnd()}…` : reason;
  return `<b>${ENOUGH} ${esc(since(ws, step))}</b>${reason ? `<span>: <span data-own title="${esc(reason)}">${esc(short)}</span></span>` : ''}`;
}
