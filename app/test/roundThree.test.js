// Fixes from user test round 3: codes brought in for a whole student,
// identical answers in a challenge list, and what the project remembers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickAnswers, groupSameText, sameText, closeButNotCoded } from '../src/core/challenge.js';
import { Project } from '../src/core/project.js';

const unit = (...xs) => { const n = Math.hypot(...xs); return Float32Array.from(xs.map((x) => x / n)); };

test('a student coded as a whole counts by the answer closest to the hand-coded ones', () => {
  // 0 and 1 are coded by hand and point one way; student 2+3 has the code
  // on both answers, and only answer 3 points the same way.
  const vectors = [unit(1, 0), unit(0.95, 0.3), unit(0, 1), unit(0.9, 0.1)];
  assert.deepEqual(pickAnswers(vectors, [[0], [1], [2, 3]]), [0, 1, 3]);
});

test('with no hand-coded answers, each student is matched against the others', () => {
  const vectors = [unit(0, 1), unit(1, 0), unit(0.1, 1), unit(1, 0.1), unit(0.2, 1), unit(1, 0.2)];
  // Each student wrote one short answer (x) and one on the code's topic (y).
  assert.deepEqual(pickAnswers(vectors, [[0, 1], [2, 3], [4, 5]]), [0, 2, 4]);
});

test('the student\'s other answer is never offered as "close but not coded"', () => {
  const vectors = [unit(1, 0), unit(0, 1), unit(0.99, 0.05), unit(0.02, 1)];
  // Example 0, its student's other answer 1 is coded too and must be skipped.
  const found = closeButNotCoded(vectors, [0], 0.7, new Set([0, 1]));
  assert.deepEqual(found.map((f) => f.index), [2]);
});

test('answers with the same words become one decision', () => {
  assert.equal(sameText('  Bredere  forståelse. '), sameText('bredere forståelse'));
  const texts = ['Bredere forståelse', 'Tidkrevende', 'bredere forståelse.', 'Bredere forståelse'];
  const grouped = groupSameText([{ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }], texts);
  assert.deepEqual(grouped.map((g) => g.same), [[0, 2, 3], [1]]);
});

test('the project remembers codes brought in per student, once, and survives saving', () => {
  const project = new Project();
  project.noteBroughtIn(['B14', 'C14'], ['fagspråk', 'pynt']);
  project.noteBroughtIn(['B14', 'C14'], ['fagspråk', 'pynt']);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.equal(again.broughtIn.length, 1);
  const has = () => true;
  assert.deepEqual(again.broughtInGroups('Fagspråk', has), [['B14', 'C14']]);
  // Once the code has left one of the answers, the student is one answer.
  assert.deepEqual(again.broughtInGroups('fagspråk', (id) => id === 'B14'), []);
  assert.deepEqual(again.broughtInGroups('tid', has), []);
});
