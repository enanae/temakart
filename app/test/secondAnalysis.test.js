// Design round A6 (9 Dec 2026): Ane decided a file may be analysed with a
// second method as a separate analysis. The walk chose A′: one card per
// file with a row per analysis and "New analysis with another method" at
// its foot; the new analysis brings the de-identification and nothing
// else; the overview's heading names the method; Change method only until
// the first code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileKeyOf, analysisNumber, nextAnalysisKey } from '../src/core/analysisKey.js';
import { Project } from '../src/core/project.js';
import { presetState } from '../src/ui/methodScreen.js';

globalThis.localStorage = Object.create({
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; },
  setItem(k, v) { this[k] = String(v); },
  removeItem(k) { delete this[k]; },
});
const { saveSession, loadSession, savedWork, removeSession, rememberSetup, setupFor, startAnalysis } = await import('../src/core/session.js');
const { carryOnHtml } = await import('../src/ui/carryOn.js');
const { methodPanelHtml } = await import('../src/ui/methodPanel.js');
const { overviewTitle, firstAnalysisHtml } = await import('../src/ui/coding/homeTab.js');

const FILE = 'abc:Svar:IntervjuID';

function firstAnalysis() {
  const project = new Project();
  const state = presetState('ta', 'reflexive');
  project.chooseMethod({ id: state.method, kind: state.kind, called: state.called, help: state.help, tools: state.tools, label: 'x' });
  project.codes.add('a1', 'own growth');
  project.memos.add({ kind: 'project' }, 'a memo');
  project.deid.replaced = { kari: { kind: 'name', form: 'Kari', exactCase: true, numbers: {}, label: null, byUse: null } };
  const { themes, read, current } = loadSession(FILE);
  saveSession(FILE, { themes, read, current, project, about: { fileName: 'mine.xlsx', savedAt: 1 } });
  rememberSetup(FILE, { kind: 'columns', sheetName: 'Svar', headerRow: 0, mapping: { text: 'Svar', person: 'IntervjuID' }, shown: [] });
}

test('an analysis key names its file and its number', () => {
  assert.equal(fileKeyOf(`${FILE}#analysis2`), FILE);
  assert.equal(fileKeyOf(FILE), FILE);
  assert.equal(analysisNumber(FILE), 1);
  assert.equal(nextAnalysisKey(FILE, [FILE]), `${FILE}#analysis2`);
  assert.equal(nextAnalysisKey(FILE, [FILE, `${FILE}#analysis2`, 'other:x:y']), `${FILE}#analysis3`);
});

test('a separate analysis brings the de-identification, not the codes or memos, and both audit trails say so', () => {
  firstAnalysis();
  const key = startAnalysis(FILE, { fileName: 'mine.xlsx', firstLabel: 'Thematic analysis, Reflexive (Braun and Clarke)' });
  const second = loadSession(key).project;
  assert.deepEqual(Object.keys(second.deid.replaced), ['kari']);
  assert.equal(second.codes.names().length, 0);
  assert.doesNotMatch(JSON.stringify(second.toJSON()), /a memo/);
  assert.equal(second.chosen, false, 'it opens on the method choice');
  assert.deepEqual(second.firstAnalysis, { label: 'Thematic analysis, Reflexive (Braun and Clarke)', words: 1 });
  assert.match(second.history.entries.at(-1).text, /separate analysis of this file/);
  assert.match(loadSession(FILE).project.history.entries.at(-1).text, /separate analysis of this file was started/);
  assert.deepEqual(setupFor(key), setupFor(FILE), 'how the file was read belongs to the file');
});

test('the start page shows one card for the file, a row per analysis, one filled button', () => {
  const html = carryOnHtml(savedWork(), null);
  assert.equal((html.match(/class="carryCard/g) ?? []).length, 1);
  assert.equal((html.match(/data-carry=/g) ?? []).length, 2);
  assert.equal((html.match(/class="btn go"/g) ?? []).length, 1);
  assert.equal((html.match(/data-new-analysis=/g) ?? []).length, 1);
  assert.match(html, /Reflexive/);
  assert.match(html, /No method chosen yet/);
});

test('removing the first analysis keeps how the file was read for the second', () => {
  removeSession(FILE);
  assert.ok(setupFor(`${FILE}#analysis2`));
  removeSession(`${FILE}#analysis2`);
  assert.equal(setupFor(FILE), null, 'it goes with the file’s last analysis');
  assert.equal(savedWork().length, 0);
});

test('Change method is offered only until the first code', () => {
  const project = new Project();
  const state = presetState('qca', 'eloKyngas');
  project.chooseMethod({ id: state.method, kind: state.kind, called: state.called, help: state.help, tools: state.tools, label: 'x' });
  assert.match(methodPanelHtml(project, false), /id="changeMethod"/);
  project.codes.add('a1', 'time');
  assert.doesNotMatch(methodPanelHtml(project, false), /id="changeMethod"/);
});

test('the overview names the method, and a separate analysis shows what came along as marks', () => {
  const project = new Project({ firstAnalysis: { label: 'Reflexive TA', words: 1 }, deid: { replaced: { kari: { kind: 'name', form: 'Kari', exactCase: true, numbers: {}, label: null, byUse: null } } } });
  assert.equal(overviewTitle(project), 'Project overview');
  const state = presetState('qca', 'mayringInductive');
  project.chooseMethod({ id: state.method, kind: state.kind, called: state.called, help: state.help, tools: state.tools, label: 'x' });
  assert.match(overviewTitle(project), /Mayring/);
  const marks = firstAnalysisHtml(project);
  assert.match(marks, /De-identification, 1 word/);
  assert.match(marks, /Kari/);
  assert.match(marks, /Codes not brought/);
  assert.match(marks, /Memos not brought/);
  assert.equal(firstAnalysisHtml(new Project()), '');
});
