// What several background columns say together (backlog 32.1, 29 Dec 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ColumnDecisions, columnsBeside } from '../src/core/besideAnswers.js';
import { LEFT_OUT, columnsTogether, groupKeyOf, groupTexts, isShownAnyway, smallWithout } from '../src/core/columnsTogether.js';
import { answersShown, columnsLeft, columnsOnCard, groupsBeside, leftOutGroups, togetherOf } from '../src/ui/besideAnswers.js';
import { effectHtml, smallGroupsHtml, smallGroupsInFileHtml } from '../src/ui/smallGroups.js';
import { answerTable, countSheets } from '../src/core/reportTables.js';
import { Project } from '../src/core/project.js';

const many = (n, from, background) => Array.from({ length: n }, (_, i) => ({ id: `a-${from + i}`, personId: `INT-${from + i}`, background, text: 'Greit nok.' }));
// Every faculty and every year has five students or more; law in year 2 has two.
const units = [...many(6, 100, { Faculty: 'Law', Year: '1' }), ...many(2, 200, { Faculty: 'Law', Year: '2' }), ...many(6, 300, { Faculty: 'Arts', Year: '2' }), ...many(1, 400, { Faculty: 'Arts', Year: '1' })];
const NAMES = ['Faculty', 'Year'];
const column = (name) => columnsBeside(units, NAMES).find((c) => c.name === name);
const workspace = (project = new Project()) => ({ project, corpus: { units }, shown: NAMES });
const lawInYear2 = units.find((u) => u.personId === 'INT-200');
const lawInYear1 = units[0];

test('columns that are harmless one by one can make small groups together', () => {
  const ws = workspace();
  assert.deepEqual(columnsLeft(ws), [], 'no single column is asked about');
  const { names, small, alone, total } = togetherOf(ws);
  assert.deepEqual({ names, small, alone, total }, { names: NAMES, small: 3, alone: 1, total: 15 });
  assert.deepEqual(columnsOnCard(ws).map((c) => c.name), NAMES, 'De-identify names the columns that do it');
});

test('one column makes no group together, and a student with several answers counts once', () => {
  assert.equal(columnsTogether(units, ['Year'], new ColumnDecisions()).small, 0);
  assert.equal(columnsTogether([...units, ...units], NAMES, new ColumnDecisions()).small, 3);
});

test('only what a reader can read counts: a placeholder does not, an own label does', () => {
  const columns = new ColumnDecisions();
  assert.equal(smallWithout(units, NAMES, columns, 'Year'), 0);
  columns.replace(column('Year'));
  assert.equal(columnsTogether(units, NAMES, columns).small, 0);
  columns.relabel('Year', { 1: 'first', 2: 'later' });
  assert.equal(columnsTogether(units, NAMES, columns).small, 3);
  columns.relabel('Year', { 1: 'first two', 2: 'first two' });
  assert.equal(columnsTogether(units, NAMES, columns).small, 0, 'a wider group takes them in');
});

test('until something else is chosen, the columns are left out beside these students only', () => {
  const ws = workspace();
  assert.deepEqual(groupsBeside(ws, lawInYear2), [`Faculty and Year ${LEFT_OUT}`]);
  assert.deepEqual(groupsBeside(ws, lawInYear1), ['Faculty: Law', 'Year: 1']);
  assert.deepEqual([...leftOutGroups(ws, units)].sort(), ['Faculty: Arts · Year: 1', 'Faculty: Law · Year: 2']);
});

