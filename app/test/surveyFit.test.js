// Design round 59: each kind says once what it can claim on short answers
// to fixed questions, at method choice and in the methods draft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { METHODS } from '../src/core/methods.js';
import { isShortSurvey, surveyClaim, buildsAcrossQuestions, questionsOf, questionsLine } from '../src/core/surveyFit.js';
import { readFileSync } from 'node:fs';
import { methodDraft } from '../src/core/methodDraft.js';
import { Project } from '../src/core/project.js';
import { sourceOf } from './sourceText.js';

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

test('round 59 part 2: a theme says which questions it draws on', () => {
  const project = new Project();
  project.codeAnswer('a1', 'teamwork');
  project.codeAnswer('a3', 'teamwork');
  const theme = project.categories.create('Working together');
  project.categories.putIn(theme, 'teamwork');
  const questionOf = { a1: '1', a2: '2', a3: '3' };
  const used = questionsOf(project, theme, (id) => questionOf[id]);
  assert.deepEqual([...used], ['1', '3']);
  assert.equal(questionsLine(used, ['1', '2', '3'], (q) => `Q${q}`), '2 of 3 questions: Q1, Q3');
  assert.equal(questionsLine(new Set(['1', '2']), ['1', '2']), 'all 2 questions');
  assert.equal(questionsLine(used, ['1']), '', 'one question: nothing to say');
});

test('round 59 part 2: kinds that build across questions say so beside reading one; survey files code whole answers', () => {
  assert.equal(buildsAcrossQuestions({ id: 'ta', kind: 'reflexive' }), true);
  assert.equal(buildsAcrossQuestions({ id: 'fw', kind: 'gale' }), true);
  assert.equal(buildsAcrossQuestions({ id: 'phen', kind: 'marton' }), false, 'an outcome space is per phenomenon');
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /const choosing = parts && choosesSentences\(ws\)/, 'sentence choosing goes by choosesSentences');
  const units = sourceOf('ui/coding/meaningUnitsView.js');
  assert.match(units, /choosesSentences = \(ws\) => condenses\(ws\) \|\| !ws\.isSurveyFile\(\)/, 'no sentence choosing on short survey answers, except where meaning units are condensed (week 5)');
  assert.match(src, /are built across all \$\{n\} questions/);
  for (const f of ['reviewTab.js', 'categoriesTab.js']) assert.match(readFileSync(new URL(`../src/ui/coding/${f}`, import.meta.url), 'utf8'), /categoryQuestions/, f);
});

test('round 59 part 3: theme and category counts say their base (k of n students)', () => {
  const read = (f) => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
  for (const f of ['coding/reviewTab.js', 'coding/categoriesTab.js']) assert.match(read(f), /ws\.ofStudents\(/, f);
  assert.match(read('reportStep.js'), /of \$\{plural\(answersOf\(ws\)\.students, 'student'\)\}/);
  assert.match(read('coding/compareTab.js'), /`\$\{count\} of \$\{read\}`/, 'Compare groups already counts out of the students read');
});

test('round 59 part 5: a variable applies to chosen questions; tables, cross-tabs and agreement keep to them', async () => {
  const { appliesTo, crossTab, measures } = await import('../src/core/variables.js');
  const { variableAgreementOf } = await import('../src/core/coders.js');
  const project = new Project({ method: { id: 'quant', kind: 'krippendorff' } });
  project.codeAnswer('a1', 'yes');
  const variable = project.categories.create('Mentions teamwork');
  project.categories.putIn(variable, 'yes');
  project.setVariableQuestions(variable, ['1'], ['1', '2']);
  assert.deepEqual(variable.questions, ['1']);
  assert.equal(appliesTo(variable, '1'), true);
  assert.equal(appliesTo(variable, '2'), false);
  const m = measures(project).find((x) => x.id === variable.id);
  const answers = [{ id: 'a1', personId: 'p1', question: '1' }, { id: 'a2', personId: 'p1', question: '2' }];
  const table = crossTab(project, m, { answers, groups: [{ students: ['p1'], values: ['All'] }], isRead: () => true });
  assert.equal(table.totals.reduce((s, n) => s + n, 0), 1, 'the answer to question 2 is not counted');
  project.setVariableQuestions(variable, ['1', '2'], ['1', '2']);
  assert.equal(variable.questions, undefined, 'every question chosen means no limit');
  assert.equal(typeof variableAgreementOf, 'function');
});

test('round 59 part 5: Åkerlind accounts can be the answers to chosen questions, and that is saved', () => {
  const project = new Project();
  project.setAccountQuestions(['2', '3'], ['1', '2', '3']);
  assert.deepEqual(new Project(JSON.parse(JSON.stringify(project.toJSON()))).accountQuestions, ['2', '3']);
  project.setAccountQuestions(['1', '2', '3'], ['1', '2', '3']);
  assert.equal(project.accountQuestions, null);
});
