// Epic F: two coders, option 2 of the E, F and computer tools sketch (fine
// for all 19 users, 4 December 2026). Each coder codes alone in their own
// browser from the same codebook file. When done, each saves a coding file:
// answer ids, a fingerprint of each answer, and codes, never text. In the
// Compare coders step one of them brings in the other's file. Independence
// holds because neither file ever held the other's codes.
import { condensedOf, partUnit, relevanceOf, wholeUnit, UNIT_LABEL, UNIT_ROLES, REASON_NAMES } from './meaningUnits.js';
import { sameName } from './names.js';
import { compareFingerprints } from './fingerprint.js';
import { mixedOrder } from './answers.js';
import { codeAgreement, codesOfBoth, variableAgreement } from './agreement.js';
import { usesVariables, appliesTo, questionsOfVariable } from './variables.js';
import { DEFAULT_OVERLAP, hasParts, partsDiffer, segmentAgreement, segmentsIn } from './segmentAgreement.js';
import { codebookSheet, searchTermsSheet, readCodebook, aboutPairs, ABOUT_SHEET, ABOUT_KEYS, methodLabel, isoDay } from './codebookFile.js';
import { groupWords } from './methods.js';
import { judgementsSheet, patternsSheet, patternChecksSheet, surprisesSheet, memosSheet, readJudgements, readPatterns, readPatternChecks, PATTERN_CHECKS_SHEET, readSurprises, readMemos, restoreJudgements, bringInMemos, restorePatterns, takePatternsToCheck } from './teamFile.js';

export const CODING_FORMAT = 'temakart coding, version 1';
const CODING_SHEET = 'Coding';
const KEY = Object.freeze({ coder: 'Coder', answers: 'Answers looked at', model: 'Embedding model' });
// Start and End (design round 6): a code on part of an answer, as
// character places in the answer's text; empty for a whole-answer code. A
// file without them reads as whole-answer codes, as before.
const HEAD = Object.freeze({ id: 'Answer id', fingerprint: 'Answer fingerprint', code: 'Code', start: 'Start', end: 'End' });

// What this project keeps about the two coders: the name or initials this
// coder puts in the coding file, and (from F3) the partner's coding.
export class CoderWork {
  constructor({ me = '', partner = null, decisions = {}, alphaOn = false, overlap = DEFAULT_OVERLAP, sample = null, recode = null, bar = null, earlier = [], tested = null, added = [], groupings = {} } = {}) {
    // Round 16, side by side: { partnerCategoryName: { choice, reason, at } },
    // one record per difference in how the codes were grouped.
    this.groupings = { ...groupings };
    this.added = [...added]; // design round 60: [{ by, ids, at }], answers coded by another coder and added
    this.me = me;
    // Design round 56: the smallest acceptable alpha, { alpha, at } or null,
    // set (and logged) before the scores are seen; optional.
    this.bar = bar && Number.isFinite(bar.alpha) && Number.isFinite(bar.at) ? { alpha: bar.alpha, at: bar.at } : null;
    // Design round 56: the samples of earlier rounds of the loop, kept aside
    // so a new round's sample draws other answers: [{ round, ids, at }].
    this.earlier = Array.isArray(earlier) ? earlier.filter((e) => e && Array.isArray(e.ids)).map((e) => ({ round: e.round, at: e.at, ids: e.ids.filter((x) => typeof x === 'string') })) : [];
    // Design round 54 (expert review Q4): the codebook as it stood when the
    // last agreement test came in, { at, book } (bookOf), or null.
    this.tested = tested && tested.book ? tested : null;
    // Design round 43: the reliability sample, { size, ids } or null: the
    // first `size` answers of the coding step's fixed random order.
    this.sample = sample && Array.isArray(sample.ids) ? { size: sample.ids.length, ids: sample.ids.filter((x) => typeof x === 'string'), ...(Array.isArray(sample.skip) && sample.skip.length ? { skip: sample.skip.map(String) } : {}) } : null;
    // Design round 43: recoding the sample yourself (intracoder agreement,
    // Mayring 2014): { at, answers: { answerId: { whole, parts } } }, the
    // first coding of the sample, kept while the sample is coded again.
    this.recode = recode && recode.answers ? recode : null;
    // { name, fileName, at, fingerprint, model, coding, cards, mine } or
    // null; since design round 7 also parts and mineParts, each coder's
    // codes with where they sit ({ answerId: { whole, parts } }).
    this.partner = partner;
    this.overlap = overlap; // design round 7: the share two segments must share to match
    this.decisions = { ...decisions }; // F3: { answerId: { choice, codes, reason, at } }
    this.alphaOn = alphaOn; // F4: off by default
  }

  static fromJSON(json) { return new CoderWork(json ?? {}); }

  toJSON() { return { me: this.me, partner: this.partner, decisions: this.decisions, alphaOn: this.alphaOn, overlap: this.overlap, sample: this.sample, recode: this.recode, bar: this.bar, earlier: this.earlier, tested: this.tested, added: this.added, groupings: this.groupings }; }
}

// The answers this coder looked at: read in the coding step, or coded.
export function lookedAt(project) {
  return [...new Set([...project.readAnswers, ...project.codes.byAnswer.keys()])];
}

