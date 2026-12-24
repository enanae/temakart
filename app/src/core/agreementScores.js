// What the two codings of a test score, and the same in words for the audit
// trail and the methods section draft. Split from coders.js (plan 8, part 2),
// which re-exports everything here.
import { sameName } from './names.js';
import { groupWords } from './methods.js';
import { codeAgreement, codesOfBoth, variableAgreement } from './agreement.js';
import { usesVariables, appliesTo, questionsOfVariable } from './variables.js';
import { lookedAt, relevanceOfFile } from './coders.js';
import { sampleSet } from './codingSample.js';

// F4: agreement on the two independent codings, or null before the
// partner's file is in.
export function agreementOf(project) {
  const partner = project.coders.partner;
  if (!partner) return null;
  const { mine, coding } = partner;
  return codeAgreement(mine, coding, codesOfBoth(mine, coding), sampleSet(project));
}

// Design round 48: agreement per variable in quantitative content
// analysis, or [] where the method has no variables or none is made.
// Plan 8, part 2: a code outside the variables is one of its own, present or
// absent on each answer (yesNo), as in the counts per group.
export function variableAgreementOf(project) {
  const partner = project.coders.partner;
  if (!partner || !usesVariables(project.method)) return [];
  const questionOf = project.questionOfAnswer;
  const variables = project.categories.ordered().filter((c) => c.codes.length).map((c) => ({ name: c.name, values: c.codes, ordinal: project.categories.isOrdinal(c), applies: questionOf && questionsOfVariable(c) ? (id) => appliesTo(c, questionOf(id)) : null }));
  if (!variables.length) return [];
  const inVariables = variables.flatMap(({ values }) => values);
  const loose = codesOfBoth(partner.mine, partner.coding).filter((code) => !inVariables.some((value) => sameName(value, code)));
  const rows = variableAgreement(partner.mine, partner.coding, [...variables, ...loose.map((code) => ({ name: code, values: [code] }))], sampleSet(project));
  return rows.map((row, i) => ({ ...row, yesNo: i >= variables.length }));
}

// Plan 8 part 3: agreement per theme, where the themes are settled before the
// test (coding reliability; Boyatzis 1998). Any code of a theme, also in the
// themes under it, counts as that theme, once per answer. Rows as in
// agreementOf's codes, [] where the kind settles its themes later.
export const themesBeforeTest = (method) => method?.id === 'ta' && method.kind === 'reliability';

export function themeAgreementOf(project) {
  const { partner } = project.coders;
  const themes = project.categories.top.map((c) => ({ name: c.name, codes: project.categories.allCodes(c) })).filter(({ codes }) => codes.length);
  if (!partner || !themesBeforeTest(project.method) || !themes.length) return [];
  const inThemes = (coding) => Object.fromEntries(Object.entries(coding).map(([id, codes]) => [id, themes.filter((t) => t.codes.some((c) => codes.some((x) => sameName(x, c)))).map((t) => t.name)]));
  return codeAgreement(inThemes(partner.mine), inThemes(partner.coding), themes.map((t) => t.name), sampleSet(project)).codes
    .map((row) => (usedOn(row) < FEWEST_ON_THEME ? { ...row, alpha: null } : row));
}
// Under this many answers with a theme, one answer decides its alpha.
const FEWEST_ON_THEME = 5;

// Krippendorff (2004): under this alpha, not even tentative conclusions.
export const TENTATIVE = 0.667;

// The codes whose own alpha is under it, lowest first. A figure over all
// codes hides them (O'Connor and Joffe 2020).
export const lowCodes = (rows) => lowestFirst(rows.filter(({ alpha }) => alpha !== null && alpha < TENTATIVE));

const MOST_CODES_NAMED = 5;
const usedOn = ({ both, onlyMine, onlyTheirs }) => both + onlyMine + onlyTheirs;

// The spread of the codes' own alphas in words, or '' with too few to have
// one. rows: from agreementOf. noun: the method's word for a code, [one, many].
export function spreadWords(rows, noun) {
  const known = lowestFirst(rows.filter(({ alpha }) => alpha !== null));
  if (known.length < 2) return '';
  const low = lowCodes(known);
  const named = low.slice(0, MOST_CODES_NAMED).map((c) => `“${c.code}” ${c.alpha.toFixed(2)} (on ${usedOn(c)} ${usedOn(c) === 1 ? 'answer' : 'answers'})`).join(', ');
  const under = low.length ? `${low.length} of ${known.length} under ${TENTATIVE}${low.length > MOST_CODES_NAMED ? `, the lowest ${MOST_CODES_NAMED}` : ''}: ${named}` : `none under ${TENTATIVE}`;
  const unknown = rows.length - known.length;
  return `alpha per ${noun[0]} from ${known[0].alpha.toFixed(2)} to ${known.at(-1).alpha.toFixed(2)}; ${under}${unknown ? `; not computable for ${unknown} ${noun[unknown === 1 ? 0 : 1]}` : ''}`;
}

// When agreement was tested, from what was kept with the comparison: how far
// the coding had come, and how much was coded after it. '' before any test.
// total: the answers in the file.
export function testedWhen(project, total) {
  const { partner } = project.coders;
  if (!partner) return '';
  const number = (n) => n.toLocaleString('en-GB');
  const then = Object.keys(partner.mine).length;
  const since = lookedAt(project).filter((id) => !(id in partner.mine)).length;
  // Nothing tests how the codes are grouped.
  const groups = project.categories.top.length && !themesBeforeTest(project.method) ? ` The test covers the ${project.codeNoun[1]}, not how they are grouped into ${groupWords(project.method).many}.` : '';
  if (since) return `The two codings were compared when ${number(then)} of the ${number(total)} answers had been opened for coding. Agreement was not tested on the ${number(since)} opened since.${groups}`;
  return `The two codings were compared after the main coding, with ${number(then)} of the ${number(total)} answers opened for coding.${groups}`;
}

