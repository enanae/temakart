// Two-week plan, story B1 (expert review cause 5; design round 58 "not
// done"): the last three kinds of going back after a change.
// - Åkerlind (2005): a category of description rewritten after accounts
//   were placed in it. Each placement made against the old description is
//   to look at again: keep it where it is, or move it.
// - Framework (Gale and colleagues 2013): a cell charted, then the
//   student's answers recoded under that code. The summary may no longer
//   hold: it still stands, or it is rewritten.
// - Summative (Hsieh and Shannon 2005): a search term's words changed after
//   uses were coded (in changes.js, CHANGE.TERM, as the other lists).
// Only ids and times are kept, never interview text.
import { PRIMARY } from './accounts.js';
import { SUMMARY } from './frameworkMatrix.js';

const timeOf = (j) => (j.at ? Date.parse(j.at) || 0 : 0);
const keyOf = (code) => code.trim().toLocaleLowerCase();

// The students placed in a category before its description was rewritten.
export function placedBeforeRewrite(project, category) {
  const since = category?.rewrittenAt;
  if (!since) return [];
  return project.judgements.where({ label: category.id, role: PRIMARY }).filter((j) => timeOf(j) < since).map((j) => j.unit.student);
}

// Every category with placements to look at again: [{ category, students }].
export function stalePlacements(project) {
  return project.categories.categories
    .map((category) => ({ category, students: placedBeforeRewrite(project, category) }))
    .filter((x) => x.students.length);
}

// The framework cells charted before the student's answers got or lost the
// cell's code: [{ personId, code }], in the order charted. Needs the
// workspace's studentOfAnswer (the file holds who wrote which answer).
export function recodedCells(project) {
  const studentOf = project.studentOfAnswer;
  if (!studentOf) return [];
  const latest = new Map();
  for (const [id, codes] of Object.entries(project.codingChanges.byAnswer)) {
    const student = studentOf(id);
    if (student === undefined || student === null) continue;
    for (const [code, at] of Object.entries(codes)) {
      const key = `${student}|${code}`;
      if (at > (latest.get(key) ?? 0)) latest.set(key, at);
    }
  }
  // A code no longer in use has no column in the matrix: nothing to look at.
  return project.judgements.where({ role: SUMMARY })
    .filter((j) => project.findCode(j.label))
    .filter((j) => (latest.get(`${j.unit.student}|${keyOf(j.label)}`) ?? 0) > timeOf(j))
    .map((j) => ({ personId: j.unit.student, code: j.label }));
}