// { answerId: [code, ...] } for every answer looked at; [] means read and
// given no code, which counts as a judgement.
// Backlog 3.2: whole answers marked not relevant, { answerId: reason }, in
// this project (the answers looked at) or in a partner's judgements. A
// relevance decision is a coding decision too: coders check that they
// set aside the same material (unitizing; Krippendorff 2019).
export function relevanceOfMine(project) {
  return Object.fromEntries(lookedAt(project).map((id) => [id, relevanceOf(project.judgements, wholeUnit(id))])
    .filter(([, mark]) => mark?.role === UNIT_ROLES.NOT_RELEVANT).map(([id, mark]) => [id, mark.value ?? '']));
}
export function relevanceOfFile(judgements = []) {
  return Object.fromEntries(judgements.filter((j) => j.label?.name === UNIT_LABEL.RELEVANCE && j.role === UNIT_ROLES.NOT_RELEVANT && j.unit.answer != null && j.unit.segment == null)
    .map((j) => [String(j.unit.answer), j.value ?? '']));
}
// "Not relevant: Non-answer", or '' for an answer kept as relevant.
export const relevanceWords = (reason) => (reason === undefined || reason === null ? '' : `Not relevant${REASON_NAMES[reason] ? `: ${REASON_NAMES[reason]}` : ''}`);

export function codingOf(project) {
  return Object.fromEntries(lookedAt(project).map((id) => [id, [...project.codes.codesOf(id)]]));
}

// The same answers, each with its codes and where they sit: { answerId:
// { whole: [code], parts: [{ from, to, code }] } } (design round 7).
export function partsOf(project) {
  return Object.fromEntries(lookedAt(project).map((id) => [id, {
    whole: [...project.codes.wholeCodesOf(id)],
    parts: project.codes.segmentsOf(id).flatMap((s) => s.codes.map((code) => ({ from: s.from, to: s.to, code }))),
  }]));
}

// A coding file's codes with where they sit, in the shape of partsOf. A
// file read without places (no whole list) has every code on the whole
// answer.
export function filePartsOf(file) {
  const wholeOf = (id) => (file.whole ? file.whole[id] ?? [] : file.coding[id]);
  return Object.fromEntries(Object.keys(file.coding).map((id) => [id, { whole: [...wholeOf(id)], parts: (file.segments?.[id] ?? []).map((p) => ({ ...p })) }]));
}

// The sheets of the coding file: [{ name, rows }]. fingerprints: from
// answerFingerprints. coder: the name or initials typed, or ''.
// only: a set of answer ids to keep to (design round 60, F8: the
// reliability sample), or null for every answer looked at.
// shown(text): the person's own words as they leave, de-identified.
export function codingFileSheets(project, { fingerprints, coder = '', at = Date.now(), only = null, shown = (text) => project.deid?.shown?.(text, null) ?? text }) {
  const coding = codingOf(project);
  const ids = Object.keys(coding).filter((id) => id in fingerprints.byAnswer && (!only || only.has(id)));
  const rows = [[HEAD.id, HEAD.fingerprint, HEAD.code, HEAD.start, HEAD.end]];
  for (const id of ids) {
    const whole = project.codes.wholeCodesOf(id);
    const segments = project.codes.segmentsOf(id);
    if (!whole.length && !segments.length) rows.push([id, fingerprints.byAnswer[id], '', '', '']);
    for (const code of whole) rows.push([id, fingerprints.byAnswer[id], code, '', '']);
    for (const s of segments) for (const code of s.codes) rows.push([id, fingerprints.byAnswer[id], code, s.from, s.to]);
  }
  const codes = project.codeNames().length;
  const about = [
    ['What this is', 'One coder’s coding from temakart. The other coder brings it in on the two-coder step; you can also bring your own back in on a computer that does not keep your work.'],
    ['What it holds', `For ${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} looked at: the answer id, a fingerprint of the answer and its codes (an empty code means the answer was read and not coded). A code on part of an answer has Start and End: where the part starts and ends in the answer, counted in characters. Also the codebook: ${codes} ${codes === 1 ? 'code' : 'codes'} with definitions, coding rules, the answer id of each example and the category each code is grouped into.`],
    ['What it never holds', 'Answer text, or the computer’s readings of the answers.'],
    ['Judgements, patterns and memos', 'Every judgement (an account placed, a summary charted, an answer that fits, supports or contradicts) with who made it, named patterns with their answer ids, and your memos with their dates. Your own words in it are de-identified.'],
    ['About the fingerprints', 'A fingerprint is a short code made from an answer’s id and text, so the app can check that both coders coded the same answers. The text cannot be read back from it. Someone who guessed a very short answer word for word could check the guess against it.'],
    [KEY.coder, coder.trim()],
    [KEY.answers, String(ids.length)],
    [ABOUT_KEYS.sample, sampleLine(project)],
    [KEY.model, modelLine(project)],
    [ABOUT_KEYS.fingerprint, fingerprints.file],
    ['Method', methodLabel(project.method)],
    [ABOUT_KEYS.method, project.method ? `${project.method.id}/${project.method.kind}` : ''],
    ['Made', isoDay(at)],
    [ABOUT_KEYS.format, CODING_FORMAT],
  ];
  const terms = searchTermsSheet(project);
  const me = coder.trim() || project.coders.me;
  const extra = [terms, judgementsSheet(project, me, shown), patternsSheet(project), patternChecksSheet(project, me), surprisesSheet(project, shown), memosSheet(project, me, shown)].filter(Boolean);
  return [{ name: CODING_SHEET, rows }, codebookSheet(project, { withCategories: true }), ...extra, { name: ABOUT_SHEET, rows: [['About', ''], ...about] }];
}

