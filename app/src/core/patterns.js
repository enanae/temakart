// Design round 31 (7 Dec 2026): what travels along Nelson's computational
// grounded theory route. In Pattern detection the person reads a cluster
// or topic and may give it a name: that makes it a pattern. In Pattern
// refinement the pattern is a reading list, most typical answer first
// (Nelson 2020: guided deep reading). The first code the person adds while
// reading a pattern makes a category with the pattern's name; the category
// holds only codes the person applied, so the computer still codes nothing
// (Carlsen and Ralund 2022). A name is provisional: it can be changed or
// cleared, and codes can be moved to other categories later.
//
// Kept with the project's computational tool settings, with answer ids
// only (no answer text):
//   { id, name, k, runAt, answerIds: [most typical first], categoryId,
//     checked: { answerId: fits } (design round 42), half, sample,
//     from (backlog 5.6) }
import { sameName } from './names.js';
import { cohenKappa } from './agreement.js';

// Plan 8 part 3: what the researcher decided on a pattern after its checks.
export const PATTERN_CHOICE = Object.freeze({ CONFIRMED: 'confirmed', READING: 'reading', REJECTED: 'rejected' });
const testOf = (t) => (Number.isInteger(t?.n) && (t.alpha === null || Number.isFinite(t.alpha)) ? { alpha: t.alpha, n: t.n, pass: t.pass === true, inPattern: t.inPattern ?? null, left: t.left ?? 0, at: t.at ?? null } : null);
const decisionOf = (d) => (Object.values(PATTERN_CHOICE).includes(d?.choice) ? { choice: d.choice, why: typeof d.why === 'string' ? d.why : '', at: d.at ?? null } : null);

// The reading scope for "the answers in no named pattern".
export const UNNAMED = 'unnamed';

// 9 Dec (Ane: imported codes mixed with the patterns): in Nelson's route
// the patterns come from the computer and the person's reading of them, so
// codes imported from the data file are earlier coding. They stay in the
// project, but Pattern refinement does not count them as its work
// (project.ownCodedCount) and the second test does not learn from them
// (project.ownCodesOf).
export const keepsImportedApart = (method) => method?.id === 'gt' && method?.kind === 'computational';

const clean = (p) => p && typeof p.id === 'string' && typeof p.name === 'string' && p.name.trim()
  && Number.isInteger(p.k) && Array.isArray(p.answerIds);

export function patternsOf(json) {
  if (!Array.isArray(json)) return [];
  return json.filter(clean).map((p) => ({
    id: p.id, name: p.name.trim(), k: p.k, runAt: p.runAt ?? null,
    answerIds: p.answerIds.filter((x) => typeof x === 'string'), categoryId: p.categoryId ?? null,
    checked: checkedOf(p.checked),
    // Design round 56: whether the check's inside half was held out (drawn
    // from answers not read in refinement), and the optional bar set
    // before the first answer was decided ({ placed, of, at }).
    // Backlog 2.4: the codes that stand for the pattern in its second test.
    ...(Array.isArray(p.codes) ? { codes: p.codes.filter((x) => typeof x === 'string') } : {}),
    ...(typeof p.heldOut === 'boolean' ? { heldOut: p.heldOut } : {}),
    ...(p.bar && Number.isInteger(p.bar.placed) && Number.isInteger(p.bar.of) && Number.isFinite(p.bar.at) ? { bar: { placed: p.bar.placed, of: p.bar.of, at: p.bar.at } } : {}),
    // Backlog 5.6: answers from each side, chosen before the first
    // decision; the blind sample, fixed at the first decision so a second
    // coder can check the same answers; who named a pattern that came in
    // from another coder's file to check.
    ...(SAMPLE_HALVES.includes(p.half) ? { half: p.half } : {}),
    ...(Array.isArray(p.sample) ? { sample: p.sample.filter((x) => typeof x?.id === 'string' && typeof x.inside === 'boolean').map((x) => ({ id: x.id, inside: x.inside })) } : {}),
    ...(typeof p.from === 'string' && p.from ? { from: p.from } : {}),
    ...(testOf(p.test) ? { test: testOf(p.test) } : {}),
    ...(decisionOf(p.decision) ? { decision: decisionOf(p.decision) } : {}),
  }));
}

// Backlog 5.6 (9 Dec): the blind check's size. Ten answers from each side
// leave a wide margin (7 of 10 fitting could mean 40 to 89 % of the
// cluster), so the person may take more before the first decision.
export const SAMPLE_HALVES = [10, 15, 20];

