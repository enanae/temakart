// Plan 8, part 2: what a test of agreement covered, said in the step, the
// report and the methods section draft, for two coders and for one alone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { bringInPartner, draftedFor, scoresLine, setSample, testedWhen, variableAgreementOf } from '../src/core/coders.js';
import { codebookFileSheets, readCodebook } from '../src/core/codebookFile.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { METHODS } from '../src/core/methods.js';
import { codingScreen } from './lib/screen.js';

const IDS = Array.from({ length: 100 }, (_, i) => `R${i + 2}`);
const FACTS = { answers: IDS.length, students: IDS.length, groupNames: [], toolOn: () => false };
const projectOf = (id, kind) => Project.fromJSON({ method: { id, kind, called: 'themes' } });
const draftOf = (project) => methodDraft(project, FACTS).map((s) => (typeof s === 'string' ? s : s.text)).join(' ');

// A test of `sample` answers where one code is applied alike and one is not.
function tested(id, kind, { before = [], partner = { coder: 'Kari' } } = {}) {
  const project = projectOf(id, kind);
  setSample(project, IDS, 20);
  const { ids } = project.coders.sample;
  for (const answer of new Set([...before, ...ids])) { project.codeAnswer(answer, ids.indexOf(answer) % 2 ? 'time' : 'money'); project.readAnswers.add(answer); }
  project.codeAnswer(ids[0], 'trust');
  const theirs = Object.fromEntries(ids.map((answer, k) => [answer, [k % 2 ? 'time' : 'money', ...(k === 1 ? ['trust'] : [])]]));
  bringInPartner(project, { ...partner, coding: theirs, book: null }, 'kari.xlsx', Date.now(), null, { self: Boolean(partner.self) });
  return project;
}

test('the reliability sample leaves out the answers the codebook was drafted on', async () => {
  const answers = Array.from({ length: 80 }, (_, i) => ({ text: `answer number ${i}` }));
  const { ws, project, screen } = await codingScreen({ method: { id: 'ta', kind: 'reliability' }, step: 'intercoder', answers, setUp: () => {} });
  const first = ws.order.slice(0, 15).map((i) => ws.answers[i].id); // as the coding step serves them
  for (const id of first) { project.codeAnswer(id, 'x'); project.readAnswers.add(id); }
  ws.render();
  assert.match(screen.textContent, /answers of 65 not used for the codebook/);
  ws.setSampleSize(20);
  assert.ok(!project.coders.sample.ids.some((id) => first.includes(id)));
  const drawn = [...project.coders.sample.ids];
  for (const id of drawn) project.readAnswers.add(id);
  ws.setSampleSize(30);
  assert.ok(drawn.every((id) => project.coders.sample.ids.includes(id)), 'a larger sample keeps the answers it had');
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(saved.coders.sample, project.coders.sample);
  const { about } = readCodebook(readSheets(writeSheets(codebookFileSheets(project, { fingerprint: 'f', answers: [] }))));
  assert.deepEqual([...about.sampleEarlier].sort(), [...first].sort(), 'the partner’s app leaves out the same answers');
});

test('with too few other answers the sample holds them, and says so', () => {
  const project = projectOf('ta', 'reliability');
  for (const id of IDS.slice(0, 95)) project.codeAnswer(id, 'x');
  const drafted = draftedFor(project, ['preliminaryCoding', 'codeCards', 'intercoder'], IDS);
  assert.equal(drafted.leftOut, false);
  setSample(project, IDS, 50, { drafted });
  bringInPartner(project, { coder: 'Kari', coding: Object.fromEntries(project.coders.sample.ids.map((id) => [id, ['x']])), book: null }, 'k.xlsx');
  assert.match(draftOf(project), /of the sample’s answers were among those the codebook was drafted on, which can make agreement look better than it is/);
});

