// Plan C6: keys only on the boards, with data in them. For each board it
// runs axe-core (WCAG 2.1 A and AA), walks every Tab stop (each must be in
// view, not under a sticky bar, and drawn with a focus ring; every control
// must be reachable, alone or inside an arrow-key group), and does the
// board's main job with keys only. Boards: column check trays, Grouping
// and Side by side with a second coder's file, accounts board (number keys
// place an account), Reviewing themes, the Method sheet.
//
//   npm run build && node scripts/boards-keys.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serveDist } from './lib/serveDist.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const XLSX = require('xlsx');
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const SURVEY = new URL('../../test-data/survey-autumn/survey-autumn-test.xlsx', import.meta.url).pathname;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const escapeRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const problems = [];
const report = (board, line) => { console.log(`${board}: ${line}`); };
const fail = (board, line) => { problems.push(`${board}: ${line}`); console.log(`FAIL ${board}: ${line}`); };

async function axe(page, board) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ content: axeSource });
  const found = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations.map((v) => `${v.id} at ${v.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')}`));
  for (const f of found) fail(board, `axe ${f}`);
  if (!found.length) report(board, 'axe clean');
}

// Tab through the stops inside root; covers: sticky parts that may hide a stop.
async function tabWalk(page, board, root, covers = '.setupBar') {
  await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
  await page.locator(root).first().evaluate((el) => { el.setAttribute('tabindex', '-1'); el.focus(); el.removeAttribute('tabindex'); });
  let stops = 0;
  for (let i = 0; i < 400; i += 1) {
    await page.keyboard.press('Tab');
    const s = await page.evaluate(([sel, cover]) => {
      const el = document.activeElement;
      if (!el || !document.querySelector(sel)?.contains(el)) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      const hidden = [...document.querySelectorAll(cover)].some((c) => {
        if (c.contains(el) || !['sticky', 'fixed'].includes(getComputedStyle(c).position)) return false;
        const b = c.getBoundingClientRect();
        return b.height && r.top < b.bottom && r.bottom > b.top && r.left < b.right && r.right > b.left;
      });
      return {
        name: (el.getAttribute('aria-label') || el.textContent || el.placeholder || el.tagName).trim().slice(0, 40),
        seen: r.bottom > 0 && r.top < innerHeight && r.width > 0 && !hidden,
        ring: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none',
      };
    }, [root, covers]);
    if (!s) break;
    stops += 1;
    if (!s.seen) fail(board, `“${s.name}” has focus out of view or under a sticky part`);
    if (!s.ring) fail(board, `“${s.name}” has focus without a ring`);
  }
  const unreached = await page.evaluate((sel) => [...document.querySelector(sel).querySelectorAll('button:not([disabled]), input:not([type=hidden]), select, textarea, a[href]')]
    .filter((el) => el.getClientRects().length && !el.closest('[data-arrows]') && el.tabIndex < 0).map((el) => (el.textContent || el.tagName).trim().slice(0, 40)), root);
  for (const u of unreached) fail(board, `“${u}” cannot be reached with Tab`);
  report(board, `${stops} Tab stops`);
}

const button = (page, name) => page.getByRole('button', { name }).filter({ visible: true }).first();

async function newPage(browser, origin) {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true });
  const page = await context.newPage();
  page.on('pageerror', (e) => fail('page', e.message));
  await page.goto(origin);
  await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 }).catch(() => {});
  return page;
}

async function startMethod(page, family, kind) {
  await button(page, 'Try it with 200 made-up student interviews').click();
  await page.waitForSelector('#go');
  await button(page, 'Read the answers').click();
  await page.waitForSelector('.methodChoice');
  await button(page, new RegExp(escapeRe(family))).click();
  await page.getByRole('radio', { name: new RegExp(escapeRe(kind)) }).first().click();
  await sleep(300);
  await button(page, /^(Use this method|Start reading)$/).click();
  await page.waitForSelector('#stepHead', { timeout: 30000 });
}

async function openStep(page, label) {
  const name = new RegExp(`^(\\d+ )?${escapeRe(label)}$`);
  if (!(await page.getByRole('button', { name }).filter({ visible: true }).count())) await button(page, 'Overview').click();
  await button(page, name).click();
  await sleep(500);
}

async function codeAnswers(page, lists) {
  const field = page.getByRole('combobox', { name: /^Code for / }).filter({ visible: true }).first();
  for (const codes of lists) {
    for (const code of codes) { await field.click(); await field.fill(code); await page.keyboard.press('Enter'); await sleep(250); }
    const next = page.locator('#nextInOrder').filter({ visible: true });
    if (await next.count()) { await next.click(); await sleep(300); }
  }
}

// Keys only: press codes in the chip group, type a name, Enter.
async function groupWithKeys(page, groups) {
  for (const [name, codes] of groups) {
    for (const code of codes) {
      await page.locator('#tabBody button').filter({ hasText: new RegExp(`^${escapeRe(code)}`) }).first().focus();
      await page.keyboard.press('Space');
      await sleep(150);
    }
    await page.locator('#tabBody').getByRole('textbox').filter({ visible: true }).first().focus();
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
    await sleep(500);
  }
}

const CODES = [['working together'], ['time'], ['working together', 'new words'], ['time'], ['own growth'], ['new words'], ['own growth']];

