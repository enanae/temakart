// Comparing groups honestly: every count is students, out of the students
// read so far in the group, because a student nobody has read yet is not a
// student who said nothing. Groups with few students read are marked,
// because a count there says little on its own. Pure functions over
// students and their groups.

export const SMALL_GROUP = 12;

// students: [{ id, groups: { Faculty: 'HF', Year: '1.year' } }]
// by: a list of group names, such as ['Faculty'] or ['Faculty', 'Year'].
// Returns the groups in first-seen order: [{ key, label, values, students: [id] }].
export function groupStudents(students, by) {
  const groups = new Map();
  for (const student of students) {
    const values = by.map((name) => student.groups[name] || '(none)');
    const key = values.join('\n');
    if (!groups.has(key)) groups.set(key, { key, label: values.join(' · '), values, students: [] });
    groups.get(key).students.push(student.id);
  }
  return [...groups.values()];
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

