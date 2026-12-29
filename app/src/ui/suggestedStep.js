// Which step Continue suggests, and why (29 Dec 2026, backlog 31.3 and 31.9).
// One place answered both "nobody can count when this step ends" and "work is
// left here" with "not finished". So Continue stayed at a report while answers
// were not opened, and led to a step worked on long ago because it has no
// count. Now a step is suggested only for a reason that can be said, and the
// reason stands beside it (Norman 2013, the gulf of evaluation). Going back to
// an earlier step is part of these methods, so nothing calls it a mistake.
import { goingThroughAgain } from '../core/revision.js';
import { REVISION } from '../core/changes.js';
import { unmetOnStep } from '../core/methodChecks.js';
import { isReadForCoding } from '../core/readForCoding.js';
import { leftWithTime } from './timeToday.js';
import { whatIsLeft } from './whatIsLeft.js';
import { plural } from './plural.js';
import { isCoding } from './stepProgress.js';
import { atItsEnd, isWaitedFor, notStartedWords, passedWithNothingDone, passedSteps, readsUnfinishedSample, stepState, isEnough } from './passedSteps.js';

export const STOPPED_HERE = 'where you stopped';
const PLANNED = 'as you planned in your memo';
const NEXT = 'the next step';
const FURTHEST = 'the last step you have begun';

const isGroundedTheory = ({ method }) => method?.id === 'gt';

// Grounded theory goes on until the categories are saturated, not until every
// answer is opened (Glaser and Strauss 1967; Charmaz 2014).
const allSaturated = ({ categories: { categories }, saturated }) => categories.length > 0 && categories.every(({ id }) => saturated[id]);
const answersCanWait = ({ project }) => isGroundedTheory(project) && allSaturated(project);

// Of the answers a later coding goes through, the ones never opened are work
// left; one opened and left without such a code may stay so.
const REMAINING_CODINGS = {
  focusedCoding: ({ project, answers }) => project.focused.remaining(answers.map(({ id }) => id), (id) => project.codes.codesOf(id)),
  selectiveCoding: ({ project, answers }) => project.remainingForCore(answers.map(({ id }) => id)),
};

function remainingLeft(ws, step) {
  if (!whatIsLeft(ws, step)) return '';
  const notOpened = REMAINING_CODINGS[step.tool](ws).filter((id) => !isReadForCoding(ws.project, id)).length;
  return notOpened ? `${plural(notOpened, 'answer')} not opened yet` : '';
}

function saturationLeft(ws, step) {
  const left = ws.project.categories.categories.filter(({ id }) => !ws.project.saturated[id]);
  return left.length === 1 ? `“${left[0].name}” is not saturated` : whatIsLeft(ws, step);
}

// Codes may stay outside the themes (Braun and Clarke 2021; Charmaz 2014), so
// they are said under Your steps and suggest nothing.
const groupingLeft = ({ project }, step) => unmetOnStep(project, step.tool);

// The work a step still asks for, in words; '' for none, or none anyone can name.
export function workLeft(ws, step) {
  if (isEnough(ws, step)) return '';
  try {
    if (answersCanWait(ws) && (isCoding(step.tool) || step.tool in REMAINING_CODINGS)) return '';
    if (step.tool in REMAINING_CODINGS) return remainingLeft(ws, step);
    if (step.tool === 'newCodesCurve') return saturationLeft(ws, step);
    if (step.tool === 'categories') return groupingLeft(ws, step);
    return leftWithTime(ws, step);
  } catch { return ''; } // counts not ready yet
}

const lower = (words) => `${words.charAt(0).toLowerCase()}${words.slice(1)}`;
const begun = (ws, i) => Boolean(stepState(ws, ws.routeNav.steps[i])?.started);

// De-identify protects the people who answered once a file or a quote leaves
// the computer, so it is suggested beside the report. Before that it is listed
// last, and the coding goes on.
const canWait = ({ steps }, stoppedAt) => ({ at }) => steps[at].tool === 'deidentify' && steps[stoppedAt]?.tool !== 'report';

