// Stillness sweep (8 Dec 2026, Ane: after Fits / Doesn't fit in Pattern
// confirmation the line above the answer vanished and the answer jumped
// 150 px up). The principle: nothing on the screen moves unless the person
// moved it. A press changes the thing pressed and shows its result where
// the person is looking; everything else stays where it was.
//
// Sources: visual stability (Cumulative Layout Shift, web.dev); the gulf
// of evaluation (Norman); object constancy and spatial memory; HiLight's
// rules "don't let things move under people's eyes" and "a button just
// pressed stays exactly under the finger" (design-lessons-hilight.md).
//
// For every laptop route, on a project with real-scale made-up work in
// it, this opens every step and presses every control in the step's own
// area, one at a time, with a real pointer. Before each press the saved
// project is put back, so presses do not add up. After each press it
// measures:
//   pressed   how far the pressed control moved (or that it went away)
//   moved     the largest move of a block of text that is the same before
//             and after (an answer, a heading, a line), in view before
//   above     height of text that appeared or went away above the pointer
//   scroll    how far the page scrolled by itself
//   focus     where focus went, measured from the pointer
//
//   npm run build && node scripts/stillness.mjs
//
// Options (environment): ONLY (as routes.mjs), OUT=folder for result.json
// and pictures of the worst presses, MOST=presses per step (default 30).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serveDist } from './lib/serveDist.mjs';
import { variants } from './routes.mjs';
import { STILL_PX, MOVED_PX, measureStill } from './lib/stillness.mjs';

const playwright = createRequire(import.meta.url)('playwright');
const OUT = process.env.OUT || '/tmp/stillness';
const MOST = Number(process.env.MOST || 30);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.mkdirSync(OUT, { recursive: true });

// Controls that leave the step, end the project, or open a file chooser:
// their result is another place, judged by where focus lands, not here.
const LEAVES = /^(Next:|Overview$|Method$|Memos|Audit trail$|Draft and exports$|Continue at|Load another file|Choose a file|Open a file|Import|Start round|Code the remaining answers)/;
const ENDS = /\b(Delete|Start over|Forget|Remove the file|Close the file|Export|Download|Save .*file|Print)\b/i;

async function setUp(page, variant) {
  await page.getByRole('button', { name: 'Try it with 200 made-up student interviews' }).click();
  await page.waitForSelector('#go', { timeout: 60000 });
  // Kept in the browser, the similar answers survive the reload before each press.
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

// A returning project, made up (codes, categories, memos), as round 15's
// walk used: screens show what they show after real work, not empty.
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

// Computational grounded theory: wait for the similar answers, find the
// clusters, name the first one, so Pattern confirmation has a pattern.
async function findClusters(page) {
  await openStep(page, 'Pattern detection');
  const find = page.getByRole('button', { name: /^Find / }).filter({ visible: true }).first();
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Find /.test(b.innerText.trim()) && b.getClientRects().length && !b.disabled), null, { timeout: 600000 });
  await find.click();
  await page.getByRole('button', { name: /^Name it$/ }).filter({ visible: true }).first().waitFor({ timeout: 600000 });
  const field = page.getByLabel('Name this pattern').filter({ visible: true }).first();
  await field.fill('Language clash');
  await page.getByRole('button', { name: /^Name it$/ }).filter({ visible: true }).first().click();
  await sleep(900);
  // Read the pattern and code two answers, so it becomes a category.
  await openStep(page, 'Pattern refinement');
  const read = page.getByRole('combobox', { name: /Read/ }).filter({ visible: true }).first();
  const option = (await read.locator('option').allInnerTexts()).find((t) => /Language clash/.test(t));
  if (option) await read.selectOption({ label: option });
  await sleep(1000);
  for (const code of ['words differ between fields', 'explaining my field']) {
    const field = page.locator('#codeField').filter({ visible: true }).first();
    await field.fill(code);
    await page.keyboard.press('Enter');
    await sleep(400);
    await page.getByRole('button', { name: /^Next answer/ }).filter({ visible: true }).first().click().catch(() => {});
    await sleep(500);
  }
}

const steps = (page) => page.$$eval('.routeStep', (bs) => bs.filter((b) => b.getClientRects().length && b.dataset.label).map((b) => b.dataset.label));

async function openStep(page, label) {
  await page.locator(`.routeStep[data-label="${label}"]`).filter({ visible: true }).first().click();
  await page.waitForFunction((l) => document.querySelector('#stepName')?.textContent.trim() === l, label, { timeout: 15000 }).catch(() => {});
  await sleep(900);
}

