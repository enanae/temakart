// Checks that a person's work survives an update of the app (Ane,
// 2026-12-03: "it should be persistent across app versions"). In a headless
// browser it reads the made-up interviews with "Remember" ticked and makes a
// theme. Then it publishes a "new version" of the built site in place (new
// file names for the code, a new version number), reloads like a person who
// pressed "Reload to update", and opens the same file again: the similar
// answers must come back in seconds, and the theme must still be there.
//
//   npm run build && node scripts/update-check.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

const BUILT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const SITE = fs.mkdtempSync(path.join(fs.realpathSync(path.dirname(BUILT)), '.update-check-'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };
const REOPEN_LIMIT_MS = 10000;

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(SITE, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    if (!target.startsWith(SITE) || !fs.existsSync(target)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(target)] ?? 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Publishes a new version: every fingerprinted code file gets a new name
// (as a real change would give it), and version.json a new id.
function publishNewVersion() {
  const renames = fs.readdirSync(SITE)
    .filter((name) => /^(app|model-worker)\.[0-9a-f]{10}\.(js|css)$/.test(name))
    .map((name) => [name, name.replace(/\.[0-9a-f]{10}\./, '.0000000002.')]);
  for (const [from, to] of renames) {
    fs.writeFileSync(path.join(SITE, to), `${fs.readFileSync(path.join(SITE, from), 'utf8')}\n/* next version */\n`);
    fs.rmSync(path.join(SITE, from));
  }
  for (const file of ['index.html', 'page.html', ...renames.map(([, to]) => to)]) {
    let text = fs.readFileSync(path.join(SITE, file), 'utf8');
    for (const [from, to] of renames) text = text.replaceAll(from, to);
    fs.writeFileSync(path.join(SITE, file), text);
  }
  fs.writeFileSync(path.join(SITE, 'version.json'), JSON.stringify({ id: 'next-version', date: new Date().toISOString() }));
}

const check = (ok, message) => { if (!ok) throw new Error(message); console.log(`ok  ${message}`); };

fs.cpSync(BUILT, SITE, { recursive: true });
const server = await serve();
const home = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => console.error('page error:', e.message));

// Opens the made-up interviews, choosing the first way of helping if asked.
async function openTestFile({ tickRemember }) {
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  if (tickRemember) await page.check('#remember');
  else await page.waitForFunction(() => document.querySelector('#remember')?.checked, null, { timeout: 5000 });
  await page.click('#go');
  // Asked once per file: when should the computer help? Only the first time.
  if (await page.locator('.helpChoice').isVisible({ timeout: 1500 }).catch(() => false)) {
    await page.click('.opt[data-help="while"] h2');
    await page.click('#start');
  }
}

try {
  await page.goto(home);
  await openTestFile({ tickRemember: true });
  await page.waitForSelector('#startNow, .read .quote', { timeout: 60000 });
  if (await page.locator('#startNow').isVisible()) await page.click('#startNow');
  await page.waitForSelector('.read .quote');
  await page.fill('#themeName', 'Survives updates');
  await page.click('#newTheme button');
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  check(true, 'first version: file read with Remember ticked, theme made');

  publishNewVersion();
  await page.reload();
  check(!(await page.content()).includes(fs.readdirSync(BUILT).find((n) => n.startsWith('app.') && n.endsWith('.js'))), 'the page now runs the new code files');

  await openTestFile({ tickRemember: false });
  check(true, 'after the update, Remember is ticked by itself for the same file');
  const reopened = Date.now();
  await page.waitForSelector('.read .quote', { timeout: 300000 });
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  const seconds = (Date.now() - reopened) / 1000;
  check(seconds * 1000 < REOPEN_LIMIT_MS, `after the update, similar answers are back in seconds (${seconds.toFixed(1)} s)`);
  check((await page.locator('.chip', { hasText: 'Survives updates' }).count()) >= 1, 'after the update, the theme is still there');
} finally {
  await browser.close();
  server.close();
  fs.rmSync(SITE, { recursive: true, force: true });
}
