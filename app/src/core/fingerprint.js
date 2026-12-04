// Epic F: a fingerprint of the interview file, so two coders can check that
// they coded the same answers without sending any text. Each answer gets a
// short code made from its id and text (the first 8 hex digits of its
// SHA-256 hash); the file's fingerprint is made from those. The text cannot
// be read back from a fingerprint. A guess of a very short answer, word for
// word, could be checked against it, which the file says.
const toHex = (buffer, digits) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, digits);

const sha256 = (text) => crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));

// The same text, whatever the spacing or Unicode form it was saved in.
export const normalText = (text) => String(text ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

export const ANSWER_DIGITS = 8;
export const FILE_DIGITS = 16;

// answers: [{ id, text }]. Resolves to { file, byAnswer: { id: fingerprint },
// secret }.
export async function answerFingerprints(answers) {
  const byAnswer = {};
  for (const { id, text } of answers) byAnswer[id] = toHex(await sha256(`${id}\u0000${normalText(text)}`), ANSWER_DIGITS);
  return { file: await fileFingerprint(byAnswer), byAnswer, secret: await secretOf(answers) };
}

// A key made from the whole text of the file, which no file the app saves
// holds or can rebuild: only someone with the interview file can make it.
// Used to name de-identified words in a shared file (sharedDeid.js).
async function secretOf(answers) {
  const all = [...answers].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).map(({ id, text }) => `${id}\u0000${normalText(text)}`).join('\n');
  return toHex(await sha256(`temakart secret\u0000${all}`), 64);
}

// The file's fingerprint from the answers' fingerprints, in id order.
export async function fileFingerprint(byAnswer) {
  const lines = Object.keys(byAnswer).sort().map((id) => `${id}:${byAnswer[id]}`).join('\n');
  return toHex(await sha256(lines), FILE_DIGITS);
}

// How two files differ: answers in only one of them, and answers in both
// whose text differs. Returns { same, onlyMine, onlyTheirs, changed }.
export function compareFingerprints(mine, theirs) {
  const onlyMine = Object.keys(mine).filter((id) => !(id in theirs)).length;
  const onlyTheirs = Object.keys(theirs).filter((id) => !(id in mine)).length;
  const changed = Object.keys(mine).filter((id) => id in theirs && mine[id] !== theirs[id]).length;
  return { same: onlyMine + onlyTheirs + changed === 0, onlyMine, onlyTheirs, changed };
}
