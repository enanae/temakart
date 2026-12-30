// Checks that a person's work survives an update of the app (Ane,
// 2026-12-03: "it should be persistent across app versions"). Two updates:
//
//   from version 1.0   a project saved by version 1.0 itself
//                      (test-data/saved-by-version-1.0.json, made-up data)
//                      is opened in this build
//   to the next one    the built site is published again in place, with new
//                      names for its code files, and the project is opened
//                      from the start page without choosing the file
//
// After each, everything the person made must be there: on the screen, and
// in what the app saves once they have written something new. The similar
// answers must be back within seconds, with nothing downloaded again.
//
//   npm run build && node scripts/update-check.mjs
//   BREAK=place  the next version looks for saved work under another name
//   BREAK=codes  the next version does not read the codes it saved
// Each BREAK must make the check fail; run them after changing this file.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { DIST, serveDist } from './lib/serveDist.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');

const DATA = new URL('../../test-data/', import.meta.url).pathname;
const INTERVIEWS = path.join(DATA, 'studentintervjuer_tverrfaglighet.xlsx');
const FROM_1_0 = JSON.parse(fs.readFileSync(path.join(DATA, 'saved-by-version-1.0.json'), 'utf8'));
const SAVED_KEY = Object.keys(FROM_1_0).find((key) => key.startsWith('temakart:'));
const REOPEN_LIMIT_MS = 15000;
const READ_LIMIT_MS = 600000;
const NEW_MEMO = 'Written after the update.';