// The sample as it was at the first decision, kept with the pattern so it
// does not change as more answers are read, and so it can travel.
// sample: [{ index, inside }]; idOf(index): the answer id.
export function freezeSample(pattern, sample, idOf) {
  if (pattern.sample) return;
  pattern.sample = sample.map((x) => ({ id: idOf(x.index), inside: x.inside }));
}

// The 95 % Wilson score interval for a share: fits of `of` (Wilson 1927;
// Newcombe 1998 for small samples). Returns [low, high] in 0 to 1.
export function fitInterval(fits, of) {
  if (!of) return null;
  const z = 1.959964;
  const p = fits / of;
  const centre = (p + (z * z) / (2 * of)) / (1 + (z * z) / of);
  const margin = (z / (1 + (z * z) / of)) * Math.sqrt((p * (1 - p)) / of + (z * z) / (4 * of * of));
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)];
}

// Two coders' blind decisions on the same answers: mine, theirs as
// { answerId: fits }. Returns { agreed, of, pairs } over the answers both
// decided; pairs go to Cohen's kappa (core/agreement.js).
export function nameAgreement(mine, theirs) {
  const shared = Object.keys(mine ?? {}).filter((id) => typeof theirs?.[id] === 'boolean');
  const pairs = shared.map((id) => [mine[id], theirs[id]]);
  return { agreed: pairs.filter(([a, b]) => a === b).length, of: pairs.length, pairs };
}

// A second coder's blind decisions on a pattern's sample, from their coding
// file (project.coders.partner.patternChecks). Returns { who, agreed, of,
// kappa } or null when they checked no pattern of that name.
export function partnerNameCheck(project, pattern) {
  const partner = project.coders?.partner;
  if (!partner || partner.self || pattern.from) return null;
  const theirs = (partner.patternChecks ?? []).find((c) => sameName(c.name, pattern.name));
  if (!theirs) return null;
  const both = nameAgreement(pattern.checked, theirs.checked);
  return { who: partner.name || 'your partner', agreed: both.agreed, of: both.of, kappa: cohenKappa(both.pairs).kappa };
}

// Design round 42: Pattern confirmation's blind check of the name, kept per
// answer id: true fits the name, false does not.
function checkedOf(json) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return {};
  return Object.fromEntries(Object.entries(json).filter(([, v]) => typeof v === 'boolean'));
}

export const patternOf = (patterns, run, k) => patterns.find((p) => p.runAt === run.at && p.k === k) ?? null;
export const patternById = (patterns, id) => patterns.find((p) => p.id === id) ?? null;
export const patternsOfRun = (patterns, run) => (run ? patterns.filter((p) => p.runAt === run.at) : []);

function nextId(patterns) {
  const n = patterns.reduce((most, p) => Math.max(most, Number(p.id.slice(1)) || 0), 0);
  return `p${n + 1}`;
}

// Design round 56 (method review, Nelson F4): codes made while reading a
// pattern no longer go into a category named after the pattern, so the
// categories are built from the codes, not handed down by the clusters.
// Patterns named before keep the category they made (categoryId).

// The inside half of a blind check is drawn from the pattern's answers not
// read in Pattern refinement, so the check is not of answers the name was
// built on (held-out data; Nelson 2020 confirms on new data). Answers
// already decided in this check stay in. When fewer than `half` are left,
// every answer of the pattern is used, and the check says so.
// Returns { pool, heldOut }.
export function heldOutPool(pattern, insideIds, wasRead, half) {
  const decided = pattern.checked ?? {};
  const fresh = insideIds.filter((id) => !wasRead(id) || id in decided);
  return fresh.length >= half ? { pool: fresh, heldOut: true } : { pool: insideIds, heldOut: false };
}

// How many answers of a check were placed right: the inside ones said to
// fit, the outside ones said not to.
// The blind check's result, from the decisions kept per answer id:
// { inside: { fits, of }, outside: { fits, of } }.
export function checkFit(pattern) {
  const inside = new Set(pattern.answerIds);
  const decided = Object.entries(pattern.checked ?? {});
  const half = (want) => { const d = decided.filter(([id]) => inside.has(id) === want); return { fits: d.filter(([, fits]) => fits).length, of: d.length }; };
  return { inside: half(true), outside: half(false) };
}

export const placedRight = (fit) => fit.inside.fits + (fit.outside.of - fit.outside.fits);