// The embedding model behind similar answers and computer suggestions, so
// that two coders can see whether they had the same help (walk of 5 Dec,
// T6). '' when the file was never read by a model.
const modelLine = (project) => {
  const model = project.computerTools?.model;
  return model ? `${model.id}, version ${model.version}` : '';
};

// Whether the two coders had their computer help from different embedding
// models: { mine, theirs } when they differ, else null. A file from before
// this line was written says nothing, so nothing is claimed.
export function otherModel(project) {
  const theirs = project.coders.partner?.model ?? '';
  const mine = modelLine(project);
  return theirs && mine && theirs !== mine ? { mine, theirs } : null;
}

// Reads a coding file back. Returns { coder, fingerprint, method,
// fingerprints: { answerId: fingerprint }, coding: { answerId: [code] },
// book } (book as from readCodebook, or null), or throws with a message for
// the person.
export function readCodingFile(sheets) {
  const about = aboutPairs(sheets);
  const format = about?.get(ABOUT_KEYS.format);
  if (format && format !== CODING_FORMAT && /codebook/.test(format)) throw new Error('This is a codebook file, not a coding file. Bring it in on the Codebook step.');
  // Backlog 5.6: a second coder who only checked pattern names saves a
  // file with no codes; an empty sheet does not survive the round trip.
  const sheet = sheets.find((s) => s.name === CODING_SHEET) ?? (format === CODING_FORMAT && sheets.some((s) => s.name === PATTERN_CHECKS_SHEET) ? { rows: [] } : null);
  if (format !== CODING_FORMAT || !sheet) throw new Error('This is not a coding file from temakart. Ask your partner to save one on the two-coder step.');
  const fingerprints = {};
  const coding = {};
  const segments = {}; // { answerId: [{ from, to, code }] }
  const whole = {}; // { answerId: [code] }: codes given without Start and End
  for (const row of sheet.rows) {
    const id = String(row[HEAD.id] ?? '').trim();
    if (!id) continue;
    fingerprints[id] = String(row[HEAD.fingerprint] ?? '').trim();
    coding[id] ??= [];
    const code = String(row[HEAD.code] ?? '').trim();
    if (code && !coding[id].some((c) => sameName(c, code))) coding[id].push(code);
    const from = Number.parseInt(row[HEAD.start], 10);
    const to = Number.parseInt(row[HEAD.end], 10);
    if (code && Number.isInteger(from) && Number.isInteger(to) && to > from) (segments[id] ??= []).push({ from, to, code });
    else if (code) (whole[id] ??= []).push(code);
  }
  let book = null;
  try { book = readCodebook(sheets.filter((s) => s.name !== CODING_SHEET)); } catch { book = null; }
  const coder = about.get(KEY.coder) ?? '';
  return { coder, model: about.get(KEY.model) ?? '', fingerprint: about.get(ABOUT_KEYS.fingerprint) ?? '', method: about.get(ABOUT_KEYS.method) ?? '', fingerprints, coding, segments, whole, book, judgements: readJudgements(sheets, coder), patterns: readPatterns(sheets), patternChecks: readPatternChecks(sheets), surprises: readSurprises(sheets), memos: readMemos(sheets, coder) };
}

// Whether a coding file was made from this interview file. mine: from
// answerFingerprints. Answers the file has that this file lacks, or whose
// text differs, mean another file; the file may cover fewer answers.
// Returns { same, onlyTheirs, changed }.
export function sameInterviewFile(mine, file) {
  const { onlyTheirs, changed } = compareFingerprints(mine.byAnswer, file.fingerprints);
  return { same: onlyTheirs + changed === 0, onlyTheirs, changed };
}

// Brings this coder's own coding file back in, on a computer that did not
// keep the work (a lab PC wiped between sessions). The codebook's cards
// fill as with Bring in a codebook; each answer gets its codes back and
// counts as read. Returns { answers, codes } brought back.
export function restoreOwnCoding(project, file, fileName, exampleOf) {
  if (file.book) project.bringInCodebook({ ...file.book, fileName }, exampleOf);
  let codes = 0;
  for (const [id, list] of Object.entries(file.coding)) {
    project.readAnswers.add(id);
    const parts = file.segments?.[id] ?? [];
    // A code with a Start and End goes back on its part; a code also given
    // without them goes on the whole answer.
    for (const { from, to, code } of parts) if (project.codeSegment(id, from, to, code).code !== null) codes++;
    const onPartsOnly = (code) => parts.some((p) => sameName(p.code, code)) && !file.whole?.[id]?.some((c) => sameName(c, code));
    for (const code of list) if (!onPartsOnly(code) && project.codeAnswer(id, code) !== null) codes++;
  }
  const answers = Object.keys(file.coding).length;
  // Story B3: placements, summaries and other judgements come back too.
  const judged = restoreJudgements(project, file.judgements ?? []);
  // Backlog 5.4 and 5.5: memos and named patterns come back too.
  const memos = bringInMemos(project, file.memos ?? [], { mine: true });
  const patterns = restorePatterns(project, file.patterns ?? []);
  const also = [[judged, 'judgement'], [memos, 'memo'], [patterns, 'named pattern']].filter(([n]) => n).map(([n, one]) => `${n} ${n === 1 ? one : `${one}s`} imported`);
  project.history.add(`Imported my own coding file “${fileName}”: ${answers} ${answers === 1 ? 'answer' : 'answers'}, ${codes} ${codes === 1 ? 'code' : 'codes'} applied${also.length ? `, ${also.join(', ')}` : ''}`);
  return { answers, codes, judged, memos, patterns };
}

