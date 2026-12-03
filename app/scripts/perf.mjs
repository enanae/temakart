// Measures how the app behaves while it loads the model and reads the
// made-up interviews: how long each step takes, how long the page is
// frozen at most (no clicks, no scrolling, no repaint), and how much memory
// the browser uses at its peak.
//
//   npm run build && node scripts/perf.mjs
//
// To act like a weak laptop, give the browser fewer processor cores:
//   taskset -c 0 node scripts/perf.mjs       one core
//   taskset -c 0,1 node scripts/perf.mjs     two cores
// (Chrome's own CPU slow-down only slows the page, not its workers, so it
// would flatter code that moves work into a worker.)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const PROBE_EVERY_MS = 50;
const MEMORY_EVERY_MS = 500;

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    if (!target.startsWith(DIST) || !fs.existsSync(target)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(target)] ?? 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Runs inside the page: a timer that should fire every PROBE_EVERY_MS.
// When the page is busy, it fires late; the delay is how long a click
// would have waited for an answer.
function installFreezeProbe(every) {
  window.__freezes = [];
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const late = now - last - every;
    if (late > 100) window.__freezes.push({ at: now, ms: late });
    last = now;
  }, every);
}

// Resident memory of every browser process on this machine, in MB. Run
// nothing else browser-like at the same time.
function browserMemoryMb() {
  const lines = execSync('ps -eo rss=,comm=').toString().trim().split('\n');
  return lines
    .filter((line) => /chrom|headless_shell/i.test(line))
    .reduce((sum, line) => sum + Number(line.trim().split(/\s+/)[0]), 0) / 1024;
}

const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

const server = await serve();
const home = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.addInitScript(installFreezeProbe, PROBE_EVERY_MS);
page.on('pageerror', (e) => console.error('page error:', e.message));

let peakMb = 0;
const memoryTimer = setInterval(() => { peakMb = Math.max(peakMb, browserMemoryMb()); }, MEMORY_EVERY_MS);

try {
  await page.goto(home);
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  const t0 = await page.evaluate(() => performance.now());
  await page.click('#go');
  await page.waitForFunction(() => document.querySelector('#stepModel')?.dataset.state === 'done', null, { timeout: 600000, polling: 200 });
  const modelReady = await page.evaluate(() => performance.now());
  await page.waitForSelector('.read .quote', { timeout: 1200000 });
  const done = await page.evaluate(() => performance.now());
  const freezes = (await page.evaluate(() => window.__freezes)).filter((f) => f.at >= t0);
  const during = (from, to) => freezes.filter((f) => f.at >= from && f.at <= to);
  const worst = (list) => Math.max(0, ...list.map((f) => f.ms));
  const total = (list) => list.reduce((sum, f) => sum + f.ms, 0);

  console.log(`cores available:            ${(await page.evaluate(() => navigator.hardwareConcurrency))}`);
  console.log(`model download + start:     ${seconds(modelReady - t0)}`);
  console.log(`reading + similar answers:  ${seconds(done - modelReady)}`);
  console.log(`total until first answer:   ${seconds(done - t0)}`);
  console.log(`longest freeze, model step: ${seconds(worst(during(t0, modelReady)))}`);
  console.log(`longest freeze, reading:    ${seconds(worst(during(modelReady, done)))}`);
  console.log(`time frozen in all:         ${seconds(total(freezes))} (${freezes.length} freezes over 0.1 s)`);
  console.log(`peak browser memory:        ${Math.round(peakMb)} MB`);
} finally {
  clearInterval(memoryTimer);
  await browser.close();
  server.close();
}
