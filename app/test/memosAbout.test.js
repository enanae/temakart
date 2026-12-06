import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { subjectsOf } from '../src/core/memos.js';

test('a memo can be about two codes, is found from either, and follows a renamed code', () => {
  const p = new Project();
  p.codeAnswer('a1', 'fagspråk');
  p.codeAnswer('a2', 'samarbeid');
  p.writeMemo({ kind: 'code', ref: 'fagspråk' }, 'Words first, then cooperation.', 'the code “fagspråk” and the code “samarbeid”', [{ kind: 'code', ref: 'samarbeid' }]);
  assert.equal(p.memos.about('code', 'samarbeid').length, 1);
  assert.equal(p.memos.about('code', 'Fagspråk').length, 1);
  p.renameCode('samarbeid', 'working together');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  const [memo] = again.memos.memos;
  assert.deepEqual(subjectsOf(memo).map((s) => s.ref), ['fagspråk', 'working together']);
  assert.match(again.history.entries.at(-2).text, /Wrote a memo on the code “fagspråk” and the code “samarbeid”/);
});

test('a memo from before keeps one subject', () => {
  const p = Project.fromJSON({ memos: { memos: [{ id: 'm1', at: 1, about: { kind: 'project', ref: null }, text: 'x' }], next: 2 } });
  assert.equal(subjectsOf(p.memos.memos[0]).length, 1);
  assert.equal(p.memos.memos[0].also, undefined);
});
