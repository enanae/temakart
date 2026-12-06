// Epic F: two coders, option 2 of the E, F and computer tools sketch (fine
// for all 19 users, 4 December 2026). Each coder codes alone in their own
// browser from the same codebook file. When done, each saves a coding file:
// answer ids, a fingerprint of each answer, and codes, never text. In the
// Compare coders step one of them brings in the other's file. Independence
// holds because neither file ever held the other's codes.
import { sameName } from './names.js';
import { compareFingerprints } from './fingerprint.js';
import { codeAgreement, codesOfBoth } from './agreement.js';
import { codebookSheet, readCodebook, aboutPairs, ABOUT_SHEET, ABOUT_KEYS, methodLabel, isoDay } from './codebookFile.js';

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
  constructor({ me = '', partner = null, decisions = {}, alphaOn = false } = {}) {
    this.me = me;
    this.partner = partner; // { name, fileName, at, fingerprint, model, coding, cards } or null
    this.decisions = { ...decisions }; // F3: { answerId: { choice, codes, reason, at } }
    this.alphaOn = alphaOn; // F4: off by default
  }

  static fromJSON(json) { return new CoderWork(json ?? {}); }

  toJSON() { return { me: this.me, partner: this.partner, decisions: this.decisions, alphaOn: this.alphaOn }; }
}

// The answers this coder looked at: read in the coding step, or coded.
export function lookedAt(project) {
  return [...new Set([...project.readAnswers, ...project.codes.byAnswer.keys()])];
}

// { answerId: [code, ...] } for every answer looked at; [] means read and
// given no code, which counts as a judgement.
export function codingOf(project) {
  return Object.fromEntries(lookedAt(project).map((id) => [id, [...project.codes.codesOf(id)]]));
}

// The sheets of the coding file: [{ name, rows }]. fingerprints: from
// answerFingerprints. coder: the name or initials typed, or ''.
export function codingFileSheets(project, { fingerprints, coder = '', at = Date.now() }) {
  const coding = codingOf(project);
  const ids = Object.keys(coding).filter((id) => id in fingerprints.byAnswer);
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
    ['What it holds', `For ${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} looked at: the answer id, a fingerprint of the answer and its codes (an empty code means the answer was read and given none). A code on part of an answer has Start and End: where the part starts and ends in the answer, counted in characters. Also the codebook: ${codes} ${codes === 1 ? 'code' : 'codes'} with definitions, coding rules and the answer id of each example.`],
    ['What it never holds', 'Interview text, memos, or the computer’s readings of the answers.'],
    ['About the fingerprints', 'A fingerprint is a short code made from an answer’s id and text, so the app can check that both coders coded the same answers. The text cannot be read back from it. Someone who guessed a very short answer word for word could check the guess against it.'],
    [KEY.coder, coder.trim()],
    [KEY.answers, String(ids.length)],
    [KEY.model, modelLine(project)],
    [ABOUT_KEYS.fingerprint, fingerprints.file],
    ['Method', methodLabel(project.method)],
    [ABOUT_KEYS.method, project.method ? `${project.method.id}/${project.method.kind}` : ''],
    ['Made', isoDay(at)],
    [ABOUT_KEYS.format, CODING_FORMAT],
  ];
  return [{ name: CODING_SHEET, rows }, codebookSheet(project), { name: ABOUT_SHEET, rows: [['About', ''], ...about] }];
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
  const sheet = sheets.find((s) => s.name === CODING_SHEET);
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
  return { coder: about.get(KEY.coder) ?? '', model: about.get(KEY.model) ?? '', fingerprint: about.get(ABOUT_KEYS.fingerprint) ?? '', method: about.get(ABOUT_KEYS.method) ?? '', fingerprints, coding, segments, whole, book };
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
  project.history.add(`Brought back my own coding file “${fileName}”: ${answers} ${answers === 1 ? 'answer' : 'answers'}, ${codes} ${codes === 1 ? 'code' : 'codes'} given`);
  return { answers, codes };
}

// ---- F3: compare coders ----

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.some((y) => sameName(x, y)));
const without = (list, others) => list.filter((x) => !others.some((y) => sameName(x, y)));

