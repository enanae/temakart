// Design round 60 (working with others; 12 method experts, walk B 27 of 30):
// a second coder in every kind, scores by the kind's rule, a difference can
// stand after discussion, a split can be put together, and the methods
// draft says how the differences were settled.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { agreementRule, AGREEMENT } from '../src/core/kindRules.js';
import { settle, CHOICES, addTheirs, onlyTheirs, teamWork, codingFileSheets } from '../src/core/coders.js';
import { methodDraft } from '../src/core/methodDraft.js';

const withPartner = (method) => {
  const project = new Project({ method });
  project.codeAnswer('a1', 'teamwork');
  project.coders.partner = { name: 'Hilde', fileName: 'coding-Hilde.xlsx', at: 1, coding: { a1: ['cooperation'], a2: ['time'], a3: [] }, cards: { time: { definition: 'About time', rule: '' } }, mine: { a1: ['teamwork'] } };
  return project;
};

test('agreement scores follow the kind: on, one press away, or left out with the reason', () => {
  assert.equal(agreementRule({ id: 'ta', kind: 'reliability' }).use, AGREEMENT.ON);
  assert.equal(agreementRule({ id: 'fw', kind: 'gale' }).use, AGREEMENT.OFFERED);
  for (const [id, kind] of [['ta', 'reflexive'], ['phen', 'marton'], ['phen', 'akerlind'], ['abd', 'timmermans'], ['gt', 'constructivist']]) {
    const rule = agreementRule({ id, kind });
    assert.equal(rule.use, AGREEMENT.OFF, `${id}/${kind}`);
    assert.match(rule.why, /\(\d{4}\)/, 'the reason cites its source');
  }
});

test('a difference can stand after discussion: codes stay, the record says so', () => {
  const project = withPartner({ id: 'ta', kind: 'reflexive' });
  settle(project, { id: 'a1', shared: [], onlyMine: ['teamwork'], onlyTheirs: ['cooperation'] }, { choice: CHOICES.STANDS, reason: 'we read it differently', who: 'student 1' });
  assert.deepEqual(project.codes.codesOf('a1'), ['teamwork']);
  assert.equal(project.coders.decisions.a1.choice, 'stands');
  assert.match(project.history.newestFirst()[0].text, /disagreement stands/);
});

test('a split is put together: the partner’s codes on answers only they coded, recorded as theirs', () => {
  const project = withPartner({ id: 'ta', kind: 'codebook' });
  assert.deepEqual(onlyTheirs(project), ['a2'], 'an answer they read and left uncoded adds nothing');
  assert.equal(addTheirs(project), 1);
  assert.deepEqual(project.codes.codesOf('a2'), ['time']);
  assert.equal(project.codeCards.of('time').definition, 'About time');
  assert.deepEqual(teamWork(project).by, ['Hilde']);
  assert.ok(new Project(JSON.parse(JSON.stringify(project.toJSON()))).coders.added.length, 'kept in the saved project');
});

test('the methods draft says how differences were settled, and leaves scores out where the method does', () => {
  const project = withPartner({ id: 'ta', kind: 'reflexive', called: 'themes', label: 'Thematic analysis' });
  settle(project, { id: 'a1', shared: [], onlyMine: ['teamwork'], onlyTheirs: ['cooperation'] }, { choice: CHOICES.STANDS, who: 'student 1' });
  const text = methodDraft(project, { answers: 3, students: 3, modelId: null, groupNames: [], toolOn: () => false, version: 'x' }).map((s) => s.text).join(' ');
  assert.match(text, /No agreement score was computed: Braun and Clarke/);
  assert.match(text, /in 1 the disagreement stands/);
  assert.doesNotMatch(text, /kappa|alpha/i);
});

test('while there is a reliability sample the coding file can hold the sample only (F8)', () => {
  const project = withPartner({ id: 'ta', kind: 'reliability' });
  project.codeAnswer('a2', 'time');
  const fingerprints = { byAnswer: { a1: 'f1', a2: 'f2' }, file: 'x' };
  const ids = (only) => new Set(codingFileSheets(project, { fingerprints, only })[0].rows.slice(1).map(([id]) => id));
  assert.deepEqual([...ids(null)].sort(), ['a1', 'a2']);
  assert.deepEqual([...ids(new Set(['a1']))], ['a1']);
});

test('H2: Fereday’s stage 2 is a step of its own, testing the codes on a few answers; old projects keep their place', async () => {
  const { routeOf } = await import('../src/core/route.js');
  const { moveSavedStep } = await import('../src/core/stepMigration.js');
  const project = new Project();
  project.chooseMethod({ id: 'hyb', kind: 'fereday', called: 'themes', help: 'while', label: 'x' });
  const route = routeOf(project);
  const at = route.findIndex((s) => s.tool === 'intercoder');
  assert.equal(route[at].label, 'Test the reliability of the codes');
  assert.equal(route[at - 1].tool, 'codeCards');
  const coding = route.findIndex((s) => s.tool === 'readCode');
  project.step = coding - 1; // where the coding step was before version 17
  moveSavedStep(project, Date.now(), 16);
  assert.equal(route[project.step].tool, 'readCode');
});