test('a method that codes first and tests after leaves nothing out', () => {
  const project = projectOf('dca', 'mayringDeductive');
  for (const id of IDS) project.codeAnswer(id, 'x');
  assert.deepEqual(draftedFor(project, ['codeCards', 'readCode', 'intercoder'], IDS), { ids: [], leftOut: false });
});

test('the codes with low agreement are named beside the figure for all codes', () => {
  assert.match(scoresLine(tested('ta', 'reliability')), /all codes: \d+ % agreement.*; alpha per code from -?0\.\d\d to 1\.00; 1 of 3 under 0\.667: “trust” -0\.\d\d \(on 2 answers\)$/);
});

test('the draft says when agreement was tested, in every method that reports it', () => {
  for (const [id, kind] of [['ta', 'reliability'], ['dca', 'mayringDeductive'], ['qca', 'mayringInductive'], ['hyb', 'fereday'], ['dca', 'hsiehShannon']]) {
    for (const partner of [{ coder: 'Kari' }, { coder: 'Your first coding', self: true }]) {
      const early = tested(id, kind, { partner });
      for (const answer of IDS) early.readAnswers.add(answer);
      assert.match(draftOf(early), /when 20 of the 100 answers had been opened for coding\. Agreement was not tested on the 80 opened since\./, `${id}/${kind}`);
      assert.match(draftOf(tested(id, kind, { partner, before: IDS })), /compared after the main coding, with 100 of the 100 answers opened for coding/, `${id}/${kind}`);
      if (partner.self) assert.doesNotMatch(draftOf(early), /Two coders|second coder/, `${id}/${kind}`);
    }
  }
  assert.match(draftOf(tested('hyb', 'fereday')), /compared two codings without a score/);
  assert.equal(testedWhen(projectOf('ta', 'reliability'), 100), '');
});

test('a code outside the variables has its own agreement in quantitative content analysis', () => {
  const project = tested('quant', 'krippendorff');
  assert.deepEqual(variableAgreementOf(project), [], 'none without a variable');
  const topic = project.categories.create('Topic');
  for (const code of ['time', 'money']) project.categories.move(code, topic.id);
  const rows = variableAgreementOf(project);
  assert.deepEqual(rows.map(({ name, yesNo }) => [name, yesNo]), [['Topic', false], ['trust', true]]);
  assert.match(scoresLine(project), /Topic: .*; 1 code outside the variables, present or absent, alpha: “trust” -0\.\d\d$/);
});

test('no step name claims a second coder', () => {
  for (const { id, kinds } of METHODS) for (const kind of kinds) for (const [label] of kind.steps ?? []) assert.doesNotMatch(label, /second coder|two coders|intercoder/i, `${id}/${kind.id}`);
});

test('the report’s agreement is worded for one person as for two', async () => {
  const { extrasHtml } = await import('../src/ui/reportProducts.js');
  const html = (partner) => extrasHtml({ project: tested('ta', 'reliability', { partner }), answers: IDS }, ['agreement'], { answersById: new Map() });
  const alone = html({ coder: 'Your first coding', self: true });
  assert.match(alone, />Reliability<.*20 answers you coded twice.*only the first time once.*“trust” -0\.\d\d.*20 of the 100 answers/s);
  assert.doesNotMatch(alone, /partner|both coders/);
  assert.match(html({ coder: 'Kari' }), />Agreement between coders<.*by your partner alone once/s);
});

test('a code made after the test calls for a new one only where the method reports agreement', async () => {
  const answers = Array.from({ length: 12 }, (_, i) => ({ text: `answer ${i}` }));
  for (const [id, kind, asks] of [['ta', 'reliability', true], ['hyb', 'fereday', false]]) {
    const setUp = (project) => {
      bringInPartner(project, { coder: 'Kari', coding: { a1: ['time'] }, book: null }, 'k.xlsx');
      project.codeAnswer('a2', 'from the data');
    };
    const { $ } = await codingScreen({ method: { id, kind }, step: 'readCode', answers, setUp });
    assert.equal(Boolean($('#toTest')), asks, `${id}/${kind}`);
  }
});
