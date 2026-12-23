// Plan 7, part 1: agreement tested again on the final coding, with a record
// of its own beside the pilot test's (core/finalTest.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { mixedOrder } from '../src/core/answers.js';
import { agreementOf, setSample, recodeSample, compareWithFirstCoding, scoresLine, variableAgreementOf } from '../src/core/coders.js';
import { atFinalTest, drawFinalSample, finalPool, finalSampleSize, receiveFinalSample, testFinalAgain } from '../src/core/finalTest.js';
import { unmetOnLeaving, unmetOnStep, unmetInReport } from '../src/core/methodChecks.js';
import { codebookFileSheets, aboutOf } from '../src/core/codebookFile.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { rareWords, rareVariables } from '../src/core/reliabilityDraft.js';

const IDS = Array.from({ length: 600 }, (_, i) => `R${i + 2}`);
const ANSWERS = IDS.map((id) => ({ id }));

function coded(ids = IDS) {
  const project = Project.fromJSON({ method: { id: 'quant', kind: 'krippendorff', called: 'codes' } });
  ids.forEach((id, i) => { project.codeAnswer(id, i % 2 ? 'Too much' : 'Fine'); project.readAnswers.add(id); });
  const workload = project.categories.create('Workload');
  for (const code of ['Fine', 'Too much']) project.categories.move(code, workload.id);
  return project;
}

// The sample coded a second time, with every tenth answer coded otherwise.
function codeAgain(project, options) {
  recodeSample(project);
  project.coders.sample.ids.forEach((id, i) => {
    const { whole: [first] } = project.coders.recode.answers[id];
    project.codeAnswer(id, i % 10 ? first : first === 'Fine' ? 'Too much' : 'Fine');
    project.readAnswers.add(id);
  });
  return compareWithFirstCoding(project, null, Date.now(), options);
}

function withPilot() {
  const project = coded();
  setSample(project, IDS, 50);
  codeAgain(project);
  return project;
}

test('the final sample leaves out the pilot test’s answers and those not coded', () => {
  const project = withPilot();
  project.uncodeAnswer('R2', 'Fine');
  const pool = finalPool(project, IDS, new Set(['R3']));
  assert.ok(!pool.includes('R3') && !project.coders.sample.ids.some((id) => pool.includes(id)));
  const { ids, of } = drawFinalSample(project, pool, 60);
  assert.equal(ids.length, 60);
  assert.equal(of, pool.length);
  assert.ok(ids.every((id) => pool.includes(id)));
});

test('it holds late codings as well as early ones, and the same seed draws it again', () => {
  const project = coded();
  const { ids } = drawFinalSample(project, IDS, 100, 7);
  const codedAs = new Map(mixedOrder(IDS).map((at, place) => [IDS[at], place]));
  const late = ids.filter((id) => codedAs.get(id) >= 300).length;
  assert.ok(late > 30 && late < 70, `${late} of 100 from the second half of the coding`);
  assert.deepEqual(drawFinalSample(project, IDS, 100, 7).ids, ids);
});

test('its size: 50 answers or a tenth of all, never more than there are', () => {
  assert.ok(finalSampleSize(1000, 1195) >= 120);
  assert.equal(finalSampleSize(30, 1195), 30);
});

test('both tests are kept, also after saving, and the results are counted from the first coding', () => {
  const project = withPilot();
  const pilot = scoresLine(project);
  drawFinalSample(project, finalPool(project, IDS), 60);
  const before = JSON.stringify(project.codes.toJSON());
  codeAgain(atFinalTest(project), { keepFirst: true });
  const same = (json) => Object.entries(JSON.parse(json)).sort(([a], [b]) => a.localeCompare(b));
  assert.deepEqual(same(JSON.stringify(project.codes.toJSON())), same(before));
  const kept = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.equal(scoresLine(kept), pilot);
  assert.match(scoresLine(atFinalTest(kept)), /on 60 answers/);
  assert.equal(variableAgreementOf(atFinalTest(kept)).length, 1);
});

test('a new final test draws other answers and keeps the results so far', () => {
  const project = coded();
  drawFinalSample(project, finalPool(project, IDS), 60);
  const first = project.finalCoders.sample.ids;
  assert.equal(testFinalAgain(project), false, 'nothing to keep before a comparison');
  codeAgain(atFinalTest(project), { keepFirst: true });
  assert.ok(testFinalAgain(project));
  const { ids } = drawFinalSample(project, finalPool(project, IDS), 60);
  assert.ok(!ids.some((id) => first.includes(id)));
  assert.match(Project.fromJSON(JSON.parse(JSON.stringify(project))).finalCoders.earlier[0].scores, /Intracoder agreement on 60 answers/);
});

