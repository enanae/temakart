// A bare test page for the embedding spike. It is a measuring instrument,
// not a design proposal. The harness in ../harness drives it through
// window.spike; a person can also click through it by hand.
import { readAnswers } from './dataset.js';
import { buildUnits, UNIT_KINDS } from './units.js';
import { MODELS } from './models.js';
import { configureLocalOnly, loadModel, embedTexts, countTokens } from './embedder.js';

const TEST_FILE = 'test-data/studentintervjuer_tverrfaglighet.xlsx';
const threads = Number(new URLSearchParams(location.search).get('threads') ?? navigator.hardwareConcurrency ?? 1);
configureLocalOnly({ threads });

const state = { answers: null, models: new Map() };
const $ = (id) => document.getElementById(id);

function log(message) {
  $('log').textContent += `${message}\n`;
}

function setAnswers(answers, source) {
  state.answers = answers;
  log(`Loaded ${answers.length} answers from ${source}.`);
}

async function loadTestFile() {
  const response = await fetch(TEST_FILE);
  setAnswers(readAnswers(await response.arrayBuffer()), 'the synthetic test file');
  return state.answers.length;
}

async function getModel(modelId) {
  if (!state.models.has(modelId)) {
    log(`Loading ${modelId}…`);
    const model = await loadModel(modelId);
    log(`  ready in ${(model.loadMs / 1000).toFixed(1)} s`);
    state.models.set(modelId, model);
  }
  return state.models.get(modelId);
}

async function run(modelId, unitKind) {
  if (!state.answers) throw new Error('Load a file first');
  const model = await getModel(modelId);
  const units = buildUnits(state.answers, unitKind);
  const texts = units.map((u) => u.text);
  const tokenCounts = countTokens(model, texts);
  const maxTokens = model.extractor.tokenizer.model_max_length;
  log(`Embedding ${units.length} ${unitKind} units with ${modelId}…`);
  const started = performance.now();
  const vectors = await embedTexts(model, texts, {
    prefix: model.config.unitPrefix,
    onProgress: (done, total) => { $('progress').value = done / total; },
  });
  const embedMs = performance.now() - started;
  log(`  ${(embedMs / 1000).toFixed(1)} s, ${(units.length / (embedMs / 1000)).toFixed(1)} units per second`);
  return {
    modelId, unitKind, threads, maxTokens,
    loadMs: model.loadMs, embedMs,
    units: units.map(({ id, interviewId, answerId }, i) => ({ id, interviewId, answerId, tokens: tokenCounts[i] })),
    texts,
    vectors,
  };
}

// Search queries get the model's query prefix.
async function embedQueries(modelId, queries) {
  const model = await getModel(modelId);
  return embedTexts(model, queries, { prefix: model.config.queryPrefix });
}

// Loose texts (such as the paraphrase probes) are embedded like units.
async function embedLooseTexts(modelId, texts) {
  const model = await getModel(modelId);
  return embedTexts(model, texts, { prefix: model.config.unitPrefix });
}

function fillSelect(select, values) {
  for (const value of values) select.add(new Option(value, value));
}

function setUpPage() {
  fillSelect($('model'), Object.keys(MODELS));
  fillSelect($('unit'), UNIT_KINDS);
  $('threads').textContent = `${threads} thread(s), cross-origin isolated: ${self.crossOriginIsolated}`;
  $('file').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    setAnswers(readAnswers(await file.arrayBuffer()), file.name);
  });
  $('test-file').addEventListener('click', loadTestFile);
  $('run').addEventListener('click', () => run($('model').value, $('unit').value));
}

setUpPage();
window.spike = { loadTestFile, run, embedQueries, embedLooseTexts, ready: true };