// The steps gone past or begun that still ask for something, in the method's
// order: [{ at, why }].
function stillOpen(ws, stoppedAt) {
  const { steps } = ws.routeNav;
  const passed = new Set(passedSteps(ws));
  const untouched = new Set(passedWithNothingDone(ws));
  const open = steps.map((step, at) => {
    if (!isWaitedFor(ws, step) || !(passed.has(at) || begun(ws, at))) return { at, why: '' };
    return { at, why: lower(workLeft(ws, step) || (untouched.has(at) ? notStartedWords(ws, step) : '')) };
  }).filter(({ why }) => why);
  const waits = canWait(ws.routeNav, stoppedAt);
  return [...open.filter((one) => !waits(one)), ...open.filter(waits)];
}

// With nothing left that can be named: the last step begun, or the one after
// it when it is finished.
function furthest(ws, stoppedAt) {
  const { steps } = ws.routeNav;
  const last = steps.reduce((found, _, i) => (begun(ws, i) ? Math.max(found, i) : found), stoppedAt);
  if (atItsEnd(ws, steps[last])) {
    const next = steps.findIndex((step, i) => i > last && step.home && step.number && isWaitedFor(ws, step));
    if (next >= 0) return { at: next, why: NEXT };
  }
  return { at: last, why: last === stoppedAt ? STOPPED_HERE : FURTHEST };
}

// The step a memo on the project named, until work is done since (design
// round 41); in the middle of a revision, the coding step (round 25).
function decidedAlready(ws) {
  const { steps } = ws.routeNav;
  const { plan } = ws.project;
  const planned = plan ? steps.findIndex((step) => step.number && step.label === plan.label) : -1;
  if (planned >= 0) return { at: planned, why: PLANNED, planned: true };
  const again = goingThroughAgain(ws.project)?.label === REVISION ? steps.findIndex((step) => step.tool === 'readCode') : -1;
  return again >= 0 ? { at: again, why: whatIsLeft(ws, steps[again]) } : null;
}

// A coding with no total ("40 answers opened so far"), or whose other answers
// are for a later step, has work left that no number tells.
const inTheMiddleOfCoding = (ws, step) => isCoding(step?.tool) && !(step.tool in REMAINING_CODINGS)
  && !answersCanWait(ws) && !atItsEnd(ws, step);

// { at, why, planned }: the step to go on with. In the middle of work that is
// not finished, that work; except the report, which rests on the other steps.
export function suggestedStep(ws, stoppedAt) {
  const decided = decidedAlready(ws);
  if (decided) return { planned: false, ...decided };
  const step = ws.routeNav.steps[stoppedAt];
  const left = step?.number && step.tool !== 'report' ? lower(workLeft(ws, step)) : '';
  if (left || inTheMiddleOfCoding(ws, step) || readsUnfinishedSample(ws)) return { at: stoppedAt, why: left || STOPPED_HERE, planned: false };
  const waits = canWait(ws.routeNav, stoppedAt);
  return { planned: false, ...(stillOpen(ws, stoppedAt).find((one) => !waits(one)) ?? furthest(ws, stoppedAt)) };
}

// The suggested step first, then where the person stopped, then the others
// still open. Each has its reason: [{ at, why, planned }].
export function stepsToGoOnWith(ws, stoppedAt) {
  const first = suggestedStep(ws, stoppedAt);
  const left = lower(workLeft(ws, ws.routeNav.steps[stoppedAt]));
  const stopped = { at: stoppedAt, why: [STOPPED_HERE, left].filter(Boolean).join(', ') };
  const others = [...(isEnough(ws, ws.routeNav.steps[stoppedAt]) ? [] : [stopped]), ...stillOpen(ws, stoppedAt).filter(({ at }) => at !== stoppedAt)];
  return [first, ...others.filter(({ at }) => at !== first.at && ws.routeNav.steps[at]?.number)];
}