// Names, renames or (with an empty name) unnames cluster k of the run.
// answerIds: the cluster's answers, most typical first. categories: the
// project's CategoryBook, so a pattern's category is renamed with it.
// Returns the pattern, or null when it was unnamed. Throws with a message
// for the person when the name is taken by another pattern or category.
export function namePattern({ patterns, categories, history }, { run, k, name, answerIds, noun = 'cluster', shownNumber = k + 1 }) {
  const typed = name.trim();
  const was = patternOf(patterns, run, k);
  const category = was?.categoryId ? categories.byId(was.categoryId) : null;
  if (!typed) {
    if (!was) return null;
    patterns.splice(patterns.indexOf(was), 1);
    history.add(`Removed the name “${was.name}” from ${noun} ${shownNumber}${category ? `; the category “${category.name}” and its codes stay` : ''}`);
    return null;
  }
  if (patterns.some((p) => p !== was && sameName(p.name, typed))) throw new Error(`There is already a pattern called “${typed}”.`);
  if (!was) {
    const pattern = { id: nextId(patterns), name: typed, k, runAt: run.at ?? null, answerIds: [...answerIds], categoryId: null, checked: {} };
    patterns.push(pattern);
    history.add(`Named ${noun} ${shownNumber} “${typed}” (${answerIds.length} ${answerIds.length === 1 ? 'answer' : 'answers'}), a pattern to read`);
    return pattern;
  }
  if (was.name === typed) return was;
  if (category) categories.rename(category, typed);
  history.add(`Renamed the pattern “${was.name}” “${typed}”${category ? ', and its category with it' : ''}`);
  was.name = typed;
  was.checked = {}; // design round 42: a check was of the old name
  delete was.bar;
  delete was.sample;
  delete was.heldOut;
  delete was.test;
  delete was.decision;
  return was;
}

// Plan 9, part 2: the answers Pattern refinement asks the person to read are
// the ones in the named patterns, not the whole file (Nelson 2020: guided deep
// reading). Every answer until a pattern is named, as the step then says.
export function answersToRefine(project, answers) {
  if (!keepsImportedApart(project.method)) return answers;
  const { patterns } = project.computerTools;
  if (!patterns.length) return answers;
  const inPatterns = new Set(patterns.flatMap((p) => p.answerIds));
  return answers.filter(({ id }) => inPatterns.has(id));
}

// The answer ids a reading scope covers, in reading order, or null for a
// scope that is not a pattern. runAnswerIds: every answer id in the run
// shown (for the unnamed clusters).
export function scopeAnswerIds(patterns, scope, runAnswerIds = []) {
  if (scope === UNNAMED) {
    const named = new Set(patterns.flatMap((p) => p.answerIds));
    return runAnswerIds.filter((id) => !named.has(id));
  }
  return patternById(patterns, scope)?.answerIds ?? null;
}

// A name carries to a cluster of a new run when they share at least half
// of their answers (Jaccard index), so a rerun does not take names off
// (Ane, 7 Dec: Rerun hid every name).
export const CARRY_OVERLAP = 0.5;

const jaccard = (a, b) => {
  let both = 0;
  for (const x of a) if (b.has(x)) both++;
  return both / (a.size + b.size - both || 1);
};

// After a rerun: moves each named pattern of an earlier run to the new
// cluster it overlaps most, if that is at least CARRY_OVERLAP and no other
// name took it first (largest overlap first). A pattern keeps the answers it
// was named with. clusters: [{ k, answerIds, shownNumber }].
// Returns { carried: [{ pattern, k, overlap }], left: [pattern] }.
export function carryPatterns({ patterns, history }, run, clusters, noun = 'cluster') {
  const earlier = patterns.filter((p) => p.runAt !== run.at);
  const sets = clusters.map((c) => ({ ...c, ids: new Set(c.answerIds) }));
  const pairs = [];
  for (const p of earlier) {
    const mine = new Set(p.answerIds);
    for (const c of sets) pairs.push({ p, c, overlap: jaccard(mine, c.ids) });
  }
  pairs.sort((x, y) => y.overlap - x.overlap);
  const usedP = new Set();
  const usedK = new Set(patterns.filter((p) => p.runAt === run.at).map((p) => p.k));
  const carried = [];
  for (const { p, c, overlap } of pairs) {
    if (overlap < CARRY_OVERLAP || usedP.has(p) || usedK.has(c.k)) continue;
    usedP.add(p);
    usedK.add(c.k);
    p.runAt = run.at;
    p.k = c.k;
    // Design round 58 (Nelson F6): the answers that joined or left the
    // named pattern in the new run, to read again.
    const moved = [...c.answerIds.filter((id) => !p.answerIds.includes(id)), ...p.answerIds.filter((id) => !c.ids.has(id))];
    carried.push({ pattern: p, k: c.k, overlap, moved });
    history.add(`Kept the name “${p.name}” for ${noun} ${c.shownNumber} of the new run (${Math.round(overlap * 100)} % of the answers shared)`);
  }
  return { carried, left: earlier.filter((p) => !usedP.has(p)) };
}
