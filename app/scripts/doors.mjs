// Door inventory (two-week plan story A1, 8 Dec 2026). HiLight lesson
// "do a duplicate-functionality pass": for each thing a person does, the
// app should offer one way (one door), the one that works best.
//
// For every laptop route, on a filled made-up project, this opens every
// step and presses every control once (each name once per route), with the
// project put back before each press. It records the PLACE the press leads
// to: step, open sheet, selected tabs and switches, Read list value, open
// dialog. A press that changes the place is a door. Doors to the same place
// from controls with other names, or from other regions of the screen, are
// candidates for "one job, many doors". Select options are tried too.
//
//   npm run build && node scripts/doors.mjs        (ONLY=, OUT=, MOST=)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serveDist } from './lib/serveDist.mjs';
import { variants } from './routes.mjs';

const playwright = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || '/tmp/doors';
const MOST = Number(process.env.MOST || 60);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.mkdirSync(OUT, { recursive: true });

// Presses that end or replace the project, or leave the app.
const ENDS = /\b(Delete|Start over|Forget|Remove the file|Close the file|Export|Download|Save .*file|Print|Load another file|Choose a file|Open a file|Import)\b/i;

async function setUp(page, variant) {
  await page.getByRole('button', { name: 'Try it with 200 made-up student interviews' }).click();
  await page.waitForSelector('#go', { timeout: 60000 });
  await page.getByLabel(/Remember this file on this computer/).check().catch(() => {});
  await page.getByRole('button', { name: /^(Read the answers|Looks right)$/ }).first().click();
  await page.waitForSelector('.methodChoice');
  await sleep(300);
  const pick = (name, role) => page.getByRole(role, { name }).filter({ visible: true }).first().click();
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await pick(new RegExp(esc(variant.familyName)), 'button');
  if (variant.approachName) await pick(new RegExp(`${esc(variant.approachName)} \\(`), 'radio');
  if (variant.kindName) await pick(new RegExp(`${esc(variant.kindName)}(\\s*Computer suggests [a-z, ]+)?$`), 'radio');
  await sleep(300);
  await page.getByRole('button', { name: /^(Use this method|Start reading)$/ }).click();
  await page.waitForSelector('#stepHead', { timeout: 30000 });
}

async function fillProject(page) {
  const { buildReturning2 } = await import(process.env.STATE || '/mnt/project-files/user-tests/round-15/reentry_state2.mjs').catch(() => ({}));
  if (!buildReturning2) return false;
  await page.getByRole('button', { name: 'Overview' }).filter({ visible: true }).first().click();
  await sleep(800);
  const ids = await page.$$eval('.gridOpen', (bs) => bs.flatMap((b) => b.dataset.ids.split(' ')));
  if (!ids.length) return false;
  const key = await page.evaluate(() => Object.keys(localStorage).find((k) => /^temakart:/.test(k)));
  const method = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).project.history.find((e) => e.about === 'method')?.text ?? '', key);
  const state = buildReturning2({ ids, method: method.replace(/^Chose the method: /, ''), now: Date.now() });
  await page.evaluate(({ k, state }) => {
    const v = JSON.parse(localStorage.getItem(k));
    const keep = v.project.history.filter((e) => e.about === 'method');
    Object.assign(v.project, state, { history: [...keep, ...state.history], firstSample: null });
    v.read = state.readAnswers; v.current = state.currentAnswer;
    localStorage.setItem(k, JSON.stringify(v));
  }, { k: key, state });
  await page.reload();
  await page.waitForSelector('#stepHead, .atHome', { timeout: 30000 });
  const go = page.getByRole('button', { name: /^Continue at / }).filter({ visible: true }).first();
  if (await go.count()) await go.click();
  await page.waitForSelector('#stepHead', { timeout: 30000 });
  return true;
}

const steps = (page) => page.$$eval('.routeStep', (bs) => bs.filter((b) => b.getClientRects().length && b.dataset.label).map((b) => b.dataset.label));

async function openStep(page, label) {
  await page.locator(`.routeStep[data-label="${label}"]`).filter({ visible: true }).first().click();
  await page.waitForFunction((l) => document.querySelector('#stepName')?.textContent.trim() === l, label, { timeout: 15000 }).catch(() => {});
  await sleep(800);
}

