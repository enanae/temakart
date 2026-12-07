// Design round 30 part 3: codings applied from a suggestion stay visible.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';

test('a coding applied from a suggestion is marked until seen, counted, and survives a save', () => {
  const p = new Project();
  p.codeAnswer('a1', 'group work');
  p.codeAnswer('a2', 'group work', Date.now(), { suggested: true });
  assert.equal(p.suggested.unseen('a2', 'Group work'), true);
  assert.deepEqual(p.suggested.answersFrom('group work', p.codes.answersWith('group work')), ['a2']);
  p.suggested.see('a2');
  assert.equal(p.suggested.unseen('a2', 'group work'), false);
  assert.equal(p.suggested.has('a2', 'group work'), true, 'still counted as applied from a suggestion');
  const again = new Project(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(again.suggested.has('a2', 'group work'), true);
});

test('the mark follows a rename and goes with the coding', () => {
  const p = new Project();
  p.codeAnswer('a2', 'group work', Date.now(), { suggested: true });
  p.renameCode('group work', 'teamwork');
  assert.equal(p.suggested.has('a2', 'teamwork'), true);
  p.uncodeAnswer('a2', 'teamwork');
  assert.equal(p.suggested.has('a2', 'teamwork'), false);
});

test('merging into a code the person applied keeps it as theirs', () => {
  const p = new Project();
  p.codeAnswer('a1', 'deadline');
  p.codeAnswer('a1', 'time', Date.now(), { suggested: true });
  p.codeAnswer('a3', 'time', Date.now(), { suggested: true });
  p.mergeCodes('time', 'deadline');
  assert.equal(p.suggested.has('a1', 'deadline'), false);
  assert.equal(p.suggested.has('a3', 'deadline'), true);
});
