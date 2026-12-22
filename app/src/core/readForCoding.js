// Plan 5, week 1 (one number for one thing): what a count of students is
// "out of". Reading in Familiarisation says nothing about whether a code is
// missing from an answer, so every count of students with a code, category
// or theme is out of the students read FOR CODING, and every screen, table
// and export asks here.

// An answer opened while coding, or given a code (codes brought in from the
// file count too).
export function isReadForCoding(project, answerId) {
  return Boolean(project.readAnswers?.has(answerId)) || project.codes.codesOf(answerId).length > 0;
}

// The students with an answer read for coding. A student whose summary is
// charted (framework by question), or whose whole account is placed in a
// category (phenomenography), was read for that too.
export function studentsReadForCoding(project, answers) {
  const judgedWhole = new Set([
    ...(project.matrix?.all() ?? []).map((cell) => String(cell.personId)),
    ...(project.placedStudents?.() ?? []),
  ]);
  const read = new Set();
  for (const { id, personId } of answers) {
    if (judgedWhole.has(String(personId)) || isReadForCoding(project, id)) read.add(personId);
  }
  return read;
}

// The answers with a decision about what is left without a code: those the
// person opened and then left.
export const answersLeftBehind = (project) => project.judgedAnswers ?? project.readAnswers ?? new Set();
