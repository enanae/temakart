// Plan 5, week 5: starting, coming back and handing in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KeepChoice } from '../src/core/keepChoice.js';
import { findMeaning, prepareCorpus } from '../src/core/readFile.js';
import { rememberOfferHtml } from '../src/ui/rememberChoice.js';
import { previewOf } from '../src/ui/methodScreen.js';
import { dataShape } from '../src/core/dataShape.js';

const read = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
const answers = ['aaaa', 'bbbb', 'cccc', 'dddd'].map((text, i) => ({ answerId: `R${i}`, personId: `P${i}`, question: 0, background: {}, text }));
const silent = { units() {}, modelReady() {}, keeping() {}, recalled() {}, neighbours() {}, model() {}, modelStarting() {}, embedded() {} };

const memoryReadings = () => {
  const store = new Map();
  return {
    store,
    async recall(keys) { return keys.map((k) => store.get(k) ?? null); },
    async remember(keys, vectors) { keys.forEach((k, i) => store.set(k, vectors[i])); },
    async forget(keys) { keys.forEach((k) => store.delete(k)); },
  };
};

// Reads one text per batch; between(k) runs after the k-th.
const modelWith = (between) => ({
  modelId: async () => 'test-model',
  load: async (onBytes, onStarting) => { onBytes(1, 1); onStarting(); },
  read: async (texts, onProgress) => texts.map((t, k) => {
    const vector = Float32Array.of(t.charCodeAt(0), 1);
    onProgress(k + 1, texts.length, [k], (k + 1) / texts.length, [vector]);
    between(k);
    return vector;
  }),
});

async function comeBack(between) {
  const readings = memoryReadings();
  const choice = new KeepChoice({ offered: true });
  const files = [];
  const corpus = prepareCorpus({ answers, questionTexts: new Map() });
  await findMeaning(corpus, {
    model: modelWith((k) => between(k, choice)), remembering: false, owner: 'w', readings, choice,
    onKeep: () => { files.push('kept'); }, onForget: () => { files.push('forgotten'); },
  }, silent);
  return { readings, files, corpus };
}

test('coming back: nothing is kept until the person ticks the box', async () => {
  const { readings, files, corpus } = await comeBack(() => {});
  assert.equal(readings.store.size, 0);
  assert.deepEqual(files, []);
  assert.equal(corpus.keptBy, null);
});

test('coming back: ticked while waiting, the file and every embedding are kept, those already found too', async () => {
  const { readings, files, corpus } = await comeBack((k, choice) => { if (k === 1) choice.set(true); });
  assert.equal(readings.store.size, 4);
  assert.deepEqual(files, ['kept']);
  assert.equal(corpus.keptBy, 'w');
});

test('coming back: unticked again, nothing is left behind', async () => {
  const { readings, files, corpus } = await comeBack((k, choice) => { if (k === 1) choice.set(true); if (k === 2) choice.set(false); });
  assert.equal(readings.store.size, 0);
  assert.deepEqual(files, ['kept', 'forgotten']);
  assert.equal(corpus.keptBy, null);
});

test('the offer shows only on a return to a file that is not kept, and starts unticked', () => {
  assert.equal(rememberOfferHtml(new KeepChoice()), '');
  assert.equal(rememberOfferHtml(undefined), '');
  assert.doesNotMatch(rememberOfferHtml(new KeepChoice({ offered: true })), / checked/);
  assert.match(read('main.js'), /offered: cameBack && !remembering/);
});

test('coming back: the panel opens on your codes while the similar answers are found, settled once a visit', () => {
  assert.match(read('ui/coding/readCodeTab.js'), /ws\.sideOpening \?\?= opensOnSimilar\(ws\)/);
});

test('handing in: the place of Next step holds Draft and exports on the last step', () => {
  const bar = read('ui/routeBar.js');
  assert.match(bar, /if \(at < 0\) \{ onOutputs\(\); return; \}/);
  assert.doesNotMatch(bar, /next\.hidden = at < 0/);
});

test('the method choice names what you hand in as the method asks for it, not as missing', () => {
  const shape = dataShape(answers);
  const product = (method, kind) => previewOf({ method, kind, tools: {} }, shape).product;
  assert.equal(product('ta', 'reliability'), 'Themes with counts, agreement and quotes');
  assert.equal(product('qca', 'graneheim'), 'Themes and categories with quotes');
});

test('quantitative content analysis: an answer opened but not coded is in no count; elsewhere it is read', async () => {
  const { isReadForCoding } = await import('../src/core/readForCoding.js');
  const project = (id) => ({ method: { id }, readAnswers: new Set(['a']), codes: { codesOf: () => [] } });
  assert.equal(isReadForCoding(project('quant'), 'a'), false);
  assert.equal(isReadForCoding(project('qca'), 'a'), true);
});

test('the report says that a theme marked Split is still as it was', async () => {
  const { unmetInReport } = await import('../src/core/methodChecks.js');
  const { Project } = await import('../src/core/project.js');
  const { presetState } = await import('../src/ui/methodScreen.js');
  const project = new Project();
  project.chooseMethod({ ...presetState('ta', 'reflexive'), id: 'ta', label: '' });
  project.categories.create('Trust');
  const [theme] = project.categories.top;
  project.themeReviews[theme.id] = { choice: 'split', why: '', at: 1 };
  assert.ok(unmetInReport(project, []).includes('still in the report as before: “Trust” (marked Split)'));
});

test('coming back: coding opens on the next answer to read when the last one has its codes, with Back to it', async () => {
  const { Reading } = await import('../src/ui/coding/workspace/reading.js').then((m) => ({ Reading: Object.values(m)[0] }));
  const visit = (id, coded) => {
    const ws = { answers: [{ id: 'a' }, { id: 'b' }], current: 0, trail: [], nextInMixedOrder: () => 1, project: { method: { id }, codes: { codesOf: () => (coded ? ['x'] : []) } } };
    Reading.prototype.goOnFromLast.call(ws);
    return [ws.current, ws.trail];
  };
  assert.deepEqual(visit('ta', true), [1, [0]]);
  assert.deepEqual(visit('ta', false), [0, []]);
  assert.deepEqual(visit('quant', true), [0, []]);
});
