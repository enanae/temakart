// Design round 42 (8 Dec 2026): the first hour as one path. Every step used
// to count against the whole file ("5 of 1,195 answers coded"), so no step
// had an end a new student could reach, and nothing said how much was
// enough before the next step. Many methods answer that themselves: the
// codes or the framework are developed on part of the material, then the
// remaining answers are coded with them. Where a method's sources say so,
// the project starts with a first sample: a random tenth of the students,
// at least five. Each step counts that sample until the person turns to
// the remaining answers. Where the sources say to work on the whole data
// set (reflexive thematic analysis, phenomenography, summative counts,
// computational grounded theory), there is no first sample.

export const SHARE = 0.1;
export const MIN_STUDENTS = 5;

// The method's source for developing the codes on part of the material,
// by method id or "method/kind"; a method not listed works on the whole file.
// Coding reliability and a priori quantitative content analysis are left
// out (emergent coding drafts its code frame on a sample, design round 53): their
// routes already have the sample as steps (two coders code a sample, then
// code the rest), so a second way to do it would only compete.
const SOURCES = {
  // Method review (8 Dec 2026, QCA Q4, second pass): only Mayring's
  // inductive category formation revises the categories after part of the
  // material. Elo and Kyngäs, Graneheim and Lundman and Malterud prescribe
  // no trial coding, so they start on the whole file; the Method panel can
  // still switch a first sample on, with a neutral source line.
  'qca/mayringInductive': 'trial coding on part of the material (Schreier 2012; Mayring 2014: revise the categories after 10 to 50 % of the material)',
  'dca/mayringDeductive': 'trial coding on part of the material (Mayring 2014: revise the coding guideline after 10 to 50 % of the material)',
  dca: 'trial coding on part of the material (Mayring 2014; Schreier 2012)',
  hyb: 'the test of the codebook on a few answers before the remaining answers are coded (Fereday and Muir-Cochrane 2006, stage 2)',
  fw: 'coding the first transcripts before writing the working analytical framework (Gale et al. 2013)',
  'quant/emergent': 'drafting the codebook on a sample of the answers (Neuendorf 2017, emergent coding; Züll 2016)',
  'ta/codebook': 'an initial template from a subset of the data, applied to the remaining answers (King 2012)',
  'gt/constructivist': 'initial coding of early data, then focused coding of the remaining answers (Charmaz 2014)',
  // Plan 8: open coding starts on a part. Glaser ends it at the core category;
  // Strauss and Corbin choose the next data by what the categories lack.
  'gt/classic': 'open coding until a core category is found, then selective coding of the remaining answers (Glaser 1978; Glaser and Holton 2004)',
  'gt/straussian': 'open coding of the first data, then theoretical sampling (Strauss and Corbin 1990)',
};

// Design round "Show when a step is done enough" (14 Dec 2026): what the
// method expects of its first sample, in its source's words, for the one
// line under the step's title. Same keys as SOURCES.
const SAMPLE_RULES = {
  'qca/mayringInductive': 'Mayring 2014: code the first sample, then revise the categories',
  // Hsieh and Shannon ask for no first sample (method check, plan 5 week 4).
  'dca/mayringDeductive': 'Mayring 2014: code the first sample, then revise the coding guideline',
  dca: 'Schreier 2012: trial coding on the first sample, then revise the codebook',
  hyb: 'Fereday and Muir-Cochrane 2006: try the codebook on the first sample, then revise it',
  fw: 'Gale et al. 2013: code the first sample, then write the framework',
  'quant/emergent': 'Neuendorf 2017: draft the codebook on the first sample',
  'ta/codebook': 'King 2012: code the first sample, then make the first template',
  'gt/constructivist': 'Charmaz 2014: initial coding on the first sample, then focused coding',
  'gt/classic': 'Glaser and Holton 2004: code openly until you have a core category',
  'gt/straussian': 'Strauss and Corbin 1990: code the first sample openly, then choose what to code next',
};

// The rule for a method ({ id, kind }) with a first sample, or null.
export function sampleRuleOf(method) {
  if (!method) return null;
  return SAMPLE_RULES[`${method.id}/${method.kind}`] ?? SAMPLE_RULES[method.id] ?? null;
}

