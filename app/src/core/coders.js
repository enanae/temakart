// Epic F: two coders, option 2 of the E, F and computer tools sketch (fine
// for all 19 users, 4 December 2026). Each coder codes alone in their own
// browser from the same codebook file. When done, each saves a coding file:
// answer ids, a fingerprint of each answer, and codes, never text. In the
// Compare coders step one of them brings in the other's file. Independence
// holds because neither file ever held the other's codes.
import { sameName } from './names.js';
import { compareFingerprints } from './fingerprint.js';
import { codebookSheet, readCodebook, aboutPairs, ABOUT_SHEET, ABOUT_KEYS, methodLabel, isoDay } from './codebookFile.js';

export const CODING_FORMAT = 'temakart coding, version 1';
const CODING_SHEET = 'Coding';
const KEY = Object.freeze({ coder: 'Coder', answers: 'Answers looked at' });
const HEAD = Object.freeze({ id: 'Answer id', fingerprint: 'Answer fingerprint', code: 'Code' });

// What this project keeps about the two coders: the name or initials this
// coder puts in the coding file, and (from F3) the partner's coding.
export class CoderWork {
  constructor({ me = '', partner = null, decisions = {}, alphaOn = false } = {}) {
    this.me = me;
    this.partner = partner; // { name, fileName, at, fingerprint, coding, cards } or null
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
  const rows = [[HEAD.id, HEAD.fingerprint, HEAD.code]];
  for (const id of ids) {
    const codes = coding[id].length ? coding[id] : [''];
    for (const code of codes) rows.push([id, fingerprints.byAnswer[id], code]);
  }
  const codes = project.codeNames().length;
  const about = [
    ['What this is', 'One coder’s coding from temakart. The other coder brings it in on the two-coder step; you can also bring your own back in on a computer that does not keep your work.'],
    ['What it holds', `For ${ids.length} ${ids.length === 1 ? 'answer' : 'answers'} looked at: the answer id, a fingerprint of the answer and its codes (an empty code means the answer was read and given none). Also the codebook: ${codes} ${codes === 1 ? 'code' : 'codes'} with definitions, coding rules and the answer id of each example.`],
    ['What it never holds', 'Interview text, memos, or the computer’s readings of the answers.'],
    ['About the fingerprints', 'A fingerprint is a short code made from an answer’s id and text, so the app can check that both coders coded the same answers. The text cannot be read back from it. Someone who guessed a very short answer word for word could check the guess against it.'],
    [KEY.coder, coder.trim()],
    [KEY.answers, String(ids.length)],
    [ABOUT_KEYS.fingerprint, fingerprints.file],
    ['Method', methodLabel(project.method)],
    [ABOUT_KEYS.method, project.method ? `${project.method.id}/${project.method.kind}` : ''],
    ['Made', isoDay(at)],
    [ABOUT_KEYS.format, CODING_FORMAT],
  ];
  return [{ name: CODING_SHEET, rows }, codebookSheet(project), { name: ABOUT_SHEET, rows: [['About', ''], ...about] }];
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
  for (const row of sheet.rows) {
    const id = String(row[HEAD.id] ?? '').trim();
    if (!id) continue;
    fingerprints[id] = String(row[HEAD.fingerprint] ?? '').trim();
    coding[id] ??= [];
    const code = String(row[HEAD.code] ?? '').trim();
    if (code && !coding[id].some((c) => sameName(c, code))) coding[id].push(code);
  }
  let book = null;
  try { book = readCodebook(sheets.filter((s) => s.name !== CODING_SHEET)); } catch { book = null; }
  return { coder: about.get(KEY.coder) ?? '', fingerprint: about.get(ABOUT_KEYS.fingerprint) ?? '', method: about.get(ABOUT_KEYS.method) ?? '', fingerprints, coding, book };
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
    for (const code of list) if (project.codeAnswer(id, code) !== null) codes++;
  }
  const answers = Object.keys(file.coding).length;
  project.history.add(`Brought back my own coding file “${fileName}”: ${answers} ${answers === 1 ? 'answer' : 'answers'}, ${codes} ${codes === 1 ? 'code' : 'codes'} given`);
  return { answers, codes };
}
