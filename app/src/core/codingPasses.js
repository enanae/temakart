// Plan 6, week 3: methods that code twice. The first coding step is open
// coding, a framework, template or codebook is then made from it, and a later
// step codes the remaining answers with that. Both steps showed the whole
// file's count, so Indexing looked three quarters done before it was begun.
// Gale et al. (2013, stage 5): the working framework "is then applied by
// indexing subsequent transcripts", so the later step counts the answers that
// the first one left, and the first one ends where the framework begins.
import { codingProgress, isReadForCoding } from './readForCoding.js';

const FIRST = 'preliminaryCoding';
const LATER = 'readCode';

// { first, later }: the places of the two coding steps in the route, or null
// for a method that codes once.
function codingPassesOf(steps) {
  const first = steps.findIndex(({ tool }) => tool === FIRST);
  const later = steps.findIndex(({ tool }, i) => first >= 0 && i > first && tool === LATER);
  return later < 0 ? null : { first, later };
}

export const isLaterCoding = (steps, at) => codingPassesOf(steps)?.later === at;

// The first coding is over once the framework, template or codebook made from
// it holds work, or an answer is coded on the later step.
function firstCodingEnded(project, steps, { first, later }) {
  if (project.laterAnswers.size) return true;
  return steps.slice(first + 1, later).some(({ label, tool }) => project.workedSteps.has(label) || (tool === 'categories' && project.categories.categories.length > 0));
}

// Which answers a coding step goes through.
export const PART = Object.freeze({ FIRST: 'first', REMAINING: 'remaining' });

// { answers, part } for a coding step, or null where it has the whole file. An answer opened before the project kept laterAnswers counts
// as the first coding's, which claims nothing for the later step.
export function answersOfCodingStep(project, answers, steps, step) {
  const passes = codingPassesOf(steps);
  if (!passes || !firstCodingEnded(project, steps, passes)) return null;
  const inFirst = ({ id }) => isReadForCoding(project, id) && !project.laterAnswers.has(id);
  if (steps[passes.first] === step) return { answers: answers.filter(inFirst), part: PART.FIRST };
  if (steps[passes.later] === step) return { answers: answers.filter((answer) => !inFirst(answer)), part: PART.REMAINING };
  return null;
}

// codingProgress for one coding step, with its part, or null.
export function codingStepProgress(project, answers, steps, step, isCoded) {
  const own = answersOfCodingStep(project, answers, steps, step);
  return { ...codingProgress(project, own?.answers ?? answers, isCoded), part: own?.part ?? null };
}

// What the method expects of the later step, for the line under its title.
const LATER_RULES = {
  fw: 'Gale et al. 2013: apply the working framework to the answers that follow',
  'ta/codebook': 'King 2012: apply the template to the remaining answers, and revise it as you go',
};
export const laterCodingRule = (method) => LATER_RULES[`${method?.id}/${method?.kind}`] ?? LATER_RULES[method?.id]
  ?? 'code the remaining answers, and the first ones again if the codebook changed';
