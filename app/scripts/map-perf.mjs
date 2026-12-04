// Measures the whole map's layout (epic G1) in a real browser: how long the
// map worker takes for many made-up answers, how much memory the tab uses
// at its peak, and how long the page is frozen at most while it runs.
//
//   npm run build && taskset -c 0,1 node scripts/map-perf.mjs [answers]
//
// taskset gives the browser two cores, like the weak laptops in the user
// profiles. Default: 5,000 answers of 384 numbers (the model's size).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const COUNT = Number(process.argv[2] ?? 5000);
const DIM = 384;

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>map</title>'); return; }
    res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const tabMemoryMb = () => Math.max(0, ...execSync('ps -eo rss=,args=').toString().trim().split('\n')
  .filter((line) => /chrom|headless_shell/i.test(line) && /--type=renderer/.test(line))
  .map((line) => Number(line.trim().split(/\s+/)[0]) / 1024));

const worker = fs.readdirSync(DIST).find((name) => /^map-worker\..*\.js$/.test(name));
if (!worker) throw new Error('No map worker in dist. Run: npm run build');
const server = await serve();
const browser = await chromium.launch(process.env.HEAP_MB ? { args: [`--js-flags=--max-old-space-size=${process.env.HEAP_MB}`] } : {});
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/`);
const before = tabMemoryMb();
let peak = before;
const memoryTimer = setInterval(() => { peak = Math.max(peak, tabMemoryMb()); }, 250);

const result = await page.evaluate(async ({ url, count, dim }) => {
  // Made-up embeddings: 30 topics, normalised, from a seeded generator.
  let s = 1;
  const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const centres = Array.from({ length: 30 }, () => Float32Array.from({ length: dim }, () => random() - 0.5));
  const vectors = new Float32Array(count * dim);
  for (let i = 0; i < count; i++) {
    let length = 0;
    for (let d = 0; d < dim; d++) { const x = centres[i % 30][d] + (random() - 0.5) * 0.8; vectors[i * dim + d] = x; length += x * x; }
    length = Math.sqrt(length);
    for (let d = 0; d < dim; d++) vectors[i * dim + d] /= length;
  }
  const owners = Array.from({ length: count }, (_, i) => `s${Math.floor(i / 3)}`);
  const nearest = Array.from({ length: count }, (_, i) => [(i + 30) % count, (i + 60) % count]);
  let worst = 0;
  let last = performance.now();
  const probe = setInterval(() => { const now = performance.now(); worst = Math.max(worst, now - last - 50); last = now; }, 50);
  const started = performance.now();
  const done = await new Promise((resolve, reject) => {
    const w = new Worker(url, { type: 'module' });
    w.onmessage = ({ data }) => { if (data.type === 'done') resolve(data); if (data.type === 'failed') reject(new Error(data.message)); };
    w.postMessage({ dim, vectors, owners, nearest }, [vectors.buffer]);
  });
  clearInterval(probe);
  return { seconds: (performance.now() - started) / 1000, worstFreezeMs: worst, dots: done.positions.length / 2, cores: navigator.hardwareConcurrency };
}, { url: `/${worker}`, count: COUNT, dim: DIM });

clearInterval(memoryTimer);
console.log(`answers:                   ${result.dots}`);
console.log(`cores available:           ${result.cores}`);
console.log(`layout time:               ${result.seconds.toFixed(1)} s`);
console.log(`tab memory before, peak:   ${Math.round(before)} MB, ${Math.round(peak)} MB`);
console.log(`longest page freeze:       ${Math.round(result.worstFreezeMs)} ms`);
await browser.close();
server.close();
