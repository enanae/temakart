// Plan 5, week 1: the route check's rule for "one number for one thing".
import test from 'node:test';
import assert from 'node:assert/strict';
import { claimsIn, disagreements, stepDisagreements } from '../scripts/lib/countClaims.mjs';

const values = (text, names) => Object.fromEntries(claimsIn(text, names).map((c) => [c.thing, c.value]));

test('a thing is found in each of the app’s own wordings', () => {
  assert.deepEqual(values('from 649 of 1,195 answers coded'), { 'answers coded': '649 of 1195' });
  assert.deepEqual(values('896 of 1,195 answers opened for coding, 649 coded'), { 'answers opened for coding': '896 of 1195', 'answers coded': '649' });
  assert.deepEqual(values('condensed 524 meaning units of 896 into'), { 'meaning units condensed': '524 of 896' });
  assert.deepEqual(values('Students with the theme, out of the 150 students with an answer opened for coding'), { 'students opened for coding': '150' });
});

test('a method that codes twice says each coding step’s own count, which is not the project’s', () => {
  assert.deepEqual(values('298 of 597 answers on this step opened for coding, 219 coded'), {});
  assert.deepEqual(values('298 of 597 answers opened for coding in step 5'), {});
  assert.deepEqual(values('25 of 546 answers coded in step 6'), {});
});

test('a limit is not a count of the project', () => {
  assert.deepEqual(values('2 of 5 groups have under 5 coded answers: too few to trust'), {});
  assert.deepEqual(values('105 coded answers'), { 'answers coded': '105' });
});

test('students of a theme are read from cards, headings and one-column tables, not from groups', () => {
  const names = ['Sharing the work', 'Real problems'];
  assert.deepEqual(values('Sharing the work\n3 codes · 47 of 150 students', names), { 'students with “Sharing the work”': '47 of 150' });
  assert.deepEqual(values('Real problems\t22 of 150\nSharing the work\t47 of 150', names), { 'students with “Real problems”': '22 of 150', 'students with “Sharing the work”': '47 of 150' });
  assert.deepEqual(values('Real problems\t2 of 9\t0 of 4', names), {});
  assert.deepEqual(values('Real problems\nStudent counts 150 of 200 students with at least one answer opened for coding', names), { 'students opened for coding': '150 of 200' });
  assert.deepEqual(values('Real problems\n18 words to check · 151 of 200 students read', names), { 'words to check': '18', 'answers read in Familiarisation': '151 of 200' });
});

test('a group’s own total is not the project’s, also where a browser gives it on one line', async () => {
  const { groupReadHtml } = await import('../src/ui/groupStrip.js');
  const oneLine = groupReadHtml(21, 28).replace(/<[^>]+>/g, '');
  assert.match(oneLine, /^21 of 28 students in this group with an answer opened for coding/);
  assert.deepEqual(values(oneLine), {});
});

const screen = (name, text) => ({ screen: name, claims: claimsIn(text, ['Sharing the work']) });

test('two totals for one theme are a disagreement; a part of the same pair is not', () => {
  const [found, ...more] = disagreements([screen('Categories', 'Sharing the work\n67 of 200 students'), screen('Report', 'Sharing the work\n67 of 150 students')]);
  assert.match(found, /67 of 200 \(Categories\) but 67 of 150 \(Report\)/);
  assert.deepEqual(more, []);
  assert.deepEqual(disagreements([screen('Categories', '150 of 200 students with at least one answer opened for coding'), screen('Report', 'out of the 150 students with an answer opened for coding')]), []);
});

test('the list of steps, the Overview and the report name the same steps', () => {
  const list = ['De-identify', 'Trial coding'];
  assert.deepEqual(stepDisagreements({ list, overview: ['Trial coding'], report: '17 words to check · not started: Trial coding' }), []);
  assert.deepEqual(stepDisagreements({ list, overview: ['Trial coding'], report: '3 codes without a definition · not started: 1 of 9 steps' }), []);
  assert.equal(stepDisagreements({ list, overview: [], report: '17 words to check · not started: Trial coding' }).length, 1);
  assert.equal(stepDisagreements({ list, overview: ['Trial coding'], report: 'Not started: Second coder' }).length, 1);
});
