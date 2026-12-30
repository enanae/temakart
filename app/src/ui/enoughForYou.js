// "Enough", the person's own word on a step (session 1C, 30 Dec 2026).
// Reviewing themes or relating categories has no number that ends it, and a
// person may stop coding with answers left. The app knew only its own counts,
// so it said "Started" for ever and suggested the same step at every visit.
// The state of the work stays in view, and the judgement is the person's
// (ecological interface design, Vicente and Rasmussen 1992); it is kept with
// its date and reason, as any decision about the method (audit trail, Lincoln
// and Guba 1985). In the design walk a question on the way out was pressed
// from habit, so the choice stands on the step and nobody is asked. Nothing is
// blocked. The thing itself shows it, without a sentence (Ane, 29 Dec): a ring
// to tick beside Next, the same tick in the step's ring in every list, never
// the green one the app gives, and the person's own reason in the colour of
// their memos. Laptop only, like the line under the title.
import { $, esc } from './dom.js';
import { changedWords, isReadingAgain } from './readAgainMarks.js';
import { CODED, WITHOUT_CODE, readAgainSoFar } from '../core/readAgain.js';
import { WIDE } from './wide.js';
import { whatIsLeft, codesInNoGroup } from './whatIsLeft.js';
import { goingThroughAgain } from '../core/revision.js';
import { isEnough, isOptional, stepState } from './passedSteps.js';
import { isCoding, readsPart, sampleOf, stepProgress } from './stepProgress.js';

const NAME = 'Enough';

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
  && Boolean(sampleOf(ws) || goingThroughAgain(ws.project) || (readsPart(ws.project) && !isReadingAgain(ws.project)));

export function canSayEnough(ws, step) {
  if (!step?.home || !step.number || NEVER.has(step.tool) || isOptional(step) || inTheMiddle(ws, step)) return false;
  const state = stepState(ws, step);
  if (!state || !(state.started || JUDGED_BY_READING.has(step.tool))) return false;
  return !state.met || (stepProgress(ws, step).share === undefined && !ONE_PIECE.has(step.tool));
}

// "299 answers left", also for codes grounded theory leaves out on purpose.
const leftOn = (ws, step) => whatIsLeft(ws, step) || (step.tool === 'categories' ? codesInNoGroup(ws) : '');

const reasonOf = ({ project }, { label }) => project.deid.shown(project.enoughSteps[label].reason ?? '', null);

// Every step decided on: [{ label, at, left, reason }], in the method's order.
export const stepsEnough = (ws) => (ws.routeNav?.steps ?? []).filter((step) => isEnough(ws, step))
  .map((step) => ({ label: step.label, left: leftOn(ws, step), at: ws.project.enoughSteps[step.label].at, reason: ws.project.enoughSteps[step.label].reason }));

// Beside the step on the Overview: the word of the button they pressed, their
// own words, and what is left. With the tick alone, one of six simulated users
// took a step for finished, and two wondered at a tick beside "299 answers left".
export function enoughNoteHtml(ws, step) {
  const reason = reasonOf(ws, step);
  const note = reason && `<span class="ownReason" data-own>${esc(reason)}</span>`;
  const date = day(ws.project.enoughSteps[step.label].at);
  return `<span class="small">${[NAME, note, date, esc(leftOn(ws, step))].filter(Boolean).join(' · ')}</span>`;
}

const RING = '<svg class="enoughRing" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M7.5 12.5l3 3 6-6" /></svg>';

// The ring to tick beside Next.
export function markEnough(container, ws, step) {
  const next = $('#nextStep', container);
  const old = $('#enoughStep', container);
  const decided = isEnough(ws, step);
  if (!next || !matchMedia(WIDE).matches || !(decided || canSayEnough(ws, step))) { old?.remove(); return; }
  const button = old ?? document.createElement('button');
  if (!old) {
    Object.assign(button, { id: 'enoughStep', className: 'btn small', innerHTML: `${RING}${NAME}` });
    button.dataset.focus = 'enoughStep';
    next.before(button);
  }
  button.setAttribute('aria-pressed', String(decided));
  button.onclick = () => (decided ? goOnWith(ws, step) : decide(ws, step));
}

// What reading again showed is evidence for the decision, so it is kept with it.
function evidenceOn({ project }, step) {
  if (!isCoding(step.tool)) return '';
  const parts = [[CODED, 'coded answers'], [WITHOUT_CODE, 'answers without a code']]
    .map(([which, name]) => [readAgainSoFar(project, which), which, name])
    .filter(([soFar]) => soFar?.done)
    .map(([soFar, which, name]) => `${soFar.done} ${name} (${changedWords(soFar, which)})`);
  return parts.length ? `after reading again, picked at random: ${parts.join(', ')}` : '';
}

function decide(ws, step) {
  ws.undoPoint?.();
  ws.project.decideEnough(step.label, { left: leftOn(ws, step), evidence: evidenceOn(ws, step) });
  redraw(ws, `${step.label} is enough.`, '#enoughReason');
}

function goOnWith(ws, step) {
  ws.undoPoint?.();
  ws.project.continueStep(step.label);
  redraw(ws, `${step.label} is under way again.`, '#enoughStep');
}

function redraw(ws, said, focusOn) {
  ws.save();
  ws.render();
  $(focusOn, ws.container)?.focus({ preventScroll: true });
  ws.say(said);
}

// The end of the line under the title: the person's reason, in the place where
// it is written.
export function markReason(line, ws, step) {
  const reason = reasonOf(ws, step);
  line.insertAdjacentHTML('beforeend', ` <input id="enoughReason" class="ownReason" type="text" autocomplete="off" placeholder="Why? For the methods section" aria-label="Why? For the methods section" value="${esc(reason)}" title="${esc(reason)}" data-focus="enoughReason"> ${day(ws.project.enoughSteps[step.label].at)}`);
  const field = $('#enoughReason', line);
  field.onchange = () => {
    ws.undoPoint?.();
    ws.project.explainEnough(step.label, field.value);
    ws.save();
    ws.say('Your reason is saved.');
  };
  field.onkeydown = (event) => { if (event.key === 'Enter') field.blur(); };
}

// A field that is written in is left alone when the counts are drawn again.
export const isWritingReason = () => document.activeElement?.id === 'enoughReason';
