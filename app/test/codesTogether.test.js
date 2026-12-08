// Design round 44: which codes occur together.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { strongestPairs, cooccurrenceRows } from '../src/core/cooccurrence.js';
import { Project } from '../src/core/project.js';
import { countSheets } from '../src/core/reportTables.js';

test('strongest pairs: most answers in both first, pairs that never meet left out', () => {
  const things = [
    { key: 'a', answers: new Set(['1', '2', '3', '4']) },
    { key: 'b', answers: new Set(['1', '2', '3']) },
    { key: 'c', answers: new Set(['4', '5']) },
    { key: 'd', answers: new Set(['9']) },
  ];
  const pairs = strongestPairs(things);
  assert.deepEqual(pairs.map((p) => `${p.a}${p.b}:${p.both}`), ['ab:3', 'ac:1']);
  assert.equal(pairs[0].jaccard, 0.75);
});

test('the counts spreadsheet has a code-by-code sheet', () => {
  assert.deepEqual(cooccurrenceRows(['x', 'y'], (c) => (c === 'x' ? ['1', '2'] : ['2'])), [['Code', 'x', 'y'], ['x', 2, 1], ['y', 1, 1]]);
  const project = new Project({ codes: { A1: ['time', 'role'], A2: ['time'] } });
  const answers = [{ id: 'A1', personId: 'p1', background: {} }, { id: 'A2', personId: 'p2', background: {} }];
  const { sheets } = countSheets(project, { answers, numbers: new Map([['p1', '1'], ['p2', '2']]), groupNames: [] });
  const sheet = sheets.find((s) => s.name === 'Codes together');
  assert.deepEqual(sheet.rows, [['Code', 'time', 'role'], ['time', 2, 1], ['role', 1, 1]]);
});