test('the files that name each student leave the same groups out, and count them together', () => {
  const ws = workspace();
  const leaveOut = leftOutGroups(ws, units);
  const answers = answersShown(ws, units);
  const context = { answers, numbers: new Map(units.map((u, i) => [u.personId, String(i)])), groupNames: NAMES, leaveOut, shownAnswer: (a) => a.text };
  const { csv } = answerTable(ws.project, context);
  assert.match(csv, /a-200,.*left out,left out/);
  assert.match(csv, /a-100,.*Law,1/);
  const { sheets } = countSheets(ws.project, context);
  const perStudent = sheets.find((s) => s.rows[0][0] === 'Student').rows.find((r) => r[1] === 'INT-200');
  assert.deepEqual(perStudent.slice(2, 4), [LEFT_OUT, LEFT_OUT]);
  const [heads] = sheets.find((s) => s.name === 'By group').rows;
  assert.equal(heads.filter((h) => /^(Law|Arts)/.test(h)).length, 2, 'only the large groups have their own column');
  assert.ok(heads.some((h) => h.startsWith('All groups of fewer than five students (3 students')));
});

test('the person can show the columns for these students too, until more students are concerned', () => {
  const ws = workspace();
  ws.project.showSmallGroups(togetherOf(ws));
  assert.equal(leftOutGroups(ws, units).size, 0);
  assert.deepEqual(groupsBeside(ws, lawInYear2), ['Faculty: Law', 'Year: 2']);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(ws.project.toJSON())));
  assert.deepEqual(again.report.shownTogether, { names: NAMES, small: 3 }, 'kept with the project');
  assert.ok(!isShownAnyway(again.report.shownTogether, { names: NAMES, small: 4 }));
  assert.ok(!isShownAnyway(again.report.shownTogether, { names: [...NAMES, 'Gender'], small: 3 }));
  assert.doesNotMatch(ws.project.history.entries.map((e) => e.text).join('\n'), /Law|Arts/, 'the audit trail names no value');
  ws.project.leaveOutSmallGroups();
  assert.equal(leftOutGroups(ws, units).size, 2);
});

test('a group kept in an earlier version stays, and the others are left out', () => {
  const ws = workspace(new Project({ report: { smallGroups: { [groupKeyOf(lawInYear2.background, NAMES)]: 'keep' } } }));
  assert.deepEqual([...leftOutGroups(ws, units)], ['Faculty: Arts · Year: 1']);
});

test('columns are named once when all are left out, and one by one otherwise', () => {
  assert.deepEqual(groupTexts([['A', LEFT_OUT], ['B', LEFT_OUT]]), [`A and B ${LEFT_OUT}`]);
  assert.deepEqual(groupTexts([['A', 'x'], ['B', LEFT_OUT]]), ['A: x', `B: ${LEFT_OUT}`]);
  assert.deepEqual(groupTexts([]), []);
});

test('De-identify and the check before saving have the same tick, and the line under a quote follows it', () => {
  const ws = { ...workspace(), numbers: new Map(units.map((u, i) => [u.personId, String(i)])) };
  const card = () => smallGroupsHtml(ws, togetherOf(ws));
  assert.match(card(), /3 of 15 students:<\/b> fewer than five have the same .*Faculty and Year<\/span>, and 1 is alone/);
  assert.match(card(), /data-small-groups[^>]* checked/);
  assert.match(card(), /INT-200[^<]*Faculty and Year left out/, 'a student who is in a small group');
  assert.match(effectHtml(togetherOf(ws), 'Year'), /3 → 0 students[\s\S]*no student is left in groups of fewer than five students/);
  ws.project.showSmallGroups(togetherOf(ws));
  assert.doesNotMatch(card(), /data-small-groups[^>]* checked/);
  assert.match(card(), /INT-200[^<]*Faculty: Law · Year: 2/);
  ws.project.replaceColumn(column('Year'));
  assert.match(card(), /Faculty: Law[\s\S]*At least five students have the same/, 'the count does not go without a word');
  const small = { names: NAMES, students: 1, of: 4, shown: false };
  assert.match(smallGroupsInFileHtml(small), /data-small-groups[^>]* checked[\s\S]*Faculty and Year<\/span> for 1 of 4 students/);
  assert.doesNotMatch(smallGroupsInFileHtml({ ...small, shown: true }), / checked/);
  assert.equal(smallGroupsInFileHtml(null), '');
});