test('the sample travels in the codebook file, by answer ids', () => {
  const project = coded();
  drawFinalSample(project, IDS, 60);
  const about = codebookFileSheets(project, { fingerprint: 'f', answers: [] }).find(({ rows }) => rows[0][0] === 'About');
  const sheet = { name: about.name, grid: about.rows };
  const partner = coded([]);
  receiveFinalSample(partner, aboutOf([sheet]).finalSample);
  assert.deepEqual(partner.finalCoders.sample.ids, project.finalCoders.sample.ids);
  assert.equal(partner.finalCoders.sample.received, true);
});

test('leaving without the test is told once, in the words of its state; other methods hear nothing', () => {
  const project = coded();
  assert.match(unmetOnLeaving(project, 'finalReliability').words, /not tested yet/);
  assert.equal(unmetOnStep(project, 'finalReliability'), '');
  drawFinalSample(project, IDS, 60);
  assert.match(unmetOnLeaving(project, 'finalReliability').words, /not compared yet/);
  assert.equal(unmetOnStep(project, 'finalReliability'), 'Not compared yet');
  assert.ok(unmetInReport(project, ANSWERS).some((fact) => /final reliability test not compared yet/.test(fact)));
  assert.equal(unmetOnLeaving(Project.fromJSON({ method: { id: 'ta', kind: 'reliability' } }), 'finalReliability'), null);
});

const draftOf = (project) => methodDraft(project, { answers: 600, students: 200, modelId: null, groupNames: [], toolOn: () => true, version: '1' }).map(({ text }) => text).join(' ');

test('the draft reports both tests; a bracket is left only where the final test was not made', () => {
  const project = withPilot();
  assert.match(draftOf(project), /\[Agreement was not tested on the final coding/);
  drawFinalSample(project, finalPool(project, IDS), 60);
  assert.match(draftOf(project), /\[The sample for the final test is drawn/);
  codeAgain(atFinalTest(project), { keepFirst: true });
  const draft = draftOf(project);
  assert.match(draft, /The pilot test: Intracoder agreement on 50 answers/);
  assert.match(draft, /The final test: Intracoder agreement on 60 answers/);
  assert.match(draft, /not that another coder would agree/);
  assert.doesNotMatch(draft, /\[[^\]]*final (test|coding)/);
});

test('a value whose only answers are being recoded stays in the codebook, and is not a new code', () => {
  const project = coded();
  const only = IDS[599];
  project.codeAnswer(only, 'Rare');
  project.categories.move('Rare', project.categories.categories[0].id);
  const listed = project.changes.made.length;
  setSample(project, [only, ...IDS.slice(0, 49)], 50);
  recodeSample(project);
  assert.equal(project.findCode('rare'), 'Rare');
  project.codeAnswer(only, 'Rare');
  project.readAnswers.add(only);
  compareWithFirstCoding(project, null, Date.now(), { keepFirst: true });
  assert.deepEqual([...project.codes.wholeCodesOf(only)], ['Rare']);
  assert.equal(project.changes.made.length, listed, 'nothing is listed to look at again');
});

test('an answer read again and left without a value is a judgement, and counts against agreement', () => {
  const project = coded();
  setSample(project, IDS, 50);
  recodeSample(project);
  const [empty, ...rest] = project.coders.sample.ids;
  const first = project.coders.recode.answers;
  rest.forEach((id) => { project.codeAnswer(id, first[id].whole[0]); project.readAnswers.add(id); });
  project.readAnswers.add(empty);
  compareWithFirstCoding(project);
  assert.equal(agreementOf(project).answers, 50);
  assert.ok(variableAgreementOf(project)[0].alpha < 1);
});

test('a variable hardly used in the sample is named, as its alpha is not reliable', () => {
  const project = coded();
  const rare = project.categories.create('Humour');
  for (const id of [IDS[0], ...IDS.slice(-9)]) project.codeAnswer(id, 'Joke');
  project.categories.move('Joke', rare.id);
  setSample(project, IDS, 50);
  codeAgain(project);
  assert.deepEqual(rareVariables(project), ['Humour']);
  assert.match(rareWords(project), /under 5 answers with a value: Humour\.$/);
});

test('the draft says so when the coding was not finished', () => {
  const project = coded(IDS.slice(0, 300));
  drawFinalSample(project, finalPool(project, IDS), 60);
  assert.match(draftOf(project), /With 300 of the 600 answers coded, I tested/);
});