// Whether the sample held answers the codebook was drafted on, as a
// sentence, or '' where nothing is known.
export function draftedWords({ sample }) {
  if (!sample?.drafted) return '';
  const { ids, leftOut } = sample.drafted;
  if (leftOut) return `The sample held none of the ${ids.length.toLocaleString('en-GB')} answers the codebook was drafted on.`;
  const held = sample.ids.filter((id) => ids.includes(id)).length;
  return held ? `${held.toLocaleString('en-GB')} of the sample’s answers were among those the codebook was drafted on, which can make agreement look better than it is.` : '';
}

// Design round 54 (expert review Q6): variables lowest alpha first, a
// score that cannot be computed first of all, since it is the least sure.
// Krippendorff (2019) asks for the lowest variable's alpha, not a mean.
export const lowestFirst = (rows) => [...rows].sort((a, b) => (a.alpha ?? -Infinity) - (b.alpha ?? -Infinity));

// Design round 54 (Q7): a value fewer answers in the sample than this have
// leaves the variable's alpha unsure; add answers to the sample or merge
// the value (Krippendorff 2019, ch. 12, on rare values).
export const FEW_IN_SAMPLE = 5;
// More of them than this are counted in the sentence, not named.
const MOST_VALUES_NAMED = 5;

// Backlog 3.2: whether the coders set aside the same answers as not
// relevant, over the answers both looked at (in the sample when there is
// one): { both, onlyMine, onlyTheirs }, or null when neither set any aside.
export function relevanceAgreement(project) {
  const partner = project.coders.partner;
  if (!partner) return null;
  const within = sampleSet(project);
  const ids = Object.keys(partner.mine).filter((id) => id in partner.coding && (!within || within.has(id)));
  const mine = partner.mineRelevance ?? {};
  const theirs = relevanceOfFile(partner.judgements);
  const count = (test) => ids.filter(test).length;
  const r = { both: count((id) => id in mine && id in theirs), onlyMine: count((id) => id in mine && !(id in theirs)), onlyTheirs: count((id) => !(id in mine) && id in theirs) };
  return r.both + r.onlyMine + r.onlyTheirs ? r : null;
}

// The agreement scores in words, for the audit trail and the methods
// section draft, or '' when there is nothing to score (design round 43).
// Design round 54 (Q6): with variables, the scores are by variable,
// lowest alpha first and named, and no score over all codes.
export function scoresLine(project) {
  const r = relevanceAgreement(project);
  const set = r ? `; answers set aside as not relevant: ${r.both} by both, ${r.onlyMine} by me only, ${r.onlyTheirs} by ${project.coders.partner?.self ? 'the first coding' : 'the partner'} only` : '';
  const line = codeScoresLine(project);
  return line ? `${line}${set}` : '';
}

// The codes outside the variables: each named while they are few.
function outsideWords(rows) {
  if (!rows.length) return '';
  const said = ({ name, alpha }) => `“${name}” ${alpha === null ? 'cannot be computed' : alpha.toFixed(2)}`;
  const which = rows.length > MOST_CODES_NAMED ? `, the lowest ${MOST_CODES_NAMED}` : '';
  return `; ${rows.length} ${rows.length === 1 ? 'code' : 'codes'} outside the variables, present or absent, alpha${which}: ${rows.slice(0, MOST_CODES_NAMED).map(said).join(', ')}`;
}

function codeScoresLine(project) {
  const a = agreementOf(project);
  if (!a || !a.answers) return '';
  const n = (x) => (x === null ? 'cannot be computed' : x.toFixed(2));
  const kind = project.coders.partner?.self ? 'Intracoder agreement' : 'Intercoder agreement';
  const measured = lowestFirst(variableAgreementOf(project));
  const variables = measured.filter(({ yesNo }) => !yesNo);
  if (variables.length) {
    const each = variables.map((v) => (v.ordinal
      ? `${v.name} (ordinal): weighted kappa (quadratic) ${n(v.kappa)}, Krippendorff’s alpha (ordinal) ${n(v.alpha)}`
      : `${v.name}: Cohen’s kappa ${n(v.kappa)}, Krippendorff’s alpha ${n(v.alpha)}`)).join('; ');
    const few = variables.filter((v) => v.rarest && v.rarest.n < FEW_IN_SAMPLE).map((v) => `“${v.rarest.value}” (${v.name}) on ${v.rarest.n}`);
    const rare = few.length > MOST_VALUES_NAMED ? `; ${few.length} of the ${variables.length} variables have a value on fewer than ${FEW_IN_SAMPLE} sample answers` : few.length ? `; values on fewer than ${FEW_IN_SAMPLE} sample answers: ${few.join(', ')}` : '';
    return `${kind} on ${a.answers} ${a.answers === 1 ? 'answer' : 'answers'}, by variable, lowest alpha first, no value counted as a value: ${each}${rare}${outsideWords(measured.filter(({ yesNo }) => yesNo))}`;
  }
  const spread = spreadWords(a.codes, project.codeNoun);
  return `${kind} on ${a.answers} ${a.answers === 1 ? 'answer' : 'answers'}, all codes: ${a.agreement === null ? '' : `${Math.round(a.agreement * 100)} % agreement, `}Cohen’s kappa ${n(a.kappa)} (pooled), Krippendorff’s alpha ${n(a.overall)}${spread ? `; ${spread}` : ''}`;
}

