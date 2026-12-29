// The reliability sample of the two-coder check, and recoding it yourself
// (intracoder agreement). Split from coders.js on code-health day (plan 2,
// Lane B); coders.js re-exports everything here.
import { condensedOf, partUnit } from './meaningUnits.js';
import { sameName } from './names.js';
import { isReadForCoding } from './readForCoding.js';
import { mixedOrder } from './answers.js';
import { bringInPartner, scoresLine, without } from './coders.js';

// The coding step's Read choice for the sample (project.codingPattern).
export const RELIABILITY = 'reliability';
// Reliability is checked on a random sample (Neuendorf 2017; O'Connor and
// Joffe 2020 suggest 10 to 25 %). The coding step already serves answers
// in a fixed random order made from each answer's id (mixedOrder), the
// same on every computer with the same file. The sample is the first
// `size` answers of that order, so two coders get the same sample without
// agreeing on a list, and nothing new needs explaining.

// At least 10 % and at least 50 answers (Neuendorf 2017), never more than
// there are.
export const defaultSampleSize = (total) => Math.min(total, Math.max(50, Math.ceil(total / 10)));

// The ids of the first `size` answers in the fixed random order.
export function reliabilitySample(answerIds, size) {
  return mixedOrder(answerIds).slice(0, Math.max(0, size)).map((i) => answerIds[i]);
}

// The sample's ids as a Set, or null when no sample is set.
export const sampleSet = (project) => (project.coders.sample ? new Set(project.coders.sample.ids) : null);

// Sets the sample to the first `size` answers. answerIds: every answer in
// the file. Returns the sample.
// Design round 53: answerIds leaves out the answers of the students the
// codes were drafted on (the first sample), when there was one: agreement
// tested on answers a coder built the codes from looks better than it is.
// skip: those students' ids, kept with the sample and sent in the codebook
// file, so the partner's app leaves out the same students.
// drafted: the answers the codebook was drafted on where there was no first
// sample (answersDraftedOn), { ids, leftOut }, kept the same way.
export function setSample(project, answerIds, size, { skip = [], drafted = null } = {}) {
  const n = Math.round(Number(size));
  if (!Number.isFinite(n) || n < 1) throw new Error('Type how many answers the sample should have.');
  const capped = Math.min(n, answerIds.length);
  project.coders.sample = { size: capped, ids: reliabilitySample(answerIds, capped), ...(skip.length ? { skip: [...skip] } : {}), ...(drafted?.ids.length ? { drafted } : {}) };
  const share = Math.round((100 * capped) / answerIds.length);
  const outside = skip.length ? `, outside the first sample of ${skip.length} students` : drafted?.leftOut ? `, without the ${drafted.ids.length} answers the codebook was drafted on` : '';
  project.history.add(`Reliability sample: the first ${capped} of ${answerIds.length} answers (${share} %) in the coding step’s random order${outside}`);
  return project.coders.sample;
}

// Plan 8, part 2: the answers coded before the codebook was written, for a
// method that drafts its codebook from the data and then tests it. Coding
// serves answers in the order the sample is taken from, so without this the
// sample was those very answers. tools: the route's, in order.
export function answersDraftedOn(project, tools, answerIds) {
  const draftedAt = tools.indexOf('preliminaryCoding');
  if (draftedAt < 0 || tools.indexOf('intercoder') < draftedAt) return [];
  const used = usedInEarlierRounds(project);
  return answerIds.filter((id) => isReadForCoding(project, id) && !project.laterAnswers.has(id) && !used.has(id));
}

// O'Connor and Joffe (2020): a sample is 10 to 25 % of the data. With less
// than that left, the drafting answers stay in and the sample says so.
const LEAST_LEFT = 0.1;

// { ids, leftOut } for setSample. answerIds: the answers there are to draw from.
export function draftedFor(project, tools, answerIds) {
  const ids = answersDraftedOn(project, tools, answerIds);
  return { ids, leftOut: ids.length > 0 && answerIds.length - ids.length >= LEAST_LEFT * answerIds.length };
}

// ---- Design round 56: checks protected from what they check ----

// Krippendorff (2019): decide the smallest acceptable alpha before the
// test. The default offered is his 0.800.
export const DEFAULT_BAR = 0.8;

// Sets the smallest acceptable alpha. Logged with whether the scores had
// been seen, since a bar set after them protects nothing.
export function setBar(project, value, at = Date.now()) {
  const alpha = Math.round(Number(value) * 1000) / 1000;
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha > 1) throw new Error('Type an alpha between 0 and 1, such as 0.80.');
  if (project.coders.bar?.alpha === alpha) return false;
  project.coders.bar = { alpha, at };
  const seen = project.coders.partner && project.coders.partner.at <= at;
  project.history.add(`Set the smallest acceptable Krippendorff’s alpha at ${alpha.toFixed(2)}, ${seen ? 'after' : 'before'} the agreement scores were seen`);
  return true;
}

// Whether the bar was set before the partner's coding was compared.
export const barFirst = (project) => Boolean(project.coders.bar && (!project.coders.partner || project.coders.bar.at <= project.coders.partner.at));

// The answer ids of earlier rounds' samples, which a new sample leaves out.
export const usedInEarlierRounds = (project) => new Set(project.coders.earlier.flatMap((e) => e.ids));