// What stands for the app's own words in its bundled code.
const BREAKS = {
  place: [/(["'`])temakart:\1/g, '$1temakart-work:$1'],
  codes: [/(["'`]?)codes\1\s*:\s*this\.codes\.toJSON\(\)/g, 'codes:{}'],
};

const check = (ok, message) => { if (!ok) throw new Error(`Not so: ${message}`); console.log(`ok  ${message}`); };

// Publishes a new version: every code file gets a new name (as a real
// change would give it), and version.json a new id.
function publishNextVersion(site) {
  const renames = fs.readdirSync(site)
    .filter((name) => /^(app|model-worker)\.[0-9a-f]{10}\.(js|css)$/.test(name))
    .map((name) => [name, name.replace(/\.[0-9a-f]{10}\./, '.0000000002.')]);
  for (const [from, to] of renames) fs.renameSync(path.join(site, from), path.join(site, to));
  for (const file of ['index.html', 'page.html', ...renames.map(([, to]) => to)]) {
    let text = fs.readFileSync(path.join(site, file), 'utf8');
    for (const [from, to] of renames) text = text.replaceAll(from, to);
    fs.writeFileSync(path.join(site, file), text);
  }
  if (process.env.BREAK) breakOnPurpose(site, process.env.BREAK);
  fs.writeFileSync(path.join(site, 'version.json'), JSON.stringify({ id: 'next-version', date: new Date().toISOString() }));
}

function breakOnPurpose(site, how) {
  const [found, instead] = BREAKS[how];
  const file = path.join(site, fs.readdirSync(site).find((name) => /^app\..*\.js$/.test(name)));
  const text = fs.readFileSync(file, 'utf8');
  if (text.search(found) < 0) throw new Error(`BREAK=${how} found nothing to break`);
  fs.writeFileSync(file, text.replace(found, instead));
}

// What the person made, one line each, from saved work of any version.
function madeIn({ project }) {
  const lines = new Set();
  const say = (kind, ...facts) => lines.add(`${kind}: ${JSON.stringify(facts)}`);
  for (const [id, codes] of Object.entries(project.codes)) for (const code of codes) say('code on an answer', id, code);
  for (const [code, card] of Object.entries(project.codeCards)) say('definition', code, card.definition, card.rule);
  for (const c of project.categories.categories) say('category', c.id, c.name, c.codes, c.difference, c.parent ?? null, c.analysis ?? null);
  for (const memo of project.memos.memos) say('memo', memo.at, memo.about, memo.text);
  for (const quote of project.quotes.quotes) say('quote', quote.id, quote.answerId, quote.from, quote.to);
  for (const r of project.relations.relations) say('relation', r.from, r.words, r.to);
  if (project.relations.core) say('core category', project.relations.core);
  for (const [category, mark] of Object.entries(project.saturated)) say('saturated', category, mark);
  for (const entry of project.history) say('audit trail', entry.at, entry.text);
  for (const id of project.readAnswers) say('answer read', id);
  return lines;
}
const BEFORE = madeIn(JSON.parse(FROM_1_0[SAVED_KEY]));

const savedNow = async (page) => JSON.parse(await page.evaluate((key) => localStorage.getItem(key), SAVED_KEY));

// Writes a memo, so that the app saves the project in its own way, then
// compares what it saved with what version 1.0 had.
async function allThere(page, version) {
  await page.getByRole('button', { name: /^Memos/ }).filter({ visible: true }).first().click();
  const box = page.locator('.memoWrite').filter({ visible: true });
  await box.locator('textarea').fill(`${NEW_MEMO} ${version}`);
  await box.getByRole('button', { name: /^Save/ }).click();
  await page.waitForFunction(({ key, text }) => localStorage.getItem(key)?.includes(text), { key: SAVED_KEY, text: `${NEW_MEMO} ${version}` }, { timeout: 5000 });
  const now = madeIn(await savedNow(page));
  const lost = [...BEFORE].filter((line) => !now.has(line));
  for (const line of lost.slice(0, 5)) console.log(`      lost ${line}`);
  check(!lost.length, `${version}: all ${BEFORE.size} things made in version 1.0 are saved again (${lost.length} lost)`);
}

async function shown(page, version) {
  await page.getByRole('button', { name: 'Overview' }).filter({ visible: true }).first().click().catch(() => {});
  await page.waitForSelector('.atHome', { timeout: 10000 });
  const text = await page.locator('main').innerText();
  check(/620 coded,(?: \d+ without a code,)? 91 codes/.test(text), `${version}: the Overview counts the 620 coded answers and the 91 codes`);
  await page.getByRole('button', { name: /Report/ }).filter({ visible: true }).first().click();
  const go = page.locator('#nextWarnGo').filter({ visible: true });
  if (await go.waitFor({ timeout: 1000 }).then(() => true, () => false)) await go.click();
  await page.getByRole('button', { name: 'Read all categories', exact: true }).filter({ visible: true }).first().click();
  await page.waitForFunction(() => [...document.querySelectorAll('textarea')].some((t) => /first obstacle/.test(t.value)), null, { timeout: 10000 });
  check(true, `${version}: the Report shows the analysis that was written`);
}

const similarReady = (page, limit) => page.waitForFunction(() => {
  const running = document.querySelector('.computerMeter');
  return !running || !running.getClientRects().length;
}, null, { timeout: limit });

const site = fs.mkdtempSync(path.join(fs.realpathSync(path.dirname(DIST)), '.update-check-'));
fs.cpSync(DIST, site, { recursive: true });
const server = await serveDist(site);
const home = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));

try {
  await page.goto(home);
  await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 }).catch(() => {});
  await page.evaluate((saved) => { for (const [key, value] of Object.entries(saved)) localStorage.setItem(key, value); }, FROM_1_0);
  await page.reload();
  await page.waitForSelector('.carryCard');
  check(/Grounded theory, Straussian/.test(await page.locator('.carryCard').innerText()), 'this version: the start page lists the project saved by version 1.0');
  await page.setInputFiles('#fileInput', INTERVIEWS);
  await page.waitForSelector('#go');
  await page.getByLabel('Remember this file on this computer').check();
  await page.click('#go');
  await page.waitForSelector('.atHome', { timeout: 30000 });
  await shown(page, 'this version');
  await allThere(page, 'this version');
  await page.waitForSelector('.computerMeter', { timeout: 20000 }).catch(() => {});
  await similarReady(page, READ_LIMIT_MS);
  check(true, 'this version: the similar answers are found and remembered');

  const oldCode = fs.readdirSync(site).find((name) => /^app\..*\.js$/.test(name));
  publishNextVersion(site);
  const downloads = [];
  page.on('request', (r) => { if (/\/model\/.*\.wasm$/.test(r.url())) downloads.push(r.url()); });
  await page.goto('about:blank');
  await page.goto(home);
  check(!(await page.content()).includes(oldCode), 'next version: the page runs the new code files');
  await page.waitForSelector('.carryCard, #stepHead, .atHome', { timeout: 10000 }).catch(() => { throw new Error('Not so: next version: the start page lists the project'); });
  const open = page.getByRole('button', { name: 'Open the project' });
  if (await open.count()) await open.click();
  const opened = Date.now();
  await page.waitForSelector('#stepHead, .atHome', { timeout: 10000 });
  check(true, 'next version: the project opens without choosing the file');
  await similarReady(page, REOPEN_LIMIT_MS);
  check(true, `next version: the similar answers are back after ${((Date.now() - opened) / 1000).toFixed(1)} s`);
  await shown(page, 'next version');
  await allThere(page, 'next version');
  check(!downloads.length, `next version: the embedding model is not downloaded again (${downloads.length} parts)`);
  check(!errors.length, `no page errors (${errors.join('; ') || 'none'})`);
} finally {
  await browser.close();
  server.close();
  fs.rmSync(site, { recursive: true, force: true });
}
