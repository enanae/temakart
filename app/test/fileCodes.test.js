import { test } from 'node:test';
import assert from 'node:assert/strict';
import { codesOffer, sortFileCodes } from '../src/core/fileCodes.js';
import { Project } from '../src/core/project.js';

const file = [
  { studentId: 'HF-1-01', answerIds: ['B14', 'C14'], codes: ['nytt blikk', 'tid'] },
  { studentId: 'HF-1-02', answerIds: ['B15', 'C15'], codes: ['samarbeid'] },
];

test('the first visit offers every code in the file', () => {
  const offer = codesOffer(file, new Project());
  assert.equal(offer.kind, 'first');
  assert.deepEqual(offer.list.map((e) => e.codes), [['nytt blikk', 'tid'], ['samarbeid']]);
});

test('codes brought in once are not offered again', () => {
  const project = new Project();
  for (const { answerIds, codes } of file) project.noteBroughtIn(answerIds, codes);
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  assert.deepEqual(codesOffer(file, saved), { kind: 'done', list: [], already: 3 });
});

test('codes left out once are only offered quietly after that', () => {
  const project = new Project();
  for (const { answerIds, codes } of file) project.noteLeftOut(answerIds, codes);
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(project.toJSON())));
  const offer = codesOffer(file, saved);
  assert.equal(offer.kind, 'leftOut');
  assert.equal(offer.list.length, 2);
});

test('when the file gets new codes, only those are offered', () => {
  const project = new Project();
  for (const { answerIds, codes } of file) project.noteBroughtIn(answerIds, codes);
  const changed = [
    { ...file[0], codes: ['Nytt blikk', 'tid', 'stress'] }, // same name in another case is not new
    file[1],
    { studentId: 'SV-1-01', answerIds: ['E14'], codes: ['samarbeid'] },
  ];
  const offer = codesOffer(changed, project);
  assert.equal(offer.kind, 'new');
  assert.deepEqual(offer.list.map((e) => [e.studentId, e.codes]), [['HF-1-01', ['stress']], ['SV-1-01', ['samarbeid']]]);
  assert.equal(sortFileCodes(changed, project).already, 3);
});

test('a file without codes offers nothing', () => {
  assert.deepEqual(codesOffer([], new Project()), { kind: null, list: [], already: 0 });
});
