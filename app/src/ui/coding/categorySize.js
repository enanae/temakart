// How much a category holds, in the same words on the grouping board and on
// the overview (backlog 12.6): its codes, or what the levels below it hold,
// and its students only where the project shows student counts (design round
// 55; Braun and Clarke 2021: frequency is not importance).
import { heldBelow } from '../../core/categoryHolds.js';
import { plural } from '../plural.js';

export function codesIn(ws, category) {
  const there = new Set(ws.project.codesToGroup().map((code) => code.toLocaleLowerCase()));
  return category.codes.filter((code) => there.has(code.toLocaleLowerCase()));
}

export const studentsNote = (ws, category) => (ws.project.countsShown() ? ` · ${ws.ofStudents(ws.categoryStudents(category).size)}` : '');

export const categorySize = (ws, category) => `${heldBelow(ws.project, category) || plural(codesIn(ws, category).length, ...ws.project.codeNoun)}${studentsNote(ws, category)}`;
