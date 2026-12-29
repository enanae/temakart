// How long a student on a slow laptop waits for similar answers (six-week
// plan, week 3). From the press that opens the made-up interviews to:
//   - the first similar answers beside the answer being coded,
//   - every answer's similar answers ready ("Most different" can be pressed),
// with the longest time the page could not answer a click while it waited,
// and the browser's peak memory.
//
// A slow laptop is made in two ways at once, as perf.mjs explains that
// Chrome's own CPU slow-down reaches the page but not its workers:
//   - the page's CPU is slowed RATE times (Chrome DevTools throttling),
//   - the whole run, browser included, is on CORES processor cores
//     (taskset), so the embedding model's worker is slowed too.
//
//   npm run build && node scripts/slowLaptop.mjs
//
// Options (environment):
//   RATE=4         page CPU slow-down (1 = none)
//   CORES=2        cores the browser may use (taskset; empty = all)
//   ONLY=ta/codebook  method kinds to walk (as in routes.mjs); the default
//                  shows similar answers while reading, so nothing waits
//                  on a press
//   FILE=file.xlsx a file of your own instead of the made-up interviews,
//                  such as ../test-data/survey-autumn/survey-autumn-test.xlsx
//   DIST=folder    another build to measure (default: dist)
//   OUT=file.json  the rows, for a before-and-after comparison
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { serveDist } from './lib/serveDist.mjs';
import { variants } from './routes.mjs';

const playwright = createRequire(import.meta.url)('playwright');

const RATE = Number(process.env.RATE ?? 4);
const CORES = process.env.CORES ?? '2';
const ONLY = (process.env.ONLY ?? 'ta/codebook').split(',');
const { FILE } = process.env;
const WAIT_MS = 30 * 60 * 1000;
const PROBE_EVERY_MS = 50;
const VIEWPORT = { width: 1366, height: 768 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const seconds = (ms) => (ms == null ? 'never' : `${(ms / 1000).toFixed(1)} s`);

// Runs inside the page: a timer that should fire every `every` ms; when the
// page is busy it fires late, and the delay is how long a click would wait.
function installFreezeProbe(every) {
  window.__freezes = [];
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (now - last > every + 100) window.__freezes.push({ at: now, ms: now - last - every });
    last = now;
  }, every);
}

// Resident memory of every process this run started (the browser's), in MB,
// read straight from /proc: starting ps and pgrep twice a second took about
// a sixth of the two cores being measured (plan 4 week 5).
const MEMORY_EVERY_MS = 1000;
const PAGE_KB = 4;
function parentsAndMemory() {
  return fs.readdirSync('/proc').filter((name) => /^\d+$/.test(name)).flatMap((pid) => {
    try {
      const stat = fs.readFileSync(`/proc/${pid}/stat`, 'utf8');
      const parent = Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1]);
      return [{ pid: Number(pid), parent, mb: (Number(fs.readFileSync(`/proc/${pid}/statm`, 'utf8').split(' ')[1]) * PAGE_KB) / 1024 }];
    } catch { return []; } // the process ended meanwhile
  });
}
function browserMemoryMb(root) {
  const all = parentsAndMemory();
  const inRun = new Set([root]);
  for (let size = 0; size !== inRun.size;) {
    size = inRun.size;
    for (const { pid, parent } of all) if (inRun.has(parent)) inRun.add(pid);
  }
  return all.filter(({ pid }) => pid !== root && inRun.has(pid)).reduce((sum, { mb }) => sum + mb, 0);
}

// The whole run, browser and all, on CORES cores: started again under
// taskset, so every process the browser starts inherits the limit.
if (CORES && !process.env.PINNED) {
  const { status } = spawnSync('taskset', ['-c', `0-${Number(CORES) - 1}`, process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, PINNED: '1' } });
  process.exit(status ?? 1);
}

