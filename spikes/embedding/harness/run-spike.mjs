// Drives the spike page in a real (headless) Chromium and records:
//   - how long each model takes to load and to embed each unit kind,
//   - the vectors, for the evaluation in ../eval,
//   - every network request the page makes.
// Any request to a host other than our own local server is blocked and
// logged, so a leak would show up as a failure, not just a line in a log.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { startServer } from './server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const SPIKE_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RESULTS_DIR = path.join(SPIKE_DIR, 'results');
const EMBEDDINGS_DIR = path.join(RESULTS_DIR, 'embeddings');
const PROBES_FILE = path.join(SPIKE_DIR, 'probes', 'paraphrase-probes.json');
const MODEL_IDS = ['multilingual-e5-small', 'paraphrase-multilingual-MiniLM-L12-v2'];
const UNIT_KINDS = ['sentence', 'paragraph', 'answer', 'interview'];

// Multi-threaded runs embed every unit kind and keep the vectors. The
// single-threaded run only times two kinds, to show the cost of a browser
// setup without cross-origin isolation.
const ALL_SESSIONS = [
  { threads: 4, isolated: true, unitKinds: UNIT_KINDS, keepVectors: true },
  { threads: 1, isolated: false, unitKinds: ['sentence', 'answer'], keepVectors: false },
];
// --extras-only re-embeds just the queries and probes, for quick iteration.
const EXTRAS_ONLY = process.argv.includes('--extras-only');
const SESSIONS = EXTRAS_ONLY ? [{ ...ALL_SESSIONS[0], unitKinds: [] }] : ALL_SESSIONS;

function isLocal(url) {
  const { protocol, hostname } = new URL(url);
  return ['data:', 'blob:'].includes(protocol) || hostname === '127.0.0.1';
}

function createNetworkLog() {
  return { requests: [], blocked: [], withBody: [], serverSaw: [] };
}

async function openPage(browser, baseUrl, threads, networkLog) {
  const page = await browser.newPage();
  await page.route('**/*', (route) => {
    const request = route.request();
    if (!isLocal(request.url())) {
      networkLog.blocked.push({ method: request.method(), url: request.url() });
      return route.abort('blockedbyclient');
    }
    return route.continue();
  });
  page.on('request', (request) => {
    networkLog.requests.push({ method: request.method(), url: request.url() });
    if (request.postData()) networkLog.withBody.push({ method: request.method(), url: request.url() });
  });
  page.on('console', (msg) => { if (msg.type() === 'error') console.error('[page]', msg.text()); });
  await page.goto(`${baseUrl}/?threads=${threads}`);
  await page.waitForFunction(() => window.spike?.ready);
  await page.evaluate(() => window.spike.loadTestFile());
  return page;
}

function saveVectors(result) {
  const dir = path.join(EMBEDDINGS_DIR, result.modelId);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${result.unitKind}.json`), JSON.stringify(result));
}

function summarise(result, session) {
  const tokens = result.units.map((u) => u.tokens);
  return {
    model: result.modelId,
    unit: result.unitKind,
    threads: session.threads,
    crossOriginIsolated: session.isolated,
    units: result.units.length,
    loadSeconds: +(result.loadMs / 1000).toFixed(2),
    embedSeconds: +(result.embedMs / 1000).toFixed(2),
    unitsPerSecond: +(result.units.length / (result.embedMs / 1000)).toFixed(1),
    maxTokens: result.maxTokens,
    medianTokens: tokens.sort((a, b) => a - b)[Math.floor(tokens.length / 2)],
    truncatedUnits: tokens.filter((t) => t > result.maxTokens).length,
  };
}

// Theme search queries and the hand-written paraphrase probes.
async function embedExtras(page, modelId, queries) {
  const dir = path.join(EMBEDDINGS_DIR, modelId);
  fs.mkdirSync(dir, { recursive: true });
  const queryVectors = await page.evaluate(([m, q]) => window.spike.embedQueries(m, q), [modelId, queries.map((q) => q.text)]);
  fs.writeFileSync(path.join(dir, 'queries.json'), JSON.stringify({ queries, vectors: queryVectors }));
  const { triples } = JSON.parse(fs.readFileSync(PROBES_FILE, 'utf8'));
  const texts = triples.flatMap((t) => [t.anchor, t.paraphrase, t.trap, t.paraphrase_bokmal]);
  const probeVectors = await page.evaluate(([m, t]) => window.spike.embedLooseTexts(m, t), [modelId, texts]);
  fs.writeFileSync(path.join(dir, 'probes.json'), JSON.stringify({ triples, vectors: probeVectors }));
}

async function runSession(browser, session, queries, networkLog, timings) {
  const server = await startServer({ isolated: session.isolated, onRequest: (r) => networkLog.serverSaw.push(r) });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  for (const modelId of MODEL_IDS) {
    // A fresh page per model, so load time includes reading the model file.
    const page = await openPage(browser, baseUrl, session.threads, networkLog);
    for (const unitKind of session.unitKinds) {
      const result = await page.evaluate(([m, u]) => window.spike.run(m, u), [modelId, unitKind]);
      const summary = summarise(result, session);
      console.log(JSON.stringify(summary));
      timings.push(summary);
      if (session.keepVectors) saveVectors(result);
    }
    if (session.keepVectors) await embedExtras(page, modelId, queries);
    await page.close();
  }
  server.close();
}

async function main() {
  const queries = JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, 'queries.json'), 'utf8'));
  const networkLog = createNetworkLog();
  const timings = [];
  const browser = await chromium.launch();
  try {
    for (const session of SESSIONS) await runSession(browser, session, queries, networkLog, timings);
  } finally {
    await browser.close();
  }
  if (EXTRAS_ONLY) return;
  fs.writeFileSync(path.join(RESULTS_DIR, 'timings.json'), JSON.stringify(timings, null, 2));
  writeNetworkReport(networkLog);
}

function writeNetworkReport(networkLog) {
  const distinct = [...new Set(networkLog.requests.map((r) => `${r.method} ${new URL(r.url).pathname}`))].sort();
  const report = {
    totalRequests: networkLog.requests.length,
    nonLocalRequestsBlocked: networkLog.blocked,
    requestsWithABody: networkLog.withBody,
    methods: [...new Set(networkLog.requests.map((r) => r.method))],
    distinctLocalPaths: distinct,
  };
  fs.writeFileSync(path.join(RESULTS_DIR, 'network.json'), JSON.stringify(report, null, 2));
  console.log(`Network: ${report.totalRequests} requests, ${report.nonLocalRequestsBlocked.length} non-local (blocked), ${report.requestsWithABody.length} with a body`);
}

await main();
