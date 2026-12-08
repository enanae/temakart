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
  'qca/mayringInductive': 'trial coding on part of the material (Schreier 2012; Mayring 2014: revise the categories after 10 to 50% of the material)',
  dca: 'trial coding on part of the material (Mayring 2014; Schreier 2012)',
  hyb: 'testing the code manual on a sample before applying it to all answers (Fereday and Muir-Cochrane 2006)',
  fw: 'coding the first transcripts before writing the working analytical framework (Gale and colleagues 2013)',
  'quant/emergent': 'drafting the codebook on a sample of the answers (Neuendorf 2017, emergent coding; Züll 2016)',
  'ta/codebook': 'an initial template from a subset of the data, applied to the rest (King 2012)',
  'gt/constructivist': 'initial coding of early data, then focused coding of the rest (Charmaz 2014)',
};

// The source sentence for a method ({ id, kind }), or null for the whole file.
export function sampleSourceOf(method) {
  if (!method) return null;
  return SOURCES[`${method.id}/${method.kind}`] ?? SOURCES[method.id] ?? null;
}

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
  const next = random(seed);
  const shuffled = [...all];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const chosen = new Set(shuffled.slice(0, size));
  return { students: all.filter((id) => chosen.has(id)), seed, of: all.length };
}
