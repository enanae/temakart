// Comparing groups honestly: every count is students, out of the students
// read so far in the group, because a student nobody has read yet is not a
// student who said nothing. Groups with few students with an answer opened for coding are marked,
// because a count there says little on its own. Pure functions over
// students and their groups.

import { groupValues } from './ticks.js';

export const SMALL_GROUP = 12;

// students: [{ id, groups: { Faculty: 'HF', Year: '1.year' } }]
// by: a list of group names, such as ['Faculty'] or ['Faculty', 'Year'].
// Returns the groups in first-seen order: [{ key, label, values, students: [id] }].
// A tick-box set (Ticks) puts a student in one group per ticked box, as
// survey tools count a multiple response set, so a student can be in more
// than one group and the groups' students add up to more than all.
export function groupStudents(students, by) {
  const groups = new Map();
  for (const student of students) {
    let combos = [[]];
    for (const name of by) combos = combos.flatMap((combo) => groupValues(student.groups[name]).map((v) => [...combo, v]));
    for (const values of combos) {
      const key = values.join('\n');
      if (!groups.has(key)) groups.set(key, { key, label: values.join(' · '), values, students: [] });
      groups.get(key).students.push(student.id);
    }
  }
  return [...groups.values()];
}

// Whether some student is in more than one of these groups (a tick-box set).
export const overlapping = (groups) => {
  const seen = new Set();
  return groups.some((g) => g.students.some((id) => seen.has(id) || !seen.add(id)));
};

// Each student's groups, by name: a Map of student id -> [name]. A student
// ticked in several boxes of a set is in each of those groups, so a check
// that is judged per group (machine coding, its spot check) counts them in
// every one, never only the last. nameOf(group, k) names a group.
export function groupsByStudent(groups, nameOf = (g) => g.label) {
  const byStudent = new Map();
  groups.forEach((g, k) => {
    for (const id of g.students) {
      if (!byStudent.has(id)) byStudent.set(id, []);
      byStudent.get(id).push(nameOf(g, k));
    }
  });
  return byStudent;
}

// For one set of students (a category), how many of each group are in it,
// out of the students read in that group (seen: a Set of student ids).
// Returns [{ group, count, read, size, small }].
export function countByGroup(groups, inCategory, seen) {
  return groups.map((group) => {
    const read = group.students.filter((id) => seen.has(id)).length;
    return {
      group,
      count: group.students.filter((id) => inCategory.has(id)).length,
      read,
      size: group.students.length,
      small: read < SMALL_GROUP,
    };
  });
}


// The one warning about small groups, worded the same in Compare groups and
// in the report (round 14: the report left it out, so a table of 7 students
// read out of 200 looked finished). Returns '' when no group is small.
export function smallGroupsWarning(groups, seen) {
  const reads = groups.map((g) => g.students.filter((id) => seen.has(id)).length);
  if (reads.every((n) => n < SMALL_GROUP)) return `Every group has under ${SMALL_GROUP} students with an answer opened for coding, so each count says little on its own.`;
  if (reads.some((n) => n > 0 && n < SMALL_GROUP)) return `Groups with under ${SMALL_GROUP} students with an answer opened for coding are marked; a count there says little on its own.`;
  return '';
}