// When the next round of the loop starts after the two codings were
// compared: the sample is kept aside and the comparison closed, so the
// next round's agreement is tested on answers the codebook was not just
// revised on. The scores are kept with it, for the methods section draft. Returns whether it did.
export function keepSampleAside(project, round, at = Date.now()) {
  const { sample, partner } = project.coders;
  if (!sample || !partner || partner.self) return false;
  project.coders.earlier = [...project.coders.earlier, { round, at, ids: [...sample.ids], scores: scoresLine(project) }];
  project.coders.sample = null;
  project.coders.partner = null;
  project.coders.decisions = {};
  project.coders.recode = null;
  project.history.add(`Kept round ${round}’s reliability sample of ${sample.ids.length} answers aside; the next sample is drawn from other answers`);
  return true;
}

// Codings applied from the computer's suggestions after the two codings
// were compared: the test did not include them (Lombard et al. 2002).
export function suggestedAfterTest(project) {
  const after = project.coders.partner?.at;
  if (!Number.isFinite(after)) return 0;
  return Object.values(project.suggested.byAnswer).reduce((n, codes) => n + Object.values(codes).filter((v) => v.at > after).length, 0);
}

// Whether the coder has judged a sample answer. Opened and left without a code
// is a judgement too: where the other coding has a value, the two disagree.
const isJudged = (project, id) => project.readAnswers.has(id) || project.codes.codesOf(id).length > 0;

// How far the sample is coded: { done, size }. An answer counts once it is
// read or coded.
export function sampleProgress(project) {
  const sample = project.coders.sample;
  if (!sample) return null;
  const done = sample.ids.filter((id) => isJudged(project, id)).length;
  return { done, size: sample.ids.length };
}

// Recode the sample yourself (intracoder agreement, Mayring 2014): keeps
// the first coding of the sample, then takes the codes off those answers
// and marks them unread, so they are coded again without seeing the first
// codes. The first coding comes back with Restore my first coding, or
// answer by answer when the two are compared.
export function recodeSample(project, at = Date.now()) {
  const sample = project.coders.sample;
  if (!sample) throw new Error('Set the sample first.');
  const answers = {};
  for (const id of sample.ids) {
    const whole = [...project.codes.wholeCodesOf(id)];
    const parts = project.codes.segmentsOf(id).flatMap((seg) => seg.codes.map((code) => ({ from: seg.from, to: seg.to, code, condensed: condensedOf(project.judgements, partUnit(seg)) })));
    answers[id] = { whole, parts, read: project.readAnswers.has(id) };
    clearAnswer(project, id);
  }
  project.coders.recode = { at, answers };
  project.coders.partner = null;
  project.coders.decisions = {};
  project.history.add(`Recode the sample yourself: kept the first coding of the ${sample.ids.length} sample answers and removed their codes, to code them again (intracoder agreement)`);
}

// Setting codes aside is no change of mind about them, so an answer cleared
// here has not been gone back to (core/changedToday.js).
function clearAnswer(project, id) {
  const before = project.goneBackTo[id];
  for (const seg of [...project.codes.segmentsOf(id)]) for (const code of [...seg.codes]) project.uncodeSegment(seg.id, code);
  for (const code of [...project.codes.wholeCodesOf(id)]) project.uncodeWhole(id, code);
  project.readAnswers.delete(id);
  if (before) project.goneBackTo[id] = before;
  else delete project.goneBackTo[id];
}

function putBack(project, id, kept) {
  for (const code of kept.whole) project.codeAnswer(id, code);
  for (const p of kept.parts) {
    const { segment } = project.codeSegment(id, p.from, p.to, p.code);
    if (segment && p.condensed && !condensedOf(project.judgements, partUnit(segment))) project.condenseUnit(partUnit(segment), p.condensed);
  }
  if (kept.read) project.readAnswers.add(id);
}

// Puts the first coding back and ends the recoding: codes given since on
// the sample answers are taken off.
export function undoRecode(project) {
  const recode = project.coders.recode;
  if (!recode) return;
  for (const [id, kept] of Object.entries(recode.answers)) { clearAnswer(project, id); putBack(project, id, kept); }
  project.coders.recode = null;
  project.history.add('Restored my first coding of the sample; the recoding was dropped');
}

// Compares the second coding of the sample with the first, as with a
// partner's file: the first coding is "theirs", now is "mine". Returns
// { both, differ }. keepFirst: the first coding stays the project's own (the
// final test: what is tested is the coding the results are counted from).
export function compareWithFirstCoding(project, lengthOf = null, at = Date.now(), { keepFirst = false } = {}) {
  const recode = project.coders.recode;
  if (!recode) throw new Error('Recode the sample first.');
  const coding = {};
  const whole = {};
  const segments = {};
  for (const [id, kept] of Object.entries(recode.answers)) {
    if (!isJudged(project, id)) continue;
    coding[id] = [];
    for (const code of [...kept.whole, ...kept.parts.map((p) => p.code)]) if (!coding[id].some((c) => sameName(c, code))) coding[id].push(code);
    whole[id] = [...kept.whole];
    segments[id] = kept.parts.map(({ from, to, code }) => ({ from, to, code }));
  }
  const day = new Date(recode.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  const result = bringInPartner(project, { coder: `Your first coding (${day})`, model: '', fingerprint: '', coding, whole, segments, book: null }, '', at, lengthOf, { self: true });
  if (keepFirst) for (const [id, kept] of Object.entries(recode.answers)) { clearAnswer(project, id); putBack(project, id, kept); }
  // Last: until here the codes set aside still count as the project's.
  project.coders.recode = null;
  return result;
}

// The sample in words for a file, or '' with none: its size and its answer
// ids, so a supervisor can check it (design round 43 walk: Hilde).
export function sampleLine(project) {
  const sample = project.coders.sample;
  return sample ? `${sample.ids.length} answers, the first in temakart’s fixed random order: ${sample.ids.join(', ')}` : '';
}
