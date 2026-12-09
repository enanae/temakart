// Round 16 cause B4: how long similar answers take on this computer, and
// whether reading the answers in front of the person first makes them show
// sooner without changing them. Opened as measure.html. It reads the 200
// made-up student interviews that ship with the app, twice: in the usual
// order, then with the first sample's answers to question 1 first. Nothing
// leaves this browser: the result is shown here, for the person to copy.
import { NetworkWatch } from './privacy/networkWatch.js';
import { startIsolation } from './isolation.js';
import { readSheets } from './file/workbook.js';
import { toAnswers } from './file/columns.js';
import { buildParagraphUnits } from './core/units.js';
import { findAllNeighbours } from './core/neighbours.js';
import { drawSample } from './core/firstSample.js';
import { ModelClient } from './embed/modelClient.js';
import { MODELS, chosenModel, chooseModel } from './embed/modelChoice.js';
import { modelThreads } from './embed/threads.js';

const TEST_FILE = 'test-data/test-interviews.csv';
const MAPPING = { person: 'IntervjuID', text: 'Svar', question: 'Spørsmålsnr' };
const KEPT = 12; // as on file load (core/readFile.js)
const SEED = 1;

const $ = (selector) => document.querySelector(selector);
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;
const say = (text) => { $('#status').textContent = text; };

async function hashOf(vectors, neighbours) {
  const floats = new Float32Array(vectors.reduce((n, v) => n + v.length, 0));
  let at = 0;
  for (const v of vectors) { floats.set(v, at); at += v.length; }
  const pairs = new TextEncoder().encode(JSON.stringify(neighbours.map((list) => list.map(([j, s]) => [j, s.toFixed(6)]))));
  const hex = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
  return { vectors: await hex(floats.buffer), neighbours: await hex(pairs) };
}

async function loadUnits() {
  const response = await fetch(TEST_FILE);
  const [sheet] = readSheets(await response.arrayBuffer());
  return buildParagraphUnits(toAnswers(sheet, MAPPING, []));
}

// The answers a person meets first: the first sample's answers to the
// first question (design round 42 draws the sample the same way).
function inFront(units) {
  const people = [...new Set(units.map((u) => u.personId))];
  const sample = new Set(drawSample(people, SEED).students);
  const question = units[0].question;
  return new Set(units.map((u, i) => (sample.has(u.personId) && u.question === question ? i : -1)).filter((i) => i >= 0));
}

// The similar answers within the front answers alone: what the person
// could see once those are read.
function frontNeighbours(vectors, owners, front) {
  const list = [...front];
  return findAllNeighbours(list.map((i) => vectors[i]), list.map((i) => owners[i]), KEPT);
}

async function readOnce(model, texts, owners, first) {
  const vectors = new Array(texts.length);
  const left = new Set(first ?? []);
  const start = performance.now();
  let frontAt = null;
  await model.read(texts, (done, total, indexes, share, read) => {
    indexes.forEach((i, k) => { vectors[i] = read[k]; left.delete(i); });
    if (first && frontAt === null && !left.size) frontAt = performance.now() - start;
    say(`Reading ${done} of ${total}${first ? ' (answers in front first)' : ''}…`);
  }, { first });
  const readAll = performance.now() - start;
  let frontReady = null;
  if (first) {
    const t = performance.now();
    await frontNeighbours(vectors, owners, first);
    frontReady = frontAt + (performance.now() - t);
  }
  const t = performance.now();
  const neighbours = await findAllNeighbours(vectors, owners, KEPT);
  const allReady = readAll + (performance.now() - t);
  return { frontReady, allReady, hash: await hashOf(vectors, neighbours) };
}

function facts() {
  return [
    ['Memory the browser reports', navigator.deviceMemory ? `${navigator.deviceMemory} GB (rounded; only Chromium browsers say)` : 'not given'],
    ['Processor cores', String(navigator.hardwareConcurrency ?? 'not given')],
    ['Threads the model may use', String(modelThreads())],
    ['Embedding model', chosenModel().name ?? chosenModel().id],
  ];
}

function table(rows) {
  return `<table>${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
}

async function measure() {
  $('#go').disabled = true;
  const watch = new NetworkWatch();
  const model = new ModelClient(watch);
  say('Opening the made-up interviews…');
  const units = await loadUnits();
  const texts = units.map((u) => u.text);
  const owners = units.map((u) => u.personId);
  const front = inFront(units);
  say('Starting the embedding model (the first time, it is downloaded)…');
  const loadStart = performance.now();
  await model.load(() => {}, () => {});
  const loadTime = performance.now() - loadStart;
  const usual = await readOnce(model, texts, owners, null);
  const first = await readOnce(model, texts, owners, front);
  const same = usual.hash.vectors === first.hash.vectors && usual.hash.neighbours === first.hash.neighbours;
  const rows = [
    ...facts(),
    ['Paragraphs embedded', `${texts.length} (of 200 made-up interviews); ${front.size} in front (first sample, question 1)`],
    ['Model started in', seconds(loadTime)],
    ['Usual order: similar answers ready', seconds(usual.allReady)],
    ['Answers in front first: their similar answers ready', seconds(first.frontReady)],
    ['Answers in front first: all similar answers ready', seconds(first.allReady)],
    ['Same vectors and same similar answers both ways', same ? `yes (${usual.hash.vectors}, ${usual.hash.neighbours})` : `NO: ${JSON.stringify(usual.hash)} vs ${JSON.stringify(first.hash)}`],
    ['Bytes sent out during the measurement', String(watch.bytesSent)],
  ];
  $('#result').innerHTML = table(rows);
  $('#copyText').value = rows.map(([a, b]) => `${a}: ${b}`).join('\n');
  $('#copyBox').hidden = false;
  say('Done.');
}

function start() {
  startIsolation();
  const pick = $('#model');
  pick.innerHTML = MODELS.map((m) => `<option value="${m.id}"${m.id === chosenModel().id ? ' selected' : ''}>${m.name ?? m.id}</option>`).join('');
  pick.onchange = () => chooseModel(pick.value);
  $('#facts').innerHTML = table(facts());
  $('#go').onclick = () => measure().catch((error) => { say(`The measurement stopped: ${error.message}`); $('#go').disabled = false; });
  $('#copy').onclick = () => { $('#copyText').select(); navigator.clipboard?.writeText($('#copyText').value); };
}

start();
