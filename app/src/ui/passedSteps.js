// Plan 5, week 1: which steps a person has gone past with nothing done, or
// with part of the work left. The list of steps, the Overview and the report
// all ask here, so they name the same steps with the same words (Nielsen's
// heuristic 4, consistency).
import { leftBehind } from '../core/enough.js';
import { isLaterCoding } from '../core/codingPasses.js';
import { whatIsLeft } from './whatIsLeft.js';
import { stepProgress, stepCount, codingStepCount, isCoding, isFull, isStarted, isView } from './stepProgress.js';

export const NOT_STARTED = 'Not started';
// A step temakart adds is no gap in the method, so it is never said to be left
// behind. De-identify is not optional: it protects the people who answered.
export const OPTIONAL = 'Optional';
export const isOptional = (step) => Boolean(step?.optional) || (Boolean(step?.added) && step.tool !== 'deidentify');

// Left out on purpose (ui/leaveOutStep.js). Work on the step includes it again.
export const LEFT_OUT = 'Left out, your decision';
export const isLeftOut = (ws, step) => Boolean(ws.project.leftOutSteps?.[step?.label]) && !stepState(ws, step)?.started;
export const reasonLeftOut = (ws, step) => ws.project.leftOutSteps[step.label]?.reason ?? '';

// A step begun, or one nobody can count, that the person has decided is enough
// (ui/enoughForYou.js). Once its count is full the step is simply finished.
export const isEnough = (ws, step) => {
  if (!step || !ws.project.enoughSteps?.[step.label]) return false;
  try { return Boolean(stepProgress(ws, step).enough); } catch { return true; } // counts not ready yet
};

// For the card of the project on the start page: nothing is left where the person has decided so.
export const leftAtStop = (ws, step) => (isEnough(ws, step) ? '' : whatIsLeft(ws, step));

// Without its only coding step an analysis has nothing to stand on.
const onlyCoding = ({ routeNav }, step) => isCoding(step.tool) && routeNav.steps.filter(({ tool }) => isCoding(tool)).length === 1;
export const canLeaveOut = (ws, step) => stepState(ws, step)?.started === false && !['deidentify', 'report'].includes(step.tool) && !onlyCoding(ws, step) && !isOptional(step) && !isLeftOut(ws, step);
// An optional step nobody has begun, or one left out, waits for nobody.
export const isWaitedFor = (ws, step) => !optionalNotBegun(ws, step) && !isLeftOut(ws, step) && !isEnough(ws, step);

// Plan 5, week 4: saturation is looked at, and judged category by category;
// "0 of 4 saturated" is a step not started, as elsewhere.
function hasOwnCount(ws, step) {
  try { return Boolean(stepCount(ws, step)); } catch { return false; }
}

// { met, started } for a step with work of its own; null for one that is
// only looked at.
export function stepState(ws, step) {
  if (!step?.home || !step.number || (isView(step.tool) && !hasOwnCount(ws, step))) return null;
  let progress;
  try { progress = stepProgress(ws, step); } catch { return null; }
  return { met: progress.share !== undefined ? isFull(progress) : Boolean(progress.worked) && !progress.open, started: isStarted(progress) };
}

// The steps passed before their end: every earlier step than the one that is
// open or the last one with work, whichever is further on. Counting the open
// step marks a step as soon as the person has moved on from it, also while
// they code for the first time.
export function passedSteps(ws) {
  const { steps = [], current = -1 } = ws.routeNav ?? {};
  return leftBehind(steps, (i) => stepState(ws, steps[i]), current).filter((i) => isWaitedFor(ws, steps[i]));
}

// An optional step nobody has worked on: said as optional, not as left behind.
const optionalNotBegun = (ws, step) => isOptional(step) && !stepState(ws, step)?.started;

// It stays optional with some work in it, until its count is full.
export const optionalNotDone = (ws, step) => isOptional(step) && !atItsEnd(ws, step);

// Saturation is judged category by category, also by somebody who has only
// looked: "4 categories not saturated" is not a step not started.
const judgedPieceByPiece = (ws, step) => step.tool === 'newCodesCurve' && Boolean(whatIsLeft(ws, step));

// A step of the method that nobody has worked on.
export const nothingDone = (ws, step) => stepState(ws, step)?.started === false && !isOptional(step) && !isLeftOut(ws, step) && !isEnough(ws, step) && !judgedPieceByPiece(ws, step);

// Of the steps passed, the ones with nothing done.
export function passedWithNothingDone(ws) {
  return passedSteps(ws).filter((i) => nothingDone(ws, ws.routeNav.steps[i]));
}

// What such a step says. De-identify says how many words are left.
export const notStartedWords = (ws, step) => (step.tool === 'deidentify' && whatIsLeft(ws, step)) || NOT_STARTED;

// A coding step whose every answer is opened is at its end for this, also while
// the one opened last has no code. A step with no total ("40 answers opened so
// far"), or a first coding with answers left for a later step, has no end
// anyone can count: the person says when it is time to go on.
export function atItsEnd(ws, step) {
  try {
    const progress = stepProgress(ws, step);
    if (progress.enough) return true;
    if (readsUnfinishedSample(ws)) return false;
    if (progress.part) return laterCodingBegun(ws);
    return isFull(progress) || (isCoding(step.tool) && progress.share > 0 && !progress.open && everyAnswerOpened(ws, step));
  } catch { return false; }
}

function everyAnswerOpened(ws, step) {
  const { done, of, open } = codingStepCount(ws, step);
  return !open && done >= of;
}

// Once the remaining answers are being coded in their own step, the first
// coding is behind (29 Dec 2026: Continue led grounded theory students back to
// Initial coding, which said that the rest is coded in step 3).
const laterCodingBegun = (ws) => ws.routeNav.steps.some((step, i) => isLaterCoding(ws.routeNav.steps, i) && stepState(ws, step)?.started);

// Answers chosen for a category, and not all read: Continue goes back to them
// (ui/suggestedStep.js).
export function readsUnfinishedSample(ws) {
  const sample = ws.patternScope?.()?.sample;
  return Boolean(sample && !sample.again) && sample.ids.some((id) => !ws.project.readAnswers.has(id));
}