// ---- F3: compare coders ----

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.some((y) => sameName(x, y)));
const without = (list, others) => list.filter((x) => !others.some((y) => sameName(x, y)));

// Brings in the partner's coding file. Keeps a copy of this coder's coding
// as it stands, so agreement is always measured on the two independent
// codings, whatever is settled later. Returns { both, differ }.
// Design round 54 (expert review Q4): the codebook in short, by name: the
// codes, the category (variable) each sits in, and each code's definition
// and rule. No interview text.
export function bookOf(project) {
  const categoryOf = (code) => project.categories.categories.find((c) => c.codes.some((x) => sameName(x, code)))?.id ?? null;
  const names = project.codeNames();
  for (const c of project.categories.categories) for (const code of c.codes) if (!names.some((n) => sameName(n, code))) names.push(code);
  return Object.fromEntries(names.map((code) => {
    const card = project.codeCards.of(code);
    return [code.toLocaleLowerCase(), { category: categoryOf(code), definition: card.definition ?? '', rule: card.rule ?? '' }];
  }));
}

// What changed in the codebook since the last agreement test came in:
// { added, removed, moved, defined, total }, or null before any test.
// Changing the codebook after the test means the test no longer measures
// the codebook used (Krippendorff 2019; Neuendorf 2017).
export function bookChangesSinceTest(project) {
  const tested = project.coders.tested;
  if (!tested) return null;
  const then = tested.book;
  const now = bookOf(project);
  const names = (book) => Object.keys(book);
  const added = names(now).filter((c) => !(c in then)).length;
  const removed = names(then).filter((c) => !(c in now)).length;
  const kept = names(now).filter((c) => c in then);
  const moved = kept.filter((c) => now[c].category !== then[c].category).length;
  const defined = kept.filter((c) => now[c].definition !== then[c].definition || now[c].rule !== then[c].rule).length;
  return { added, removed, moved, defined, total: added + removed + moved + defined };
}

export function bringInPartner(project, file, fileName, at = Date.now(), lengthOf = null, { self = false } = {}) {
  const mine = codingOf(project);
  project.coders.tested = { at, book: bookOf(project) };
  const cards = Object.fromEntries((file.book?.rows ?? []).map(({ name, definition, rule }) => [name, { definition, rule }]));
  project.coders.partner = { name: file.coder, fileName, at, fingerprint: file.fingerprint, model: file.model ?? '', coding: file.coding, cards, groups: groupsOf(file.book), judgements: file.judgements ?? [], patterns: file.patterns ?? [], patternChecks: file.patternChecks ?? [], surprises: file.surprises ?? [], mine, mineRelevance: relevanceOfMine(project), parts: filePartsOf(file), mineParts: partsOf(project), ...(self ? { self: true } : {}) };
  project.coders.decisions = {};
  project.coders.groupings = {};
  // Backlog 5.4: the partner's memos join yours, each with its author, so
  // a difference can be talked through with their reasoning beside it.
  const memos = self ? 0 : bringInMemos(project, file.memos ?? []);
  if (memos) project.history.add(`Imported ${memos} ${memos === 1 ? 'memo' : 'memos'} by ${file.coder || 'the partner'}`);
  // Backlog 5.6: a second coder checks the first coder's pattern names on
  // the same blind sample; the first coder sees both readings side by side.
  const toCheck = self ? 0 : takePatternsToCheck(project, file.patternChecks ?? [], file.patterns ?? [], file.coder || 'the partner');
  if (toCheck) project.history.add(`Took in ${toCheck} ${toCheck === 1 ? 'pattern' : 'patterns'} named by ${file.coder || 'the partner'} to check blind in Pattern confirmation, with the same sample`);
  const within = sampleSet(project);
  const both = Object.keys(mine).filter((id) => id in file.coding && (!within || within.has(id))).length;
  const differ = disagreements(project, null, lengthOf).length;
  const who = file.coder ? `the partner’s (${file.coder})` : 'the partner’s';
  const where = within ? ` of the ${within.size} in the reliability sample` : '';
  project.history.add(self
    ? `Compared my second coding of the sample with my first: ${both} ${both === 1 ? 'answer' : 'answers'}${where} coded both times, ${differ} coded differently`
    : `Imported ${who} coding file “${fileName}”: ${both} ${both === 1 ? 'answer' : 'answers'}${where} coded by both, ${differ} coded differently`);
  const scores = scoresLine(project);
  if (scores) project.history.add(scores);
  return { both, differ };
}

// Design round 54 (expert review Q6): variables lowest alpha first, a
// score that cannot be computed first of all, since it is the least sure.
// Krippendorff (2019) asks for the lowest variable's alpha, not a mean.
export const lowestFirst = (rows) => [...rows].sort((a, b) => (a.alpha ?? -Infinity) - (b.alpha ?? -Infinity));

