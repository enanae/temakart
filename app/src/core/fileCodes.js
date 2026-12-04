// Codes typed in the file's KODER column, sorted against what the project
// already knows, so the person decides about each code once: on a later
// visit only codes that are new in the file are offered again.
// (Ane, 2026-12-04: "don't like that i have to redo this every time i open
// the file".)
import { sameName } from './names.js';

const studentKey = (answerIds) => answerIds.join('\n');

function knownCodes(entries) {
  const known = new Map();
  for (const { answerIds, codes } of entries) {
    const key = studentKey(answerIds);
    known.set(key, [...(known.get(key) ?? []), ...codes]);
  }
  return known;
}

// Keeps, per student, only the codes for which `keep(code, known)` holds.
function pick(list, keep) {
  return list
    .map(({ answerIds, codes, ...rest }) => ({ ...rest, answerIds, codes: codes.filter((code) => keep(studentKey(answerIds), code)) }))
    .filter((entry) => entry.codes.length);
}

// list: [{ studentId, answerIds, codes }] from codesForStudents.
// Returns { fresh, leftOut, already }: codes never decided about, codes the
// person left out on an earlier visit, and how many were brought in before.
export function sortFileCodes(list, project) {
  const brought = knownCodes(project.broughtIn);
  const left = knownCodes(project.codesLeftOut);
  const has = (known) => (key, code) => (known.get(key) ?? []).some((c) => sameName(c, code));
  const isBrought = has(brought);
  const isLeft = has(left);
  const fresh = pick(list, (key, code) => !isBrought(key, code) && !isLeft(key, code));
  const leftOut = pick(list, (key, code) => !isBrought(key, code) && isLeft(key, code));
  const already = list.reduce((sum, { answerIds, codes }) => sum + codes.filter((code) => isBrought(studentKey(answerIds), code)).length, 0);
  return { fresh, leftOut, already };
}

// What the table screen offers: the codes to decide about, and why.
// kind: 'first' (never decided), 'new' (new in the file since codes were
// brought in), 'leftOut' (left out before, offered quietly), 'done'
// (all brought in before), or null when the file has no codes.
export function codesOffer(list, project) {
  const { fresh, leftOut, already } = sortFileCodes(list, project);
  if (fresh.length) return { kind: already || leftOut.length ? 'new' : 'first', list: fresh, already };
  if (leftOut.length) return { kind: 'leftOut', list: leftOut, already };
  return { kind: already ? 'done' : null, list: [], already };
}

export const codeCount = (list) => list.reduce((sum, c) => sum + c.codes.length, 0);