async function columnCheck(browser, origin) {
  const board = 'Column check';
  const page = await newPage(browser, origin);
  await page.setInputFiles('#fileInput', SURVEY);
  await page.waitForSelector('#go', { timeout: 20000 });
  await sleep(500);
  await axe(page, board);
  await tabWalk(page, board, '.columns', '.setupBar, .colTray h2');
  await page.locator('.t-off .colRow .seg button').first().focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await sleep(600);
  const after = await page.evaluate(() => ({ tray: document.activeElement?.closest('.colTray')?.id, live: document.querySelector('#colMoved')?.textContent }));
  if (!after.live) fail(board, 'moving a column with keys said nothing to a screen reader');
  else report(board, `moved with keys: “${after.live}”`);
  await page.context().close();
}

// Grouping, then Side by side with a second coder's file made from one's own.
async function sideBySide(browser, origin, folder) {
  const board = 'Side by side';
  const page = await newPage(browser, origin);
  await startMethod(page, 'Thematic analysis', 'Coding reliability (');
  await openStep(page, 'Preliminary coding');
  await codeAnswers(page, CODES);
  await openStep(page, 'Test the reliability of the codes');
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, 'Export my coding file').click()]);
  const mine = path.join(folder, 'mine.xlsx');
  await download.saveAs(mine);
  const partner = path.join(folder, 'partner.xlsx');
  const book = XLSX.readFile(mine);
  const rows = XLSX.utils.sheet_to_json(book.Sheets.Codebook, { defval: '' });
  const theirs = { 'working together': 'Cooperation', time: 'Costs', 'new words': 'Learning', 'own growth': 'Learning' };
  for (const row of rows) row.Category = theirs[row.Code] ?? '';
  book.Sheets.Codebook = XLSX.utils.json_to_sheet(rows);
  XLSX.writeFile(book, partner);
  await page.locator('#partnerFile').setInputFiles(partner);
  await sleep(1200);
  await openStep(page, 'Themes and counts');
  await groupWithKeys(page, [['Working together', ['working together', 'time']], ['Learning', ['new words', 'own growth']]]);
  await axe(page, 'Grouping');
  await tabWalk(page, 'Grouping', '#tabBody');
  await button(page, 'Side by side').click();
  await sleep(600);
  await axe(page, board);
  await tabWalk(page, board, '#tabBody');
  const before = await page.locator('#sbsCount').innerText();
  await page.locator('.sbsRecord .seg button').first().focus();
  await page.keyboard.press('Enter');
  await sleep(400);
  const after = await page.locator('#sbsCount').innerText();
  if (before === after) fail(board, 'Enter on Kept recorded nothing');
  else report(board, `recorded with keys: “${after.split('.')[0]}”`);
  await page.context().close();
}

async function accounts(browser, origin) {
  const board = 'Accounts board';
  const page = await newPage(browser, origin);
  await startMethod(page, 'Phenomenography', 'Åkerlind 2005');
  await openStep(page, 'Read and code whole answers');
  await codeAnswers(page, CODES);
  await openStep(page, 'Draft categories');
  await groupWithKeys(page, [['Learning as growth', ['own growth', 'new words']], ['Learning as cooperation', ['working together', 'time']]]);
  await openStep(page, 'Test categories against the answers');
  await axe(page, board);
  await tabWalk(page, board, '#tabBody');
  const placed = async () => (await page.locator('#tabBody').innerText()).match(/(\d+) of \d+ students placed/)?.[1];
  const was = await placed();
  await page.locator('[aria-label^="Account of Student"]').first().focus();
  await page.keyboard.press('1');
  await sleep(500);
  const now = await placed();
  if (now === was) fail(board, 'the number key placed no account');
  else report(board, `number key placed an account (${was} → ${now})`);
  const focus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
  if (!/^Account of Student/.test(focus)) fail(board, `after placing, focus is on “${focus}”, not the next account`);
  await page.context().close();
}

async function reviewing(browser, origin) {
  const page = await newPage(browser, origin);
  await startMethod(page, 'Thematic analysis', 'Reflexive (');
  await openStep(page, 'Coding');
  await codeAnswers(page, CODES);
  await openStep(page, 'Generating initial themes');
  await groupWithKeys(page, [['Learning as growth', ['own growth', 'new words']], ['Cost of cooperation', ['working together', 'time']]]);
  await openStep(page, 'Reviewing themes');
  await axe(page, 'Reviewing themes');
  await tabWalk(page, 'Reviewing themes', '#tabBody');
  await button(page, /^Method$/).click();
  await sleep(700);
  await axe(page, 'Method sheet');
  await tabWalk(page, 'Method sheet', '#projectMethod', '.sheetClose');
  await page.context().close();
}

const server = await serveDist();
const origin = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch();
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'boards-'));
for (const run of [columnCheck, (b, o) => sideBySide(b, o, folder), accounts, reviewing]) {
  try { await run(browser, origin); } catch (error) { fail(run.name || 'board', `stopped: ${error.message.split('\n')[0]}`); }
}
await browser.close();
server.close();
console.log(`\n${problems.length ? `${problems.length} problems` : 'Every board: axe clean, every stop seen and ringed, main job done with keys.'}`);
process.exitCode = problems.length ? 1 : 0;