// Design round 54 (Q7): a value fewer answers in the sample than this have
// leaves the variable's alpha unsure; add answers to the sample or merge
// the value (Krippendorff 2019, ch. 12, on rare values).
export const FEW_IN_SAMPLE = 5;

// The agreement scores in words, for the audit trail and the methods
// section draft, or '' when there is nothing to score (design round 43).
// Design round 54 (Q6): with variables, the scores are by variable,
// lowest alpha first and named, and no score over all codes.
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

export function scoresLine(project) {
  const r = relevanceAgreement(project);
  const set = r ? `; answers set aside as not relevant: ${r.both} by both, ${r.onlyMine} by me only, ${r.onlyTheirs} by ${project.coders.partner?.self ? 'the first coding' : 'the partner'} only` : '';
  const line = codeScoresLine(project);
  return line ? `${line}${set}` : '';
}

function codeScoresLine(project) {
  const a = agreementOf(project);
  if (!a || !a.answers) return '';
  const n = (x) => (x === null ? 'cannot be computed' : x.toFixed(2));
  const kind = project.coders.partner?.self ? 'Intracoder agreement' : 'Intercoder agreement';
  const variables = lowestFirst(variableAgreementOf(project));
  if (variables.length) {
    const each = variables.map((v) => (v.ordinal
      ? `${v.name} (ordinal): weighted kappa (quadratic) ${n(v.kappa)}, Krippendorff’s alpha (ordinal) ${n(v.alpha)}`
      : `${v.name}: Cohen’s kappa ${n(v.kappa)}, Krippendorff’s alpha ${n(v.alpha)}`)).join('; ');
    const few = variables.filter((v) => v.rarest && v.rarest.n < FEW_IN_SAMPLE).map((v) => `“${v.rarest.value}” (${v.name}) on ${v.rarest.n}`);
    return `${kind} on ${a.answers} ${a.answers === 1 ? 'answer' : 'answers'}, by variable, lowest alpha first, no value counted as a value: ${each}${few.length ? `; values on fewer than ${FEW_IN_SAMPLE} sample answers: ${few.join(', ')}` : ''}`;
  }
  return `${kind} on ${a.answers} ${a.answers === 1 ? 'answer' : 'answers'}, all codes: ${a.agreement === null ? '' : `${Math.round(a.agreement * 100)} % agreement, `}Cohen’s kappa ${n(a.kappa)} (pooled), Krippendorff’s alpha ${n(a.overall)}`;
}

// Whether both codings were kept with where each code sits (partner files
// imported since design round 7).
export const hasPartsKept = (partner) => Boolean(partner?.parts && partner?.mineParts);

// The answers both coders looked at and coded differently, in the order
// given (file order): [{ id, shared, onlyMine, onlyTheirs, parts }]. parts:
// codes both gave whose segments do not match under the overlap rule
// (design round 7); such an answer is coded differently too. lengthOf(id):
// the answer's text length, when known.
export function disagreements(project, order = null, lengthOf = null) {
  const partner = project.coders.partner;
  if (!partner) return [];
  const within = sampleSet(project);
  const ids = Object.keys(partner.mine).filter((id) => id in partner.coding && (!within || within.has(id)));
  const sorted = order ? ids.sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity)) : ids;
  const kept = hasPartsKept(partner) && lengthOf;
  const overlap = project.coders.overlap;
  const theirRelevance = relevanceOfFile(partner.judgements);
  return sorted
    .map((id) => {
      const mine = partner.mine[id];
      const theirs = partner.coding[id];
      const length = kept ? lengthOf(id) : 0;
      const parts = length > 0 ? partsDiffer(partner.mineParts, partner.parts, id, length, overlap) : [];
      const relevance = { mine: partner.mineRelevance?.[id] ?? null, theirs: theirRelevance[id] ?? null };
      return { id, shared: mine.filter((c) => theirs.some((t) => sameName(c, t))), onlyMine: without(mine, theirs), onlyTheirs: without(theirs, mine), parts, relevance, relevanceDiffers: relevance.mine !== relevance.theirs };
    })
    .filter((row) => row.onlyMine.length || row.onlyTheirs.length || row.parts.length || row.relevanceDiffers);
}

// Where each coder put their codes in one answer, for the walk: { mine,
// theirs }, segments with whole-answer codes over 0..length.
export function partsOfAnswer(project, id, length) {
  const partner = project.coders.partner;
  if (!hasPartsKept(partner)) return null;
  return { mine: segmentsIn(partner.mineParts, id, length), theirs: segmentsIn(partner.parts, id, length) };
}

// Design round 60: a difference can also be left standing after
// discussion; the codes stay as they are and the record says so.
export const CHOICES = Object.freeze({ MINE: 'mine', THEIRS: 'theirs', NEW: 'new', STANDS: 'stands' });
const CHOICE_WORDS = { mine: 'kept my codes', theirs: 'took the partner’s codes', new: 'applied a new code', stands: 'discussed; the disagreement stands' };
const SELF_WORDS = { mine: 'kept my second coding', theirs: 'went back to my first coding', new: 'applied a new code', stands: 'left both codings as they are' };

const listed = (codes) => (codes.length ? codes.map((c) => `“${c}”`).join(', ') : 'no code');

