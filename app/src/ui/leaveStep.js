// What the first press of Next says about the step being left (Ane's "Warn
// once, never block"; ui/nextWarn.js shows it): how far its own count is,
// what the method's source asks for that is missing (core/methodChecks.js),
// or that nothing is done on it. Split from frameRail.js in plan 5, week 4.
import { unmetOnLeaving } from '../core/methodChecks.js';
import { deidCount, stepProgress, isView, stepCount, stepRule } from './stepProgress.js';
import { warnWords, emptyWords, methodSays, FAR, LATER } from './nextWarn.js';
import { sourceOnStep } from '../core/stepNeed.js';
import { canLeaveOut, isWaitedFor } from './passedSteps.js';
import { notCompared } from './coding/answersUnderCode.js';

// { words, says, go, leaveOut }, or null when nothing is said. leaveOut: the
// step can be left out from here.
export function leavingSays(ws, step) {
  if (!isWaitedFor(ws, step)) return notCompared(ws);
  const said = whatIsMissing(ws, step);
  if (!said || !canLeaveOut(ws, step)) return said;
  const source = sourceOnStep(ws.project.method, step.tool);
  return { ...said, ...(source && { says: source }), go: LATER, leaveOut: true };
}

function whatIsMissing(ws, step) {
  const count = stepCount(ws, step);
  const far = count ? warnWords(count, stepRule(ws.project.method, count)) : '';
  if (far) return { words: far, ...methodSays(ws.project.method, situationOf(step, far)) };
  const unmet = unmetOnLeaving(ws.project, step.tool);
  if (unmet) return unmet;
  const open = notCompared(ws);
  if (open) return open;
  const words = count ? '' : untouched(ws, step);
  return words ? { words, ...methodSays(ws.project.method, situationOf(step, words)) } : null;
}

// Which of the method's answers fits the step being left (week 4).
function situationOf(step, words) {
  if (step.tool === 'familiarisation') return 'read';
  if (step.tool === 'deidentify') return 'deidentify';
  if (step.tool === 'hypotheses') return 'hypotheses';
  if (step.tool === 'readCode' || step.tool === 'preliminaryCoding') return 'code';
  return 'other';
}

// A step with no count of its own, left with nothing done. Views (reading
// is their work) and De-identify (a file with no names is done untouched,
// see thinInput) are never asked about.
function untouched(ws, step) {
  if (step.tool === 'deidentify') return uncheckedWords(ws);
  if (isView(step.tool) || !step.number) return '';
  // Mayring 2014: before inductive category formation the step's work is
  // the selection criterion (core/methodChecks.js asks for it), not codes.
  if (step.tool === 'codeCards' && ws.project.method?.kind === 'mayringInductive' && beforeCoding(ws, step)) return '';
  const progress = stepProgress(ws, step);
  return progress.share === undefined && !progress.worked ? emptyWords(step.tool, ws.project) : '';
}

// Week 4 (fresh eyes, about 11 of 18 reads): De-identify was left at 0 of
// 15 found words with nothing said, and a name showed up two steps later.
// It asks like any step far from done; a file with no names found is done
// untouched and never asks.
function uncheckedWords(ws) {
  const count = deidCount(ws);
  if (!count?.of || count.done / count.of >= FAR) return '';
  const left = count.of - count.done;
  return `${left.toLocaleString('en-GB')} found word${left === 1 ? '' : 's'} not checked yet.`;
}

function beforeCoding(ws, step) {
  const { steps } = ws.routeNav;
  const coding = steps.findIndex((s) => s.tool === 'readCode');
  return coding >= 0 && steps.indexOf(step) < coding;
}