const visible = (page, name, role = 'button') => page.getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function chooseMethod(page, variant) {
  await page.waitForSelector('.methodChoice');
  await visible(page, new RegExp(escapeRe(variant.familyName))).click();
  if (variant.approachName) await visible(page, new RegExp(escapeRe(`${variant.approachName} (`)), 'radio').click();
  if (variant.kindName) await visible(page, new RegExp(`${escapeRe(variant.kindName)}(\\s*·?\\s*Computer suggests [a-z, ]+)?(\\s*Written for: [^]*?)?$`), 'radio').click();
  await visible(page, /^(Use this method|Start reading)$/).click();
  await page.waitForSelector('#stepHead', { timeout: 120000 });
}

// Next step until a step has a code field, then the similar answers shown.
async function toCoding(page) {
  for (let i = 0; i < 12; i++) {
    await sleep(500);
    if (await page.locator('#codeField').filter({ visible: true }).count()) break;
    const next = page.locator('#nextStep').filter({ visible: true });
    if (!(await next.count())) return false;
    await next.click();
    const goOn = page.locator('#nextWarnGo').filter({ visible: true });
    if (await goOn.waitFor({ timeout: 600 }).then(() => true, () => false)) await goOn.click();
  }
  const tab = page.getByRole('tab', { name: 'Similar answers' }).filter({ visible: true }).first();
  if (await tab.count() && await tab.getAttribute('aria-selected') !== 'true') await tab.click();
  const show = visible(page, 'Show similar answers');
  if (await show.count()) await show.click();
  return true;
}

async function walk(variant, origin) {
  const browser = await playwright.chromium.launch();
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (RATE > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: RATE });
  await page.addInitScript(installFreezeProbe, PROBE_EVERY_MS);
  let peak = 0;
  const memory = setInterval(() => { peak = Math.max(peak, browserMemoryMb(process.pid)); }, MEMORY_EVERY_MS);
  const row = { kind: variant.label, rate: RATE, cores: CORES || 'all' };
  try {
    await page.goto(origin);
    await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 20000 }).catch(() => {});
    if (FILE) await page.setInputFiles('#fileInput', FILE);
    else await visible(page, 'Try it with 200 made-up student interviews').click();
    const t0 = Date.now();
    await visible(page, 'Read the answers').click({ timeout: 120000 });
    await chooseMethod(page, variant);
    row.codingScreen = Date.now() - t0;
    if (!(await toCoding(page))) throw new Error('no coding step reached');
    row.firstSimilar = await page.waitForSelector('.nearCard', { timeout: WAIT_MS }).then(() => Date.now() - t0, () => null);
    row.allReady = await page.waitForFunction(() => document.querySelector('#mostDifferent')?.disabled === false, null, { timeout: WAIT_MS, polling: 250 })
      .then(() => Date.now() - t0, () => null);
    const freezes = await page.evaluate(() => window.__freezes);
    row.longestFreeze = Math.max(0, ...freezes.map((f) => f.ms));
    row.frozenInAll = freezes.reduce((sum, f) => sum + f.ms, 0);
  } catch (error) {
    row.stopped = error.message.split('\n')[0];
  }
  clearInterval(memory);
  row.peakMb = Math.round(peak);
  await browser.close();
  return row;
}

async function main() {
  const server = await serveDist(process.env.DIST || undefined);
  const origin = `http://127.0.0.1:${server.address().port}`;
  const rows = [];
  for (const variant of variants().filter((v) => ONLY.includes(v.label) || ONLY.includes(v.family))) {
    const row = await walk(variant, origin);
    rows.push(row);
    console.log(`${row.kind} (page CPU ÷${row.rate}, ${row.cores} cores): coding screen ${seconds(row.codingScreen)}, first similar answers ${seconds(row.firstSimilar)}, all ready ${seconds(row.allReady)}, longest freeze ${seconds(row.longestFreeze)}, frozen in all ${seconds(row.frozenInAll)}, peak memory ${row.peakMb} MB${row.stopped ? ` [stopped: ${row.stopped}]` : ''}`);
  }
  server.close();
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
}

await main();