// Settles one disagreement in this project: keep my codes, take the
// partner's, or keep the codes both gave plus a new one. who: how the
// audit trail names the answer. The entry names both codings, the
// decision and the reason.
// One coder's side of a row in the audit trail: the codes, and the
// relevance mark when there is one.
function side(row, who) {
  const codes = listed([...row.shared, ...(who === 'mine' ? row.onlyMine : row.onlyTheirs)]);
  const mark = relevanceWords(row.relevance?.[who]);
  return mark ? `${codes} (${mark.toLowerCase()})` : codes;
}

export function settle(project, row, { choice, code = '', reason = '', who }) {
  const partner = project.coders.partner;
  let target;
  if (choice === CHOICES.MINE) target = partner.mine[row.id];
  else if (choice === CHOICES.THEIRS) target = partner.coding[row.id];
  else if (choice === CHOICES.NEW) {
    if (!code.trim()) throw new Error('Type the new code first.');
    target = [...row.shared, project.findCode(code) ?? code.trim()];
  } else if (choice === CHOICES.STANDS) {
    target = [...project.codes.codesOf(row.id)];
  } else throw new Error(`There is no choice “${choice}”.`);
  if (choice === CHOICES.STANDS) {
    project.coders.decisions = { ...project.coders.decisions, [row.id]: { choice, codes: target, reason: reason.trim(), at: Date.now() } };
    const name = partner.name || 'the partner';
    project.history.add(`Compare coders, ${who}: ${(partner.self ? SELF_WORDS : CHOICE_WORDS).stands}. I had ${side(row, 'mine')}, ${name} had ${side(row, 'theirs')}`, { note: reason.trim() });
    return;
  }
  const now = project.codes.codesOf(row.id);
  const placed = choice !== CHOICES.NEW && hasPartsKept(partner) ? (choice === CHOICES.MINE ? partner.mineParts : partner.parts)[row.id] : null;
  const added = placed ? placeCoding(project, row.id, placed) : (() => {
    for (const c of without(now, target)) project.uncodeAnswer(row.id, c);
    return without(target, now).map((c) => project.codeAnswer(row.id, c));
  })();
  for (const code of added) {
    const card = code && partner.cards[Object.keys(partner.cards).find((k) => sameName(k, code))];
    if (!card) continue;
    for (const field of ['definition', 'rule']) if (card[field] && !project.codeCards.of(code)[field]) project.codeCards.set(code, field, card[field]);
    project.codeCards.commit(code);
  }
  // Backlog 3.2: the side taken brings its relevance mark with it.
  if (row.relevance && choice !== CHOICES.NEW) {
    const reasonOf = choice === CHOICES.MINE ? row.relevance.mine : row.relevance.theirs;
    project.markUnit(wholeUnit(row.id), reasonOf === null ? null : UNIT_ROLES.NOT_RELEVANT, reasonOf, who);
  } else if (row.relevance?.mine !== null && row.relevance?.mine !== undefined) project.markUnit(wholeUnit(row.id), null, null, who);
  project.coders.decisions = { ...project.coders.decisions, [row.id]: { choice, codes: [...target], reason: reason.trim(), at: Date.now() } };
  const partnerName = partner.name || 'the partner';
  const mine = side(row, 'mine');
  const theirs = side(row, 'theirs');
  const words = partner.self ? SELF_WORDS : CHOICE_WORDS;
  const what = choice === CHOICES.NEW ? `${words.new} “${target.at(-1)}”` : words[choice];
  const head = partner.self ? `Intracoder check, ${who}: ${what}. The second time I had ${mine}, the first time ${theirs}` : `Compare coders, ${who}: ${what}. I had ${mine}, ${partnerName} had ${theirs}`;
  project.history.add(head, { note: reason.trim() });
}

// Makes the answer's coding exactly `placed` ({ whole, parts }): codes on
// the whole answer and on the same words as in that coding. Codes and
// segments that stay are left alone. Returns the codes that were new to
// the answer.
function placeCoding(project, id, placed) {
  const before = project.codes.codesOf(id);
  for (const s of [...project.codes.segmentsOf(id)]) {
    for (const code of [...s.codes]) if (!placed.parts.some((p) => p.from === s.from && p.to === s.to && sameName(p.code, code))) project.uncodeSegment(s.id, code);
  }
  for (const code of without(project.codes.wholeCodesOf(id), placed.whole)) project.uncodeWhole(id, code);
  for (const code of placed.whole) project.codeAnswer(id, code);
  for (const p of placed.parts) project.codeSegment(id, p.from, p.to, p.code);
  return without(project.codes.codesOf(id), before).map((c) => project.findCode(c) ?? c);
}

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
export function variableAgreementOf(project) {
  const partner = project.coders.partner;
  if (!partner || !usesVariables(project.method)) return [];
  const questionOf = project.questionOfAnswer;
  const variables = project.categories.ordered().filter((c) => c.codes.length).map((c) => ({ name: c.name, values: c.codes, ordinal: project.categories.isOrdinal(c), applies: questionOf && questionsOfVariable(c) ? (id) => appliesTo(c, questionOf(id)) : null }));
  return variableAgreement(partner.mine, partner.coding, variables, sampleSet(project));
}

