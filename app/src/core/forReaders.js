// Plan 6, week 1: files for readers (findings, quotes, the framework
// matrix, concordance lines, the codebook, the audit trail) can leave out
// who said what: the student's number in the project, the id in the data
// file and the groups shown beside a quote. The project keeps the link.
// Saunders, Kitzinger and Kitzinger 2015: a reader who can put one person's
// extracts together can recognise them; and readers must be told that the
// extracts are not linked. Pure functions.

// The columns and labels left out, as the person reads them: "student
// number, id and Studieprogram".
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
export const whoWords = (groupNames) => listed(['student number', 'id', ...groupNames]);

// What a file of quotes says about its quotes, as its last line.
export function quotesNote(groupNames, leaveOutWho) {
  if (leaveOutWho) return 'No student number, id or background information stands beside a quote in this file, so quotes from the same student are not linked. Their words can still show it. The researcher’s project keeps who said what.';
  return `Each quote names the student's number in this project and the id in the file${groupNames.length ? `, with ${groupNames.join(' and ')}` : ''}.`;
}

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// An id such as INT-001 is no ordinary word; "7" or "C5" can be, so those
// are looked for only after "student".
const standsAlone = (id) => id.length >= 4 && /\p{L}/u.test(id) && /\d/.test(id);
const asWritten = (found, words) => (/^\p{Lu}/u.test(found) ? words.charAt(0).toUpperCase() + words.slice(1) : words);

// Takes the students' numbers and ids out of text the person or the app
// wrote ("Applied “x” to student 046" becomes "... to a student").
// answers: [{ id, personId }]. Returns a function of a text.
export function withoutWho(answers) {
  const people = [...new Set(answers.map((a) => String(a.personId)))].sort((a, b) => b.length - a.length);
  const alone = people.filter(standsAlone);
  const student = new RegExp(`(?<![\\p{L}\\p{N}])(?:the )?student (?:${['\\d+', ...people.map(escaped)].join('|')})(?![\\p{L}\\p{N}])`, 'giu');
  const id = alone.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${alone.map(escaped).join('|')})(?![\\p{L}\\p{N}])`, 'gu') : null;
  const answerIds = new Set(answers.map((a) => String(a.id)));
  return (text) => {
    const named = String(text ?? '')
      .replace(student, (found) => asWritten(found, 'a student'))
      .replace(/(?<![\p{L}\p{N}])(answer) ([\p{L}\p{N}_-]+)/giu, (found, word, given) => (answerIds.has(given) ? asWritten(word, 'an answer') : found));
    return id ? named.replace(id, 'a student') : named;
  };
}

// A, B, ... Z, AA, AB, ...
function letterOf(n) {
  let left = n + 1;
  let letters = '';
  while (left > 0) { left -= 1; letters = String.fromCharCode(65 + (left % 26)) + letters; left = Math.floor(left / 26); }
  return letters;
}

// A letter for each student in one file, in a random order, so that it says
// nothing about the number or the place in the data file. Returns a Map in
// the order of the letters.
export function lettersFor(personIds, random = Math.random) {
  const order = [...new Set(personIds)];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return new Map(order.map((personId, i) => [personId, `Student ${letterOf(i)}`]));
}