// Where the person is: the things a door can change.
const place = (page) => page.evaluate(() => {
  const vis = (e) => e && e.getClientRects().length && !e.closest('[hidden]');
  const txt = (e) => (e?.innerText || e?.getAttribute?.('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
  const step = document.querySelector('#stepName')?.textContent.trim() ?? '';
  const home = document.querySelector('.atHome') ? 'overview' : '';
  const sheet = ['#projectMethod', '#projectHistory', '#projectMemos', '#projectOutputs'].filter((s) => vis(document.querySelector(s))).join(',');
  const help = [...document.querySelectorAll('.helpPanel, [data-help-panel]')].some(vis) ? 'help' : '';
  const tabs = [...document.querySelectorAll('[aria-selected="true"]')].filter((t) => vis(t) && !t.closest('[role=listbox]')).map(txt).join('|');
  const segs = [...document.querySelectorAll('.seg [aria-pressed="true"], .seg .on')].filter(vis).map(txt).join('|');
  const selects = [...document.querySelectorAll('select')].filter(vis).map((s) => `${s.getAttribute('aria-label') || s.id || s.name}=${s.selectedOptions[0]?.text.trim().slice(0, 40)}`).join('|');
  const dialog = [...document.querySelectorAll('dialog[open], [role=dialog]')].filter(vis).map(txt).join('|').slice(0, 60);
  return { step, home, sheet, help, tabs, segs, selects, dialog };
});

// Where on the screen a control sits.
const REGION = `(el) => {
  const pairs = [['#projectMethod,#projectHistory,#projectMemos,#projectOutputs', 'sheet'], ['#routeList,.rail,.railThings,#frameRail', 'step list'],
    ['#projectButtons,#projectBox', 'project buttons'], ['#stepHead', 'step head'], ['#sidePanel,.side', 'side panel'], ['dialog,[role=dialog]', 'dialog']];
  for (const [sel, name] of pairs) if (el.closest(sel)) return name;
  return 'step area';
}`;

const controls = (page) => page.evaluate((regionSrc) => {
  const region = eval(regionSrc);
  const seen = new Map();
  return [...document.querySelectorAll('button, [role=tab], [role=radio], summary, a[href], select')]
    .filter((el) => el.getClientRects().length && !el.disabled && !el.closest('[hidden], [inert]'))
    .filter((el) => el.tagName !== 'A' || (!el.hasAttribute('download') && el.getAttribute('href').startsWith('#')))
    .flatMap((el, i) => {
      el.dataset.doorI = i;
      const where = region(el);
      if (el.tagName === 'SELECT') {
        const label = (el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.id || 'list').trim().slice(0, 40);
        return [...el.options].filter((o) => !o.disabled).map((o) => ({ name: `${label}: ${o.text.trim().slice(0, 50)}`, select: i, value: o.value, where }));
      }
      const name = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const n = seen.get(name) ?? 0;
      seen.set(name, n + 1);
      return [{ name, nth: n, i, where }];
    })
    .filter((c) => c.name);
}, REGION);

// Reload the saved project and stand on the step again, fast.
async function backTo(page, label) {
  await page.reload();
  await page.waitForSelector('#stepHead, .atHome, .carryOn', { timeout: 30000 }).catch(() => {});
  const at = () => page.evaluate(() => document.querySelector('#stepName')?.textContent.trim());
  if (await at() !== label) {
    const go = page.getByRole('button', { name: /^Continue at / }).filter({ visible: true }).first();
    if (await go.count()) await go.click().catch(() => {});
    await page.waitForSelector('#stepHead', { timeout: 8000 }).catch(() => {});
    if (await at() !== label) await openStep(page, label);
  }
  await sleep(400);
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const changed = (a, b) => Object.keys(a).filter((k) => a[k] !== b[k]);

async function main() {
  const server = await serveDist();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.chromium.launch();
  const rows = [];
  for (const variant of variants()) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await context.clock.setFixedTime(new Date('2026-12-01T10:00:00'));
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('filechooser', () => {});
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    const pressedHere = new Set();
    try {
      await page.goto(origin);
      await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 }).catch(() => {});
      await setUp(page, variant);
      if (variant.label !== 'gt/computational') await fillProject(page);
      const labels = await steps(page);
      for (const label of labels) {
        await openStep(page, label);
        const saved = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
        const before = await place(page);
        const list = (await controls(page)).filter((c) => !ENDS.test(c.name));
        for (const c of list.slice(0, MOST)) {
          const seenKey = `${c.where}\t${c.name}`;
          // Record presence on every step; press each control once per route.
          if (pressedHere.has(seenKey)) { rows.push({ route: variant.label, step: label, ...c, kind: 'seen' }); continue; }
          pressedHere.add(seenKey);
          await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of JSON.parse(s)) localStorage.setItem(k, v); }, saved);
          await backTo(page, label);
          if (process.env.TRACE) console.log(`  ${label} | ${c.where} | ${c.name}`);
          const start = await place(page);
          await controls(page);
          const storeBefore = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^temakart:/.test(k))));
          try {
            if (c.select !== undefined) await page.locator(`[data-door-i="${c.select}"]`).first().selectOption(c.value, { timeout: 3000 });
            else {
              const all = page.locator('button, [role=tab], [role=radio], summary, a[href]').filter({ hasText: c.name.slice(0, 40) }).filter({ visible: true });
              const el = page.locator(`[data-door-i="${c.i}"]`).first();
              await (await el.count() ? el : all.nth(c.nth ?? 0)).click({ timeout: 3000 });
            }
          } catch { rows.push({ route: variant.label, step: label, ...c, kind: 'unpressable' }); continue; }
          await sleep(500);
          const after = await place(page);
          const storeAfter = await page.evaluate(() => JSON.stringify(Object.entries(localStorage).filter(([k]) => /^temakart:/.test(k))));
          const moved = changed(start, after);
          const kind = moved.length ? 'door' : storeAfter !== storeBefore ? 'action' : 'in place';
          rows.push({ route: variant.label, step: label, ...c, kind, from: start, to: after, moved });
        }
        // Back to the step as saved, for the next step's opening.
        await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of JSON.parse(s)) localStorage.setItem(k, v); }, saved);
        await page.reload();
        await page.waitForSelector('#stepHead', { timeout: 30000 }).catch(() => {});
        await sleep(500);
      }
      console.log(`${variant.label}: ${rows.filter((r) => r.route === variant.label && r.kind === 'door').length} doors`);
    } catch (error) {
      console.log(`${variant.label}: FAILED ${error.message.split('\n')[0]}`);
    }
    await context.close();
    fs.writeFileSync(path.join(OUT, 'doors.json'), JSON.stringify(rows, null, 1));
  }
  await browser.close();
  server.close();
}

main();
