// Design round 59: each kind says once what it can claim on short answers
// to fixed questions, at method choice and in the methods draft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { METHODS } from '../src/core/methods.js';
import { isShortSurvey, surveyClaim } from '../src/core/surveyFit.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { Project } from '../src/core/project.js';

const SURVEY = { medianWords: 25, questions: [{}, {}, {}, {}, {}, {}] };
const INTERVIEWS = { medianWords: 900, questions: [{}] };

test('every kind of every method says what it can claim on short survey answers', () => {
  for (const m of METHODS) for (const k of m.kinds) assert.ok(surveyClaim({ id: m.id, kind: k.id }), `${m.id}/${k.id}`);
});

test('only short answers to several questions count as a survey', () => {
  assert.equal(isShortSurvey(SURVEY), true);
  assert.equal(isShortSurvey(INTERVIEWS), false);
  assert.equal(isShortSurvey(null), false);
});

test('the methods draft says what grounded theory can claim on survey data, and nothing on interviews', () => {
  const project = new Project({ method: { id: 'gt', kind: 'constructivist' } });
  const facts = (shape) => ({ answers: 1200, students: 200, groupNames: [], toolOn: () => false, version: 'test', shape });
  const survey = methodDraft(project, facts(SURVEY)).map((s) => s.text).join(' ');
  assert.match(survey, /median 25 words\) to 6 fixed questions, so the result is categories built with grounded theory procedures, not a full grounded theory/);
  const interviews = methodDraft(project, facts(INTERVIEWS)).map((s) => s.text).join(' ');
  assert.doesNotMatch(interviews, /fixed question/);
});
