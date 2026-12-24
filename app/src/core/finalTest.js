// Plan 7, part 1: agreement tested a second time, on answers from the main
// coding. Lombard, Snyder-Duch and Bracken (2002) ask for a pilot test before
// the main coding and then a test on a sample of the full coding, whose
// levels are the ones to report.
//
// The final test keeps its own record (project.finalCoders), so the pilot
// test's sample, comparison and decisions stay as they were. Both records are
// a CoderWork, and everything the pilot test does (coders.js) works on the
// final one through atFinalTest(project).
import { shuffled } from './firstSample.js';
import { reliabilitySampleSize } from './hypotheses.js';
import { usedInEarlierRounds } from './codingSample.js';
import { scoresLine } from './coders.js';

export const FINAL_TEST = 'finalReliability'; // the step's tool, and the coding step's Read choice

// The same project, with the final test's record where the pilot test's is.
// Reading and changing anything else reaches the project itself.
export function atFinalTest(project) {
  return new Proxy(project, {
    get: (target, key) => (key === 'coders' ? target.finalCoders : Reflect.get(target, key, target)),
  });
}

export const testsFinalCoding = (method) => method?.id === 'quant';

// The record of the latest test: the final one once it is compared.
export const atLatestTest = (project) => (project.finalCoders.tested ? atFinalTest(project) : project);

// The answers the sample can be drawn from: coded, and in no earlier test.
// skip: a Set of answer ids the codebook was drafted on.
export function finalPool(project, answerIds, skip = new Set()) {
  const inPilot = new Set([...(project.coders.sample?.ids ?? []), ...usedInEarlierRounds(project)]);
  const inFinal = usedInEarlierRounds(atFinalTest(project));
  return answerIds.filter((id) => !skip.has(id) && !inPilot.has(id) && !inFinal.has(id) && project.codes.codesOf(id).length > 0);
}

// Lombard et al. (2002): at least 50, or 10 % of the full sample; and Lacy
// and Riffe's (1996) least for the file. Never more than there are.
export const finalSampleSize = (pool, fileSize) => Math.min(pool, Math.max(50, Math.ceil(fileSize / 10), reliabilitySampleSize(fileSize)));

const canRedraw = ({ partner, recode }) => !partner && !recode;

// pool: from finalPool. The draw has a seed of its own: answers are coded in
// the order of mixedOrder, whose first ones are those coded first, and this
// test is there to see the late codings too.
export function drawFinalSample(project, pool, size, seed = Date.now() % 2147483647) {
  const wanted = Math.round(Number(size));
  if (!Number.isFinite(wanted) || wanted < 1) throw new Error('Type how many answers the sample should have.');
  if (!pool.length) throw new Error('No answers from the main coding to draw from yet.');
  const coders = project.finalCoders;
  if (!canRedraw(coders)) return coders.sample;
  const ids = shuffled(pool, seed).slice(0, wanted);
  coders.sample = { size: ids.length, ids, of: pool.length };
  project.history.add(`Reliability after coding (final): drew ${ids.length} of the ${pool.length} answers coded in the main coding at random (seed ${seed})${project.coders.sample ? ', none from the pilot test' : ''}`);
  return coders.sample;
}

// The sample a partner drew, named in their codebook file.
export function receiveFinalSample(project, ids) {
  if (!ids.length || !canRedraw(project.finalCoders)) return 0;
  project.finalCoders.sample = { size: ids.length, ids: [...ids], received: true };
  project.history.add(`Reliability after coding (final): the codebook file named ${ids.length} answers to code for the final test`);
  return ids.length;
}

// A changed codebook, or agreement that was too low, is tested on new
// answers. The scores so far are kept, and reported with the next.
export function testFinalAgain(project, at = Date.now()) {
  const coders = project.finalCoders;
  if (!coders.sample || !coders.partner) return false;
  coders.earlier = [...coders.earlier, { round: project.round, at, ids: [...coders.sample.ids], scores: scoresLine(atFinalTest(project)) }];
  Object.assign(coders, { sample: null, partner: null, decisions: {}, recode: null });
  project.history.add('Reliability after coding (final): kept this test’s results; the next sample is drawn from other answers');
  return true;
}
