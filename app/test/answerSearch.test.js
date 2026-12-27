// Design round of 27 Dec 2026: a search with the person's own sentence, and
// the person's own themes and codes, one set at a time, on the map.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isFewWords, searchAnswers, searchSize } from '../src/core/answerSearch.js';
import { runSearch, setChoices, shownSet } from '../src/map/mapSets.js';
import { Project } from '../src/core/project.js';

const unit = (degrees) => Float32Array.of(Math.cos(degrees * Math.PI / 180), Math.sin(degrees * Math.PI / 180));

function workspace({ count = 40, inSample = () => true, setAside = [] } = {}) {
  const project = new Project();
  const answers = Array.from({ length: count }, (_, i) => ({ id: `a${i}`, personId: i, text: `answer ${i}` }));
  const indexById = new Map(answers.map((a, i) => [a.id, i]));
  return {
    project, answers, mapSet: null,
    vectors: answers.map((_, i) => unit(i)),
    indexesWith: (code) => project.codes.answersWith(code).map((id) => indexById.get(id)),
    nonAnswerIndexes: () => new Set(setAside),
    inSample,
    readOne: async () => unit(0),
    say() {}, save() {},
  };
}

test('a search lists 20 answers, or a tenth of a small file', () => {
  assert.equal(searchSize(1195), 20);
  assert.equal(searchSize(45), 5);
  assert.equal(searchSize(0), 0);
});

test('the most similar answers come first, and only those that may be found', () => {
  const vectors = Array.from({ length: 30 }, (_, i) => unit(i));
  assert.deepEqual(searchAnswers(vectors, unit(0)), [0, 1, 2]);
  assert.deepEqual(searchAnswers(vectors, unit(0), (i) => i % 2 === 1), [1, 3]);
});

test('one or two words are few, a sentence is not', () => {
  assert.ok(isFewWords(' group  work '));
  assert.ok(!isFewWords('the groups lacked a common language'));
});

test('a search stays in the first sample, leaves non-answers out and is in the audit trail', async () => {
  const ws = workspace({ inSample: (person) => person < 30, setAside: [0] });
  const states = [];
  await runSearch(ws, 'no common language', () => states.push(ws.mapSet.state));
  assert.deepEqual(states, ['reading', 'ready']);
  assert.deepEqual(shownSet(ws).indexes, [1, 2, 3]);
  assert.match(ws.project.history.entries.at(-1).text, /Searched the answers for “no common language”: the 3 most similar were listed/);
});

test('a search that fails says so, and one that is replaced does not draw', async () => {
  const ws = workspace();
  ws.readOne = async () => { throw new Error('no model'); };
  await runSearch(ws, 'x', () => {});
  assert.equal(shownSet(ws).state, 'failed');
  assert.equal(shownSet(ws).error, 'no model');

  let drawn = 0;
  const running = runSearch(ws, 'y', () => { drawn += 1; });
  ws.mapSet = null;
  await running;
  assert.equal(drawn, 1);
});

test('a theme shows the answers of all its codes, or of one of them', () => {
  const ws = workspace();
  const { project } = ws;
  project.codeAnswer('a3', 'language');
  project.codeAnswer('a1', 'time');
  project.codeAnswer('a3', 'time');
  project.codeAnswer('a9', 'alone');
  const theme = project.categories.create('Working together');
  for (const code of ['language', 'time']) project.categories.move(code, theme.id);
  assert.deepEqual(setChoices(ws).themes.map(({ category, count }) => [category.name, count]), [['Working together', 2]]);
  assert.deepEqual(setChoices(ws).loose, [{ name: 'alone', count: 1 }]);
  ws.mapSet = { kind: 'category', id: theme.id };
  assert.deepEqual(shownSet(ws).indexes, [1, 3]);
  ws.mapSet = { kind: 'category', id: theme.id, code: 'language' };
  assert.deepEqual(shownSet(ws).indexes, [3]);
  ws.mapSet = { kind: 'code', name: 'alone' };
  assert.deepEqual(shownSet(ws).indexes, [9]);
});

test('a set whose theme or code is gone is no set', () => {
  const ws = workspace();
  ws.mapSet = { kind: 'category', id: 'gone' };
  assert.equal(shownSet(ws), null);
  ws.mapSet = { kind: 'code', name: 'gone' };
  assert.equal(shownSet(ws), null);
});