// Brings in the partner's coding file. Keeps a copy of this coder's coding
// as it stands, so agreement is always measured on the two independent
// codings, whatever is settled later. Returns { both, differ }.
export function bringInPartner(project, file, fileName, at = Date.now()) {
  const mine = codingOf(project);
  const cards = Object.fromEntries((file.book?.rows ?? []).map(({ name, definition, rule }) => [name, { definition, rule }]));
  project.coders.partner = { name: file.coder, fileName, at, fingerprint: file.fingerprint, model: file.model ?? '', coding: file.coding, cards, mine };
  project.coders.decisions = {};
  const both = Object.keys(mine).filter((id) => id in file.coding).length;
  const differ = disagreements(project).length;
  const who = file.coder ? `the partner’s (${file.coder})` : 'the partner’s';
  project.history.add(`Imported ${who} coding file “${fileName}”: ${both} ${both === 1 ? 'answer' : 'answers'} coded by both, ${differ} coded differently`);
  return { both, differ };
}

// The answers both coders looked at and coded differently, in the order
// given (file order): [{ id, shared, onlyMine, onlyTheirs }].
export function disagreements(project, order = null) {
  const partner = project.coders.partner;
  if (!partner) return [];
  const ids = Object.keys(partner.mine).filter((id) => id in partner.coding);
  const sorted = order ? ids.sort((a, b) => (order.get(a) ?? Infinity) - (order.get(b) ?? Infinity)) : ids;
  return sorted
    .filter((id) => !sameSet(partner.mine[id], partner.coding[id]))
    .map((id) => {
      const mine = partner.mine[id];
      const theirs = partner.coding[id];
      return { id, shared: mine.filter((c) => theirs.some((t) => sameName(c, t))), onlyMine: without(mine, theirs), onlyTheirs: without(theirs, mine) };
    });
}

export const CHOICES = Object.freeze({ MINE: 'mine', THEIRS: 'theirs', NEW: 'new' });
const CHOICE_WORDS = { mine: 'kept my codes', theirs: 'took the partner’s codes', new: 'gave a new code' };

const listed = (codes) => (codes.length ? codes.map((c) => `“${c}”`).join(', ') : 'no code');

// Settles one disagreement in this project: keep my codes, take the
// partner's, or keep the codes both gave plus a new one. who: how the
// audit trail names the answer. The entry names both codings, the
// decision and the reason.
export function settle(project, row, { choice, code = '', reason = '', who }) {
  const partner = project.coders.partner;
  let target;
  if (choice === CHOICES.MINE) target = partner.mine[row.id];
  else if (choice === CHOICES.THEIRS) target = partner.coding[row.id];
  else if (choice === CHOICES.NEW) {
    if (!code.trim()) throw new Error('Type the new code first.');
    target = [...row.shared, project.findCode(code) ?? code.trim()];
  } else throw new Error(`There is no choice “${choice}”.`);
  const now = project.codes.codesOf(row.id);
  for (const c of without(now, target)) project.uncodeAnswer(row.id, c);
  for (const c of without(target, now)) {
    const added = project.codeAnswer(row.id, c);
    const card = partner.cards[Object.keys(partner.cards).find((k) => sameName(k, c))];
    if (!added || !card) continue;
    for (const field of ['definition', 'rule']) if (card[field] && !project.codeCards.of(added)[field]) project.codeCards.set(added, field, card[field]);
    project.codeCards.commit(added);
  }
  project.coders.decisions = { ...project.coders.decisions, [row.id]: { choice, codes: [...target], reason: reason.trim(), at: Date.now() } };
  const partnerName = partner.name || 'the partner';
  const mine = [...row.shared, ...row.onlyMine];
  const theirs = [...row.shared, ...row.onlyTheirs];
  const what = choice === CHOICES.NEW ? `${CHOICE_WORDS.new} “${target.at(-1)}”` : CHOICE_WORDS[choice];
  project.history.add(`Compare coders, ${who}: ${what}. I had ${listed(mine)}, ${partnerName} had ${listed(theirs)}`, { note: reason.trim() });
}

// F4: agreement on the two independent codings, or null before the
// partner's file is in.
export function agreementOf(project) {
  const partner = project.coders.partner;
  if (!partner) return null;
  const { mine, coding } = partner;
  return codeAgreement(mine, coding, codesOfBoth(mine, coding));
}

// F4: Krippendorff's alpha is off by default and shown only when switched on.
export function switchAlpha(project, on) {
  project.coders.alphaOn = on;
  project.history.add(`Switched ${on ? 'on' : 'off'} Krippendorff’s alpha for the two coders`);
}
