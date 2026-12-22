// Epic F1 with B2: de-identification decisions travel in the codebook file
// without any word from the answers. Each word is named by a fingerprint
// made from a secret of the interview file (the hash of its whole text,
// which no saved file holds) and the word, so a guess can only be checked
// by someone who has the interview file anyway; the partner's app
// finds the words itself and looks up their fingerprints. Students are
// named the same way, by a fingerprint of their id. The word as written
// (form) never goes in the file. Words and phrases a person typed in
// themselves cannot be found from a fingerprint, so they are only counted.
import { findWords } from './deidentify.js';

export const DEID_SHEET = 'De-identification';
const HEAD = ['Word fingerprint', 'Decision', 'Details'];
const DECISION = Object.freeze({ REPLACED: 'replaced', KEPT: 'not identifying' });

const toHex = (buffer, digits) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, digits);
const hash = async (salt, text) => toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}\u0000${text}`)), 16);

// A name of the person's own as its fingerprint (core/partnerFile.js).
export const fingerprintOf = (salt, name) => hash(salt, `name:${name}`);

// The entry as it may travel: no form, students by fingerprint.
async function shareable(entry, salt) {
  const { form: _form, numbers = {}, ...rest } = entry;
  const byStudent = {};
  for (const [personId, n] of Object.entries(numbers)) byStudent[await hash(salt, `student:${personId}`)] = n;
  return { ...rest, numbers: byStudent };
}

// The De-identification sheet, or null when nothing was decided, and how
// many words of the person's own were left out: { sheet, ownLeftOut }.
// salt: the interview file's secret, from answerFingerprints.
export async function deidSheet(deid, salt) {
  const own = new Set(deid.own.map((w) => w.trim().toLocaleLowerCase('nb')));
  const rows = [HEAD];
  let ownLeftOut = 0;
  for (const [key, entry] of Object.entries(deid.replaced)) {
    if (own.has(key)) { ownLeftOut++; continue; }
    rows.push([await hash(salt, key), DECISION.REPLACED, JSON.stringify(await shareable(entry, salt))]);
  }
  for (const key of Object.keys(deid.notIdentifying)) {
    if (own.has(key) || deid.replaced[key]) continue;
    rows.push([await hash(salt, key), DECISION.KEPT, '']);
  }
  return { sheet: rows.length > 1 ? { name: DEID_SHEET, rows } : null, ownLeftOut };
}

// Reads the sheet back: { fingerprint: { decision, details } }, or null.
export function readDeidSheet(sheets) {
  const sheet = sheets.find((s) => s.name === DEID_SHEET);
  if (!sheet) return null;
  const out = {};
  for (const row of sheet.rows) {
    const id = String(row[HEAD[0]] ?? '').trim();
    if (!id) continue;
    let details = null;
    try { details = row[HEAD[2]] ? JSON.parse(row[HEAD[2]]) : null; } catch { details = null; }
    out[id] = { decision: String(row[HEAD[1]] ?? '').trim(), details };
  }
  return out;
}

// Applies shared decisions to this project's de-identification. texts: as
// for findWords. A word this person already decided keeps their own
// decision. Returns { applied, kept, notFound }.
export async function applySharedDeid(deid, shared, texts, salt) {
  const rows = findWords(texts, deid.own);
  const students = [...new Set(texts.map((t) => t.personId ?? ''))];
  const studentOf = new Map();
  for (const id of students) studentOf.set(await hash(salt, `student:${id}`), id);
  const result = { applied: 0, kept: 0, notFound: 0 };
  const matched = new Set();
  for (const row of rows) {
    const id = await hash(salt, row.key);
    const decision = shared[id];
    if (!decision) continue;
    matched.add(id);
    if (deid.isChecked(row.key)) { result.kept++; continue; }
    if (decision.decision === DECISION.KEPT) deid.notIdentifying = { ...deid.notIdentifying, [row.key]: true };
    else if (decision.decision === DECISION.REPLACED && decision.details) {
      const numbers = {};
      for (const [student, n] of Object.entries(decision.details.numbers ?? {})) if (studentOf.has(student)) numbers[studentOf.get(student)] = n;
      deid.replaced = { ...deid.replaced, [row.key]: { ...decision.details, form: row.word, numbers } };
    } else continue;
    result.applied++;
  }
  result.notFound = Object.keys(shared).filter((id) => !matched.has(id)).length;
  return result;
}
