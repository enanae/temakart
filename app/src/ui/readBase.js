// Plan 5, week 1: how a count of students and what it is out of are said,
// worded the same on every screen.
import { plural } from './plural.js';
import { studentsReadForCoding } from '../core/readForCoding.js';

const number = (n) => n.toLocaleString('en-GB');

// "67 of 150 students". With nobody read yet there is nothing to be out of.
export const studentsOutOf = (count, base) => (base ? `${number(count)} of ${plural(base, 'student')}` : plural(count, 'student'));

// "150 of 200 students with at least one answer opened for coding": said once on a
// screen that counts students, while the count's base is not the whole file.
// '' once it is. One answer is enough to be in the base (answers come in
// random order, so asking for all of a student's would leave nearly nobody
// in it for most of the work); the words say so (plan 5, week 2).
export function readBaseWords(project, answers) {
  const all = new Set(answers.map((a) => a.personId)).size;
  const read = studentsReadForCoding(project, answers).size;
  return read < all ? `${number(read)} of ${plural(all, 'student')} with at least one answer opened for coding` : '';
}

export function readBaseHtml(ws) {
  const words = readBaseWords(ws.project, ws.answers ?? []);
  return words ? `<span class="small readBase">${words}</span>` : '';
}