// What a source says about which students come first, where it says so.
const SAMPLE_CHOICE = {
  'ta/codebook': 'Brooks et al. (2015) start from accounts that are as varied as possible.',
};
export const sampleChoiceOf = (method) => SAMPLE_CHOICE[`${method?.id}/${method?.kind}`] ?? '';

// The source sentence for a method ({ id, kind }), or null for the whole file.
export function sampleSourceOf(method) {
  if (!method) return null;
  return SOURCES[`${method.id}/${method.kind}`] ?? SOURCES[method.id] ?? null;
}

// The credit for a sample that is drawn, in this version's words: a project
// keeps the words it was drawn with, and a credit can be corrected since
// (plan 9). The kept words stand where the method has none.
export const creditOf = (method, sample) => sampleSourceOf(method) ?? sample.source;

// A small seeded generator (mulberry32), so a sample can be drawn again
// from its seed and written in the audit trail.
function random(seed) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// The list in a random order, the same for the same seed (Fisher and Yates).
export function shuffled(list, seed) {
  const next = random(seed);
  const order = [...list];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

// How many students a first sample takes from n, or 0 when the file is too
// small for a sample to leave anything to code afterwards.
export function sampleSize(n, share = SHARE) {
  const size = Math.max(MIN_STUDENTS, Math.round(n * share));
  return size >= n ? 0 : size;
}

// personIds: every student in the file. Returns { students, seed, of } or
// null when the file is too small. The students keep file order.
export function drawSample(personIds, seed, share = SHARE) {
  const all = [...new Set(personIds)];
  const size = sampleSize(all.length, share);
  if (!size) return null;
  const chosen = new Set(shuffled(all, seed).slice(0, size));
  return { students: all.filter((id) => chosen.has(id)), seed, of: all.length };
}

// Design round 49 (8 Dec 2026): the steps the first sample is worked in,
// as a bracket { from, to, loop, foot } over the route's steps ({ tool,
// inLoop }), or null. A defined loop is the bracket; otherwise the sample's
// reading and coding steps up to the codebook. foot: the bracket ends in
// the one move on to the remaining answers, unless the method has its own
// step for it: grounded theory's Focused or Selective coding, or (journey walk, 8 Dec,
// cause 1: two doors to one job) a coding step after the bracket, such as
// "Code all answers" or framework Indexing (sampleEndOf).
const SAMPLE_TOOLS = ['familiarisation', 'readCode', 'codeCards', 'preliminaryCoding'];
const CODE_REST = 'readCode';
// The step that takes the coding on to the remaining answers: Charmaz's focused
// coding, or Glaser's selective coding, which comes before the categories are
// related. In Strauss and Corbin it comes after, to integrate them.
// Its place in the route, or -1.
export function restCodingAt(steps) {
  const at = (tool) => steps.findIndex((step) => step.tool === tool);
  if (at('focusedCoding') >= 0) return at('focusedCoding');
  return at('selectiveCoding') < at('relate') ? at('selectiveCoding') : -1;
}

export function bracketOf(steps, sample) {
  let from = steps.findIndex((step) => step.inLoop);
  let to = steps.findLastIndex((step) => step.inLoop);
  if (from < 0 && sample) {
    from = steps.findIndex((step) => SAMPLE_TOOLS.includes(step.tool));
    to = from;
    while (from >= 0 && to + 1 < steps.length && SAMPLE_TOOLS.includes(steps[to + 1].tool)) to += 1;
  }
  if (from < 0) return null;
  const foot = Boolean(sample) && restCodingAt(steps) < 0 && sampleEndOf(steps, { from, to }) < 0;
  return { from, to, loop: Boolean(steps[from].inLoop), foot };
}

// The step where the first sample ends and the remaining answers are
// coded: the first coding step after the bracket, or -1.
export function sampleEndOf(steps, bracket = bracketOf(steps, true)) {
  if (!bracket) return -1;
  const at = steps.slice(bracket.to + 1).findIndex((step) => step.tool === CODE_REST);
  return at < 0 ? -1 : bracket.to + 1 + at;
}
