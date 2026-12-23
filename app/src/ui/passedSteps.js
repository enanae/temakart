// Plan 5, week 1: which steps a person has gone past with nothing done, or
// with part of the work left. The list of steps, the Overview and the report
// all ask here, so they name the same steps with the same words (Nielsen's
// heuristic 4, consistency).
import { leftBehind } from '../core/enough.js';
import { stepProgress, stepCount, isFull, isStarted, isView } from './stepProgress.js';

export const NOT_STARTED = 'Not started';
// Comparing groups is temakart's own step and has nothing to finish, so a
// person who has gone past it is told that it is no gap in the method.
export const OPTIONAL = 'Optional';
export const isOptional = (step) => step?.tool === 'compare' && Boolean(step.added);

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
  return leftBehind(steps, (i) => stepState(ws, steps[i]), current);
}

// Of those, the ones with nothing done.
export function passedWithNothingDone(ws) {
  return passedSteps(ws).filter((i) => !stepState(ws, ws.routeNav.steps[i]).started);
}
