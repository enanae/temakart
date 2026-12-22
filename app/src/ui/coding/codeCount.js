// Plan 5, week 4: how often a code was used, counted one way per method.
// Quantitative content analysis codes one answer at a time, so there it
// counts answers (the unit of analysis: Neuendorf 2017, ch. 3; Krippendorff
// 2019), on every screen from the codebook to the report. The qualitative
// methods count the students who have the code.
import { usesVariables } from '../../core/variables.js';
import { plural } from '../plural.js';

export const countsAnswers = (ws) => usesVariables(ws.project.method);

export const countUnit = (ws) => (countsAnswers(ws) ? 'answer' : 'student');

const studentsWith = (ws, code) => new Set(ws.project.codes.answersWith(code).map((id) => ws.studentOf(id))).size;

export const codeCount = (ws, code) => (countsAnswers(ws) ? ws.project.codes.answersWith(code).length : studentsWith(ws, code));

export const countWords = (ws, count) => plural(count, countUnit(ws));

// Every code with its count, most used first.
export function codeCounts(ws, codes = ws.project.codes.names()) {
  return codes.map((code) => ({ code, count: codeCount(ws, code) }))
    .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code));
}

// On the code's own entry: answers, and how many students they came from.
export function codeCountWords(ws, code) {
  const students = studentsWith(ws, code);
  return countsAnswers(ws) ? `${countWords(ws, codeCount(ws, code))} from ${plural(students, 'student')}` : plural(students, 'student');
}