// Design round 7: agreement on coded segments, or null when nobody coded a
// part, or the partner's file was imported before both codings were kept
// with where they sit ({ again: true } then).
export function segmentAgreementOf(project, lengthOf) {
  const partner = project.coders.partner;
  if (!partner) return null;
  if (!hasPartsKept(partner)) return { again: true };
  if (!hasParts(partner.mineParts, partner.parts)) return null;
  return segmentAgreement(partner.mineParts, partner.parts, codesOfBoth(partner.mine, partner.coding), lengthOf, project.coders.overlap);
}

// The share of text two segments must share to match (MAXQDA's rule).
export function setOverlap(project, overlap) {
  project.coders.overlap = overlap;
  project.history.add(`Compare coders: two coded segments now match when they share at least ${Math.round(overlap * 100)}% of their text`);
}

// F4: Krippendorff's alpha is off by default and shown only when switched on.
export function switchAlpha(project, on) {
  project.coders.alphaOn = on;
  project.history.add(`Switched ${on ? 'on' : 'off'} the agreement scores for the two codings`);
}

// ---- Design round 43: the reliability sample ----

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
export function setSample(project, answerIds, size, { skip = [] } = {}) {
  const n = Math.round(Number(size));
  if (!Number.isFinite(n) || n < 1) throw new Error('Type how many answers the sample should have.');
  const capped = Math.min(n, answerIds.length);
  project.coders.sample = { size: capped, ids: reliabilitySample(answerIds, capped), ...(skip.length ? { skip: [...skip] } : {}) };
  const share = Math.round((100 * capped) / answerIds.length);
  const outside = skip.length ? `, outside the first sample of ${skip.length} students` : '';
  project.history.add(`Reliability sample: the first ${capped} of ${answerIds.length} answers (${share} %) in the coding step’s random order${outside}`);
  return project.coders.sample;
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
// revised on. The scores stay in the audit trail. Returns whether it did.
export function keepSampleAside(project, round, at = Date.now()) {
  const { sample, partner } = project.coders;
  if (!sample || !partner || partner.self) return false;
  project.coders.earlier = [...project.coders.earlier, { round, at, ids: [...sample.ids] }];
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

// How far the sample is coded: { done, size }. An answer counts once it is
// read or coded.
export function sampleProgress(project) {
  const sample = project.coders.sample;
  if (!sample) return null;
  const done = sample.ids.filter((id) => project.readAnswers.has(id) || project.codes.codesOf(id).length).length;
  return { done, size: sample.ids.length };
}

// Recode the sample yourself (intracoder agreement, Mayring 2014): keeps
// the first coding of the sample, then takes the codes off those answers
// and marks them unread, so they are coded again without seeing the first
// codes. The first coding comes back with Put my first coding back, or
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
  project.history.add(`Recode the sample yourself: kept the first coding of the ${sample.ids.length} sample answers and took their codes off, to code them again (intracoder agreement)`);
}

function clearAnswer(project, id) {
  for (const seg of [...project.codes.segmentsOf(id)]) for (const code of [...seg.codes]) project.uncodeSegment(seg.id, code);
  for (const code of [...project.codes.wholeCodesOf(id)]) project.uncodeWhole(id, code);
  project.readAnswers.delete(id);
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
  project.history.add('Put my first coding of the sample back; the recoding was dropped');
}

// Compares the second coding of the sample with the first, as with a
// partner's file: the first coding is "theirs", now is "mine". Returns
// { both, differ }.
export function compareWithFirstCoding(project, lengthOf = null, at = Date.now()) {
  const recode = project.coders.recode;
  if (!recode) throw new Error('Recode the sample first.');
  const coding = {};
  const whole = {};
  const segments = {};
  for (const [id, kept] of Object.entries(recode.answers)) {
    if (!project.readAnswers.has(id) && !project.codes.codesOf(id).length) continue;
    coding[id] = [];
    for (const code of [...kept.whole, ...kept.parts.map((p) => p.code)]) if (!coding[id].some((c) => sameName(c, code))) coding[id].push(code);
    whole[id] = [...kept.whole];
    segments[id] = kept.parts.map(({ from, to, code }) => ({ from, to, code }));
  }
  const day = new Date(recode.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
  project.coders.recode = null;
  const result = bringInPartner(project, { coder: `Your first coding (${day})`, model: '', fingerprint: '', coding, whole, segments, book: null }, '', at, lengthOf, { self: true });
  return result;
}

// The sample in words for a file, or '' with none: its size and its answer
// ids, so a supervisor can check it (design round 43 walk: Hilde).
export function sampleLine(project) {
  const sample = project.coders.sample;
  return sample ? `${sample.ids.length} answers, the first in temakart’s fixed random order: ${sample.ids.join(', ')}` : '';
}

// Design round 60 (working with others): the answers only the partner
// coded, so a team that split the answers can put the shares together.
export function onlyTheirs(project) {
  const partner = project.coders.partner;
  if (!partner || partner.self) return [];
  const mine = new Set(lookedAt(project));
  return Object.keys(partner.coding).filter((id) => !mine.has(id) && partner.coding[id].length);
}

// Adds the partner's codes on the answers only they coded, with where each
// code sits when the file kept it, and the codebook entries that came with
// them. Recorded as theirs: project.coders.added [{ by, ids, at }].
export function addTheirs(project, at = Date.now()) {
  const partner = project.coders.partner;
  const ids = onlyTheirs(project);
  if (!ids.length) return 0;
  for (const id of ids) {
    const placed = hasPartsKept(partner) ? partner.parts[id] : null;
    if (placed) placeCoding(project, id, placed);
    else for (const code of partner.coding[id]) project.codeAnswer(id, code);
    for (const code of project.codes.codesOf(id)) {
      const card = partner.cards[Object.keys(partner.cards).find((k) => sameName(k, code))];
      if (!card) continue;
      for (const field of ['definition', 'rule']) if (card[field] && !project.codeCards.of(code)[field]) project.codeCards.set(code, field, card[field]);
      project.codeCards.commit(code);
    }
  }
  const by = partner.name || 'the second coder';
  // Story B3: their judgements on those answers come too, under their name.
  const added = new Set(ids);
  restoreJudgements(project, (partner.judgements ?? []).filter((j) => added.has(j.unit.answer)).map((j) => ({ ...j, by: j.by || by })));
  project.coders.added = [...(project.coders.added ?? []), { by, ids, at }];
  project.history.add(`Added ${by}’s codes on the ${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} only they coded (file “${partner.fileName}”)`);
  return ids.length;
}

// The partner's categories from their file's Category column:
// [{ name, codes }], in the file's order.
function groupsOf(book) {
  const groups = new Map();
  for (const row of book?.rows ?? []) if (row.category) groups.set(row.category, [...(groups.get(row.category) ?? []), row.name]);
  return [...groups].map(([name, codes]) => ({ name, codes }));
}

// Round 16 (design round 60, side by side, no score): each of the
// partner's categories beside the one of mine that shares most codes with
// it. Rows: [{ mine: category or null, theirs: { name, codes } or null,
// shared: [code], same }], partner's order first, then my categories that
// share no code with any of theirs.
export function sideBySide(project) {
  const partner = project.coders.partner;
  if (!partner?.groups?.length || partner.self) return [];
  const book = project.categories;
  const has = (codes, code) => codes.some((c) => sameName(c, code));
  const used = new Set();
  const rows = partner.groups.map((theirs) => {
    const scored = book.ordered().map((c) => ({ c, shared: c.codes.filter((code) => has(theirs.codes, code)) }))
      .filter((x) => x.shared.length)
      .sort((a, b) => b.shared.length - a.shared.length);
    const best = scored[0] ?? null;
    if (best) used.add(best.c.id);
    const mine = best?.c ?? null;
    const same = Boolean(mine) && mine.codes.length === theirs.codes.length && theirs.codes.every((code) => has(mine.codes, code));
    return { mine, theirs, shared: best?.shared ?? [], same };
  });
  for (const c of book.ordered()) if (!used.has(c.id) && c.codes.length) rows.push({ mine: c, theirs: null, shared: [], same: false });
  return rows;
}

export const GROUPING = Object.freeze({ KEPT: 'kept', CHANGED: 'changed', STANDS: 'stands' });
const GROUPING_WORDS = { kept: 'kept as I had grouped it', changed: 'changed after discussion', stands: 'discussed; the disagreement stands' };

// One record per difference in grouping, named by the partner's category
// (or, for one of mine they have no match for, by mine), with a reason.
export function recordGrouping(project, row, { choice, reason = '' }) {
  if (!GROUPING_WORDS[choice]) throw new Error(`There is no choice “${choice}”.`);
  const key = groupingKey(row);
  project.coders.groupings = { ...project.coders.groupings, [key]: { choice, reason: reason.trim(), at: Date.now() } };
  const name = project.coders.partner?.name || 'the partner';
  const words = groupWords(project.method);
  const theirs = row.theirs ? `${name} had “${row.theirs.name}”: ${listed(row.theirs.codes)}` : `${name} had no ${words.one} with these codes`;
  const mine = row.mine ? `I had “${row.mine.name}”: ${listed(row.mine.codes)}` : `I had no ${words.one} with these codes`;
  project.history.add(`Side by side, ${words.many}: ${GROUPING_WORDS[choice]}. ${mine}; ${theirs}`, { note: reason.trim() });
}

export const groupingKey = (row) => (row.theirs ? `theirs:${row.theirs.name}` : `mine:${row.mine.id}`);

// What the methods draft says about working with others: the differences
// settled by kind of decision, and the answers added from another coder.
export function teamWork(project) {
  const decisions = Object.values(project.coders.decisions ?? {});
  const count = (choice) => decisions.filter((d) => d.choice === choice).length;
  const added = (project.coders.added ?? []).reduce((n, a) => n + a.ids.length, 0);
  const by = [...new Set((project.coders.added ?? []).map((a) => a.by))];
  const groupings = Object.values(project.coders.groupings ?? {});
  const grouped = (choice) => groupings.filter((g) => g.choice === choice).length;
  const grouping = { settled: groupings.length, kept: grouped(GROUPING.KEPT), changed: grouped(GROUPING.CHANGED), stands: grouped(GROUPING.STANDS) };
  return { grouping, settled: decisions.length, mine: count(CHOICES.MINE), theirs: count(CHOICES.THEIRS), fresh: count(CHOICES.NEW), stands: count(CHOICES.STANDS), added, by, partner: project.coders.partner?.self ? '' : project.coders.partner?.name ?? '' };
}
