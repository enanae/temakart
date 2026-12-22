// Plan 5, week 1: how a count of students and what it is out of are said,
// worded the same on every screen.
import { plural } from './plural.js';
import { studentsReadForCoding } from '../core/readForCoding.js';

const number = (n) => n.toLocaleString('en-GB');

// "67 of 150 students". With nobody read yet there is nothing to be out of.
export const studentsOutOf = (count, base) => (base ? `${number(count)} of ${plural(base, 'student')}` : plural(count, 'student'));

// "150 of 200 students read for coding": said once on a screen that counts
// students, while the count's base is not the whole file. '' once it is.
export function readBaseWords(project, answers) {
  const all = new Set(answers.map((a) => a.personId)).size;
  const read = studentsReadForCoding(project, answers).size;
  return read < all ? `${number(read)} of ${plural(all, 'student')} read for coding` : '';
}

export function readBaseHtml(ws) {
  const words = readBaseWords(ws.project, ws.answers ?? []);
  return words ? `<span class="small readBase">${words}</span>` : '';
}
