// Speed check in the cloud sandbox: runs the bench with the current app
// model (MiniLM) on 1 or 2 processor cores, to translate the speeds
// measured on a fast laptop into the weak-laptop profiles.
// The sandbox cannot reach Hugging Face, so it serves the same model file
// (checksum-pinned npm copy, see ../embedding/scripts/fetch-models.sh).
// Usage: taskset -c 0,1 node harness/local-speed.mjs [model-key] [kinds] [out.json] [texts.json]
// MODEL_DIR=<dir> serves <dir>/<name> as the Hugging Face repo local/<name>
// (our own converted copies). With out.json, the whole result is written there.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '../../..');
const SPIKE = path.join(REPO, 'spikes/embedding');
const LOCAL_MODELS = { 'Xenova/paraphrase-multilingual-MiniLM-L12-v2': 'paraphrase-multilingual-MiniLM-L12-v2',
  'Xenova/multilingual-e5-small': 'multilingual-e5-small' };
const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };

const bundle = path.join(HERE, '.transformers.bundle.js');
await build({ stdin: { contents: "export * from '@huggingface/transformers';", resolveDir: SPIKE },
  bundle: true, format: 'esm', outfile: bundle, logLevel: 'error' });

function fileFor(urlPath) {
  if (urlPath === '/tf.js') return bundle;
  if (urlPath.startsWith('/ort/')) return path.join(SPIKE, 'node_modules/onnxruntime-web/dist', urlPath.slice(5));
  const hub = urlPath.match(/^\/hub\/(.+?\/.+?)\/resolve\/[^/]+\/(.+)$/);
  if (hub && LOCAL_MODELS[hub[1]]) return path.join(SPIKE, 'models', LOCAL_MODELS[hub[1]], hub[2]);
  if (hub && hub[1].startsWith('local/') && process.env.MODEL_DIR) return path.join(process.env.MODEL_DIR, hub[1].slice(6), hub[2]);
  if (urlPath.startsWith('/repo/')) return path.join(REPO, urlPath.slice(6));
  return null;
}

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (urlPath === '/') { res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>bench</title>'); return; }
  const file = fileFor(urlPath);
  if (!file || !fs.existsSync(file)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;

const key = process.argv[2] ?? 'minilm-q8';
const kinds = (process.argv[3] ?? 'paragraph,answer').split(',');
const outFile = process.argv[4];
const extraTexts = process.argv[5] ? JSON.parse(fs.readFileSync(process.argv[5], 'utf8')) : null;
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(origin + '/');
await page.evaluate(async ({ origin, key, kinds, extraTexts }) => {
  const bench = await import(`${origin}/repo/spikes/model-compare/bench.js`);
  bench.start({ model: key, kinds, extraTexts, dataUrl: `${origin}/repo/test-data/embedding-bench/bench-data.json`,
    transformersUrl: `${origin}/tf.js`, remoteHost: `${origin}/hub/`, wasmPaths: `${origin}/ort/` });
}, { origin, key, kinds, extraTexts });
await page.waitForFunction(() => window.__bench?.status !== 'running', null, { timeout: 0, polling: 2000 });
const out = await page.evaluate(() => window.__bench);
await browser.close();
server.close();
if (out.status !== 'done') { console.error(out.error); process.exit(1); }
const r = out.result;
if (outFile) fs.writeFileSync(outFile, JSON.stringify({ ...r, texts: extraTexts, vectors: r.extraVectors }));
console.log(JSON.stringify({ model: key, cores: r.cores, loadMs: r.loadMs, peakMB: r.peakMB,
  kinds: Object.fromEntries(Object.entries(r.kinds).map(([k, v]) => [k, { embedMs: v.embedMs, unitsPerSecond: v.unitsPerSecond, lift: v.neighbourLiftBeyondCopies }])) }));
