// Epic B3: the check before every export. It looks at what the file would
// hold with only the decided placeholders in, and lists the words that may
// identify a student and that the person has not decided on yet (the saved file
// shows them as placeholders, plan 5 week 3). Small groups of students are in
// columnsTogether.js. It warns and never blocks; every choice goes in
// the audit trail.
import { capitalOnly, wordsToCheckIn } from './deidentify.js';

const AROUND = 40;

// rows: from findWords over the whole project; deid: project.deid;
// outgoing: [{ text, where }], the texts the file will hold, as shown.
// Returns [{ row, where, context: { before, word, after } }], one per
// word, at its first use in the file.
export function wordsLeft(rows, deid, outgoing) {
  const found = [];
  for (const row of rows.filter((r) => !deid.isChecked(r.key))) {
    const uses = outgoing.flatMap(({ text, where }) => usesIn(text, row).map((use) => ({ ...use, text, where })));
    if (!uses.length) continue;
    const { text, where, start, word } = uses[0];
    const end = start + word.length;
    const context = {
      before: (start > AROUND ? '…' : '') + text.slice(Math.max(0, start - AROUND), start),
      word,
      after: text.slice(end, end + AROUND) + (end + AROUND < text.length ? '…' : ''),
    };
    found.push({ row, where, context, uses: uses.length });
  }
  return found;
}

// The uses of a row's word in one text. A word found with a capital
// letter (a name, a place) counts only where it has one, as in
// De-identify, so "Per" never flags "per"; words the person added count
// in any case.
function usesIn(text, row) {
  const uses = [];
  let at = 0;
  for (const piece of wordsToCheckIn(text, new Map([[row.key, capitalOnly(row)]]))) {
    if (piece.check) uses.push({ start: at, word: piece.text });
    at += piece.text.length;
  }
  return uses;
}

// The quotes of a file by student, the most quoted first: several small
// details can point to one person together (Saunders, Kitzinger and Kitzinger
// 2015, on jigsaw identification). rows: from quoteRows; a quote under two
// themes is one quote. Returns [{ personId, rows }].
export function quotesByStudent(rows) {
  const said = new Map();
  for (const row of rows) {
    const own = said.get(row.personId) ?? new Map();
    said.set(row.personId, own.set(row.quoteId, own.get(row.quoteId) ?? row));
  }
  return [...said].map(([personId, own]) => ({ personId, rows: [...own.values()] }))
    .sort((a, b) => b.rows.length - a.rows.length);
}
