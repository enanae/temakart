// Epic F: two coders, option 2 of the E, F and computer tools sketch (fine
// for all 19 users, 4 December 2026). Each coder codes alone in their own
// browser from the same codebook file. When done, each saves a coding file:
// answer ids, a fingerprint of each answer, and codes, never text. In the
// Compare coders step one of them brings in the other's file. Independence
// holds because neither file ever held the other's codes.
import { relevanceOf, wholeUnit, UNIT_LABEL, UNIT_ROLES, REASON_NAMES } from './meaningUnits.js';
import { sameName } from './names.js';
import { compareFingerprints } from './fingerprint.js';
import { codeAgreement, codesOfBoth, variableAgreement } from './agreement.js';
import { usesVariables, appliesTo, questionsOfVariable } from './variables.js';
import { DEFAULT_OVERLAP, hasParts, partsDiffer, segmentAgreement, segmentsIn } from './segmentAgreement.js';
import { codebookSheet, searchTermsSheet, readCodebook, aboutPairs, NAMES_LINE, ABOUT_SHEET, ABOUT_KEYS, methodLabel, isoDay } from './codebookFile.js';
import { sampleLine, sampleSet } from './codingSample.js';
// The reliability sample and recoding it yourself live in codingSample.js
// (code-health day, plan 2 Lane B); they are still reached through here.
export * from './codingSample.js';
import { GROUPING, groupsOf } from './groupingSideBySide.js';
export * from './groupingSideBySide.js';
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
  constructor({ me = '', partner = null, decisions = {}, alphaOn = false, overlap = DEFAULT_OVERLAP, sample = null, recode = null, bar = null, earlier = [], tested = null, added = [], groupings = {}, alone = false, sent = {} } = {}) {
    // { name: the form it has in files for a second coder } (partnerFile.js).
    this.sent = { ...sent };
    // Round 16, side by side: { partnerCategoryName: { choice, reason, at } },
    // one record per difference in how the codes were grouped.
    this.groupings = { ...groupings };
    this.added = [...added]; // design round 60: [{ by, ids, at }], answers coded by another coder and added
    this.me = me;
    // Design round 56: the smallest acceptable alpha, { alpha, at } or null,
    // set (and logged) before the scores are seen; optional.
    this.bar = bar && Number.isFinite(bar.alpha) && Number.isFinite(bar.at) ? { alpha: bar.alpha, at: bar.at } : null;
    // Design round 56: the samples of earlier rounds of the loop, kept aside
    // so a new round's sample draws other answers: [{ round, ids, at, scores }].
    this.earlier = Array.isArray(earlier) ? earlier.filter((e) => e && Array.isArray(e.ids)).map((e) => ({ round: e.round, at: e.at, ids: e.ids.filter((x) => typeof x === 'string'), ...(e.scores ? { scores: String(e.scores) } : {}) })) : [];
    // Design round 54 (expert review Q4): the codebook as it stood when the
    // last agreement test came in, { at, book } (bookOf), or null.
    this.tested = tested && tested.book ? tested : null;
    // Design round 43: the reliability sample, { size, ids } or null: the
    // first `size` answers of the coding step's fixed random order.
    this.sample = sample && Array.isArray(sample.ids) ? { size: sample.ids.length, ids: sample.ids.filter((x) => typeof x === 'string'), ...(Array.isArray(sample.skip) && sample.skip.length ? { skip: sample.skip.map(String) } : {}), ...(Number.isInteger(sample.of) ? { of: sample.of } : {}), ...(sample.received ? { received: true } : {}) } : null;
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
    // Plan 2 B3: a student with no second coder recodes the sample
    // themselves (intracoder agreement, Mayring 2014; Schreier 2012).
    this.alone = alone === true;
  }

  static fromJSON(json) { return new CoderWork(json ?? {}); }

  toJSON() { return { me: this.me, partner: this.partner, decisions: this.decisions, alphaOn: this.alphaOn, overlap: this.overlap, sample: this.sample, recode: this.recode, bar: this.bar, earlier: this.earlier, tested: this.tested, added: this.added, groupings: this.groupings, alone: this.alone, sent: this.sent }; }
}

// The answers this coder looked at: opened for coding, or coded
// (core/readForCoding.js has the same rule for one answer).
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
    ['What this is', 'One coder’s coding from temakart. The other coder imports it on the Second coder step; you can also import your own again on a computer that does not keep your work.'],
    ['What it holds', `For ${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} looked at: the answer id, a fingerprint of the answer and its codes (an empty code means the answer was read and not coded). A code on part of an answer has Start and End: where the part starts and ends in the answer, counted in characters. Also the codebook: ${codes} ${codes === 1 ? 'code' : 'codes'} with definitions, coding rules, the answer id of each example and the category each code is grouped into.`],
    ['What it never holds', 'The answers themselves, or their embeddings. A memo or a condensed meaning unit can quote an answer.'],
    ['Judgements, patterns and memos', 'Every judgement (an account placed, a summary charted, an answer that fits, supports or contradicts) with who made it, named patterns with their answer ids, and your memos with their dates.'],
    ['Names in it', NAMES_LINE],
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
  if (format && format !== CODING_FORMAT && /codebook/.test(format)) throw new Error('This is a codebook file, not a coding file. Import it on the Codebook step.');
  // Backlog 5.6: a second coder who only checked pattern names saves a
  // file with no codes; an empty sheet does not survive the round trip.
  const sheet = sheets.find((s) => s.name === CODING_SHEET) ?? (format === CODING_FORMAT && sheets.some((s) => s.name === PATTERN_CHECKS_SHEET) ? { rows: [] } : null);
  if (format !== CODING_FORMAT || !sheet) throw new Error('This is not a coding file from temakart. Ask your partner to export one on the Second coder step.');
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
export const without = (list, others) => list.filter((x) => !others.some((y) => sameName(x, y)));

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
  // Grouping codes after the test changes no code. Only where categories are
  // variables does a code (a value) mean something else in another one.
  const moved = usesVariables(project.method) ? kept.filter((c) => now[c].category !== then[c].category).length : 0;
  const defined = kept.filter((c) => now[c].definition !== then[c].definition || now[c].rule !== then[c].rule).length;
  return { added, removed, moved, defined, total: added + removed + moved + defined, addedNames: names(now).filter((c) => !(c in then)) };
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
  if (toCheck) project.history.add(`Imported ${toCheck} ${toCheck === 1 ? 'pattern' : 'patterns'} named by ${file.coder || 'the partner'} to check blind in Pattern confirmation, with the same sample`);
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
// More of them than this are counted in the sentence, not named.
const MOST_VALUES_NAMED = 5;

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
    const rare = few.length > MOST_VALUES_NAMED ? `; ${few.length} of the ${variables.length} variables have a value on fewer than ${FEW_IN_SAMPLE} sample answers` : few.length ? `; values on fewer than ${FEW_IN_SAMPLE} sample answers: ${few.join(', ')}` : '';
    return `${kind} on ${a.answers} ${a.answers === 1 ? 'answer' : 'answers'}, by variable, lowest alpha first, no value counted as a value: ${each}${rare}`;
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

export const listed = (codes) => (codes.length ? codes.map((c) => `“${c}”`).join(', ') : 'no code');

// Settles one disagreement in this project: keep my codes, take the
// partner's, or keep the codes both gave plus a new one. who: how the
// audit trail names the answer. The entry names both codings, the
// decision and the reason.
// One coder's side of a row in the audit trail: the codes, and the
// relevance mark when there is one.
export function side(row, who) {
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
