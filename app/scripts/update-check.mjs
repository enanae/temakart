// Checks that a person's work survives an update of the app (Ane,
// 2026-12-03: "it should be persistent across app versions"). In a headless
// browser it reads the made-up interviews with "Remember" ticked and makes a
// theme. Then it publishes a "new version" of the built site in place (new
// file names for the code, a new version number), reloads like a person who
// pressed "Reload to update", and opens the same file again with "Open
// again" (no file picking): the similar answers must come back in seconds,
// the theme must still be there, and the model must not be downloaded
// again. Last, it deletes each kept part from "What this browser keeps".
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
async function openTestFile({ tickRemember, again = false }) {
  await page.click(again ? '[data-open]' : '#tryTest');
  await page.waitForSelector('#go');
  if (tickRemember) await page.check('#remember');
  else await page.waitForFunction(() => document.querySelector('#remember')?.checked, null, { timeout: 5000 });
  await page.click('#go');
  // Asked once per file: which method? Only the first time. "I'll choose
  // the tools myself", with the computer helping while reading.
  if (await page.locator('[data-method="own"]').isVisible({ timeout: 1500 }).catch(() => false)) {
    await page.click('[data-method="own"]');
    await page.click('[data-setting="help"]');
    await page.check('input[name="help"][value="while"]');
    await page.click('#start');
  }
}

try {
  await page.goto(home);
  await openTestFile({ tickRemember: true });
  await page.waitForSelector('#startNow, .read .quote', { timeout: 60000 });
  if (await page.locator('#startNow').isVisible()) await page.click('#startNow');
  await page.click('[data-tool="similar"]'); // the route starts on Read and code
  await page.waitForSelector('.read .quote');
  await page.fill('#themeName', 'Survives updates');
  await page.click('#newTheme button');
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  check(true, 'first version: file read with Remember ticked, theme made');

  publishNewVersion();
  const modelDownloads = [];
  page.on('request', (r) => { if (/\/model\/(file|runtime)\d*-\d+\.wasm$/.test(r.url())) modelDownloads.push(r.url()); });
  await page.reload();
  await page.waitForSelector('[data-open]:not([hidden])', { timeout: 5000 });
  check(true, 'after the update, the saved file has an Open again button');
  check((await page.textContent('.carryCard')).includes('Copy of the file'), 'the start page lists the kept copy of the file');
  check(!(await page.content()).includes(fs.readdirSync(BUILT).find((n) => n.startsWith('app.') && n.endsWith('.js'))), 'the page now runs the new code files');

  await openTestFile({ tickRemember: false, again: true });
  check(true, 'after the update, Open again opens the file, and Remember is ticked by itself');
  const reopened = Date.now();
  await page.waitForSelector('.read .quote', { timeout: 300000 });
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  const seconds = (Date.now() - reopened) / 1000;
  check(seconds * 1000 < REOPEN_LIMIT_MS, `after the update, similar answers are back in seconds (${seconds.toFixed(1)} s)`);
  check((await page.locator('.chip', { hasText: 'Survives updates' }).count()) >= 1, 'after the update, the theme is still there');

  // The model is kept too: with the remembered answers deleted, reading the
  // file again uses the kept model instead of downloading it.
  await page.goto(home);
  await page.waitForSelector('#modelLine:not([hidden])', { timeout: 5000 });
  check(true, 'the start page lists the kept embedding model with its size');
  await page.click('[data-delete-readings]');
  await page.waitForSelector('#removed:has-text("similar answers")');
  await page.waitForTimeout(300);
  check(await page.locator('[data-part="readings"]').isHidden(), 'the remembered similar answers can be deleted');
  await openTestFile({ tickRemember: true, again: true });
  await page.waitForSelector('#startNow, .read .quote', { timeout: 60000 });
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  check(modelDownloads.length === 0, `the kept embedding model is used, not downloaded again (${modelDownloads.length} parts downloaded)`);

  // People control what is kept: each part can be deleted on its own.
  await page.goto(home);
  await page.waitForSelector('#modelLine:not([hidden])', { timeout: 5000 });
  await page.click('#deleteModel');
  await page.waitForSelector('#removed:has-text("embedding model")');
  check(await page.locator('#modelLine').isHidden(), 'the embedding model can be deleted');
  await page.click('.carryCard .stored summary');
  await page.waitForSelector('[data-delete-file]');
  await page.click('[data-delete-file]');
  await page.waitForSelector('#removed:has-text("copy")');
  await page.waitForTimeout(300);
  check(await page.locator('[data-open]').isHidden(), 'the copy of the file can be deleted; Open again goes away');
  check((await page.locator('.carryCard .parts').count()) === 1, 'the work itself stays until it is removed');
  await page.waitForSelector('[data-no-copy]:not([hidden])', { timeout: 5000 });
  check(true, 'without a copy, the start page says how to carry on, with a Choose the file button');

  // Saved work with remembered answers but no copy (as for files read before
  // copies were kept): opening the file and pressing Read at once, before
  // the box has settled, must keep a copy, so Open again works next time.
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  await page.click('#go');
  await page.waitForSelector('.read .quote', { timeout: 300000 });
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  await page.goto(home);
  await page.waitForSelector('[data-open]:not([hidden])', { timeout: 5000 });
  check(await page.locator('[data-no-copy]').isHidden(), 'after a quick Read, the copy is kept and Open again is back');

  // People choose the language model. The light one is downloaded, read
  // with, kept instead of the full one, and listed by name and size.
  await page.goto(home);
  await page.check('input[name="model"][value="latin"]');
  const lightParts = [];
  page.on('request', (r) => { if (/\/model\/latin\d+-\d+\.wasm$/.test(r.url())) lightParts.push(r.url()); });
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  await page.click('#go');
  await page.waitForSelector('.cards .card', { timeout: 300000 });
  check(lightParts.length > 0, `the light model is downloaded when chosen (${lightParts.length} parts)`);
  await page.goto(home);
  await page.waitForSelector('#modelLine:not([hidden])', { timeout: 5000 });
  const modelLine = await page.textContent('#modelLine');
  check(/light model/.test(modelLine) && /80 MB/.test(modelLine), `only the light model is kept now (${modelLine.replace(/\s+/g, ' ').trim()})`);
  check(await page.isChecked('input[name="model"][value="latin"]'), 'the choice is remembered');
} finally {
  await browser.close();
  server.close();
  fs.rmSync(SITE, { recursive: true, force: true });
}
