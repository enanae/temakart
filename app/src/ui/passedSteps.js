// Plan 5, week 1: which steps a person has gone past with nothing done, or
// with part of the work left. The list of steps, the Overview and the report
// all ask here, so they name the same steps with the same words (Nielsen's
// heuristic 4, consistency).
import { leftBehind } from '../core/enough.js';
import { whatIsLeft } from './whatIsLeft.js';
import { stepProgress, stepCount, codingStepCount, isCoding, isFull, isStarted, isView } from './stepProgress.js';

export const NOT_STARTED = 'Not started';
// A step temakart adds is no gap in the method, so it is never said to be left
// behind. De-identify is not optional: it protects the people who answered.
export const OPTIONAL = 'Optional';
export const isOptional = (step) => Boolean(step?.added) && step.tool !== 'deidentify';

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
  return leftBehind(steps, (i) => stepState(ws, steps[i]), current).filter((i) => !optionalNotBegun(ws, steps[i]));
}

// An optional step nobody has worked on: said as optional, not as left behind.
const optionalNotBegun = (ws, step) => isOptional(step) && !stepState(ws, step)?.started;

// It stays optional with some work in it, until its count is full.
export const optionalNotDone = (ws, step) => isOptional(step) && !atItsEnd(ws, step);

// Saturation is judged category by category, also by somebody who has only
// looked: "4 categories not saturated" is not a step not started.
const judgedPieceByPiece = (ws, step) => step.tool === 'newCodesCurve' && Boolean(whatIsLeft(ws, step));

// A step of the method that nobody has worked on.
export const nothingDone = (ws, step) => stepState(ws, step)?.started === false && !isOptional(step) && !judgedPieceByPiece(ws, step);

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
function atItsEnd(ws, step) {
  try {
    const progress = stepProgress(ws, step);
    if (progress.part) return false;
    return isFull(progress) || (isCoding(step.tool) && progress.share > 0 && !progress.open && everyAnswerOpened(ws, step));
  } catch { return false; }
}

function everyAnswerOpened(ws, step) {
  const { done, of, open } = codingStepCount(ws, step);
  return !open && done >= of;
}

// Where the work goes on after a stop at this step: the step itself, or, when
// its count is full, the next one whose count is not.
export function carryOnFrom(ws, at) {
  const { steps } = ws.routeNav;
  if (!atItsEnd(ws, steps[at])) return at;
  const next = steps.findIndex((step, i) => i > at && step.home && step.number && !atItsEnd(ws, step));
  return next < 0 ? at : next;
}