// The controls a person can press in the step's own area, by their words.
// Each is marked data-still-i, so it can be found again after a reload.
const controls = (page) => page.evaluate(() => {
  const area = document.querySelector('#screen') ?? document.body;
  const seen = new Map();
  return [...area.querySelectorAll('button, [role=tab], [role=radio], summary, a[href]')]
    .filter((el) => el.getClientRects().length && !el.disabled && !el.closest('.route, [hidden], [inert]'))
    .filter((el) => el.tagName !== 'A' || (!el.hasAttribute('download') && el.getAttribute('href').startsWith('#')))
    .map((el, i) => {
      el.dataset.stillI = i;
      const name = (el.innerText || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const n = seen.get(name) ?? 0;
      seen.set(name, n + 1);
      return { name, nth: n, i };
    })
    .filter((c) => c.name);
});

async function main() {
  const server = await serveDist();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.chromium.launch();
  const done = new Set();
  const results = [];
  let pictures = 0;
  for (const variant of variants()) {
    const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
    await context.clock.setFixedTime(new Date('2026-12-01T10:00:00'));
    const page = await context.newPage();
    // TRACE=1: every scroll of the window is logged with the code that caused it.
    if (process.env.TRACE) {
      await page.addInitScript(() => {
        let last = 0;
        addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - last) > 40) console.log(`SCROLL ${last} -> ${y} ${new Error().stack.split('\n').slice(2, 6).join(' | ')}`); last = y; }, true);
        for (const [proto, name] of [[Element.prototype, 'scrollIntoView'], [HTMLElement.prototype, 'focus'], [window, 'scrollTo'], [Element.prototype, 'scrollTo']]) {
          const orig = proto[name];
          proto[name] = function (...args) { console.log(`CALL ${name} ${this?.className ?? ''} ${JSON.stringify(args)} ${new Error().stack.split('\n').slice(2, 5).join(' | ')}`); return orig.apply(this, args); };
        }
      });
      page.on('console', (m) => { if (/^(SCROLL|CALL)/.test(m.text())) console.log(m.text()); });
    }
    page.setDefaultTimeout(8000);
    page.on('filechooser', () => {});
    page.on('dialog', (d) => d.dismiss().catch(() => {}));
    try {
      await page.goto(origin);
      await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 }).catch(() => {});
      await setUp(page, variant);
      // Nelson's route needs found and named clusters; others a filled project.
      if (variant.label === 'gt/computational') await findClusters(page);
      else await fillProject(page);
      // STEP=regex and CONTROL=regex narrow a sweep to what is being fixed.
      const labels = (await steps(page)).filter((l) => !process.env.STEP || new RegExp(process.env.STEP).test(l));
      if (!labels.length) await page.screenshot({ path: path.join(OUT, `nosteps-${variant.label.replace(/\W+/g, "-")}.png`) });
      for (const label of labels) {
        await openStep(page, label);
        if (process.env.ARRIVE) await page.screenshot({ path: path.join(OUT, `arrive-${variant.label.replace(/\W+/g, '-')}-${label.replace(/\W+/g, '-')}.png`) });
        const saved = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
        const list = (await controls(page)).filter((c) => !LEAVES.test(c.name) && !ENDS.test(c.name) && (!process.env.CONTROL || new RegExp(process.env.CONTROL).test(c.name))).slice(0, MOST);
        list.push(...(await page.locator('#codeField').filter({ visible: true }).count() ? [{ name: 'Enter in the code field', nth: 0, key: 'Enter' }] : []));
        for (const c of list) {
          const id = `${label}\t${c.name}\t${c.nth}`;
          if (done.has(id)) continue;
          done.add(id);
          // Put the project back as it was on arrival at the step.
          if (!page.url().startsWith(origin)) await page.goto(origin);
          await page.evaluate((s) => { localStorage.clear(); for (const [k, v] of JSON.parse(s)) localStorage.setItem(k, v); }, saved);
          await page.reload();
          await page.waitForFunction((l) => document.querySelector('#stepName')?.textContent.trim() === l, label, { timeout: 15000 }).catch(() => {});
          await sleep(700);
          if (c.key) {
            const field = page.locator('#codeField').filter({ visible: true }).first();
            if (!(await field.count())) continue;
            await field.fill('stillness check');
          }
          const again = c.key ? null : (await controls(page)).find((x) => x.name === c.name && x.nth === c.nth);
          if (!c.key && !again) continue;
          const target = c.key ? page.locator('#codeField').filter({ visible: true }).first() : page.locator(`[data-still-i="${again.i}"]`);
          if (!(await target.count())) continue;
          if (process.env.VERBOSE) console.log(`press ${variant.label} · ${label} · ${c.name}`);
          // A press that opens something the browser waits on (a file, a
          // download) must not stop the sweep.
          const r = await Promise.race([measureStill(page, target, { wait: 800, key: c.key }), sleep(30000).then(() => { throw new Error('no answer in 30 s'); })]).catch((e) => ({ error: e.message.split('\n')[0] }));
          r.route = variant.label; r.step = label; r.control = c.name;
          if (await page.evaluate(() => document.querySelector('#stepName')?.textContent.trim()) !== label) r.left = true;
          const bad = !r.left && !r.error && (r.pressed > STILL_PX || r.moved?.px > MOVED_PX || r.pushed?.px > MOVED_PX || r.above > MOVED_PX || Math.abs(r.scroll) > MOVED_PX);
          if (bad && pictures < 120) {
            r.picture = `${String(++pictures).padStart(3, '0')}.png`;
            await page.screenshot({ path: path.join(OUT, r.picture) });
          }
          results.push(r);
          if (bad) console.log(`JUMP ${variant.label} · ${label} · “${c.name}”: pressed ${r.pressed ?? 'gone'} px, moved ${r.moved?.px ?? 0} px (${r.moved?.text ?? ''}), pushed ${r.pushed?.px ?? 0} px, above ${r.above} px, scroll ${r.scroll} px, focus ${r.focus?.what ?? ''} ${r.focus?.d ?? ''} px`);
        }
      }
      console.log(`done ${variant.label}`);
    } catch (error) {
      console.log(`stopped ${variant.label}: ${error.message.split('\n')[0]}`);
    }
    await context.close();
  }
  fs.writeFileSync(path.join(OUT, 'result.json'), JSON.stringify(results, null, 1));
  const jumps = results.filter((r) => !r.left && !r.error && (r.pressed > STILL_PX || r.moved?.px > MOVED_PX || r.pushed?.px > MOVED_PX || r.above > MOVED_PX || Math.abs(r.scroll) > MOVED_PX));
  console.log(`\n${results.length} presses, ${jumps.length} with something moving that the person did not move.`);
  await browser.close();
  server.close();
}

await main();
