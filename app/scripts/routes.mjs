// End-to-end check of every method's route, on the built site, with the
// made-up data: pick the method, walk every step with "Next", code a few
// answers on the first coding step, then open the Project overview and the
// Memos page. Fails on any page error, a step that does not open, an empty
// step, or a page wider than the screen on a phone.
//
//   npm run build && node scripts/routes.mjs
//
// Options (environment):
//   BROWSER=chromium|webkit   (default chromium; CI runs both)
//   SIZES=laptop,phone        (default both)
//   ONLY=qca,ta               (families to walk; default all, plus own tools)
//   MEANING=first|all|none    (wait for similar answers: in the first route
//                              of each size, in every route, or never)
//   SHOTS=folder              (a screenshot of every step)
//   WORD_BUDGET=75            (words in sentences on a step's first screen)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { serveDist } from './lib/serveDist.mjs';
import { FAMILIES, methodById } from '../src/core/methods.js';

// Playwright is installed globally on the test machine, not as a dependency.
const playwright = createRequire(import.meta.url)('playwright');

const BROWSER = process.env.BROWSER || 'chromium';
const SIZES = (process.env.SIZES || 'laptop,phone').split(',');
const ONLY = process.env.ONLY?.split(',');
const MEANING = process.env.MEANING || 'first';
const SHOTS = process.env.SHOTS;
const MEANING_WAIT_MS = 240000;
const MAX_STEPS = 20;
// Design round 23: a step's first screen holds what you act on; explanations
// are under Help. More words than this in sentences fails the check.
const WORD_BUDGET = Number(process.env.WORD_BUDGET ?? 75); // worst step on 6 Dec after the cut: 73
// The short-answer list draws this many rows around the open answer (PR 157).
const MOST_LIST_ROWS = 8 * 2 + 1 + 2;

// Laptop gets the interviews (long answers, one per screen); the phone gets
// the survey table (short answers, coded in a list).
const DEVICES = {
  laptop: { context: { viewport: { width: 1366, height: 768 } }, data: '#tryTest', short: false },
  phone: { context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, data: '#tryTable', short: true },
};

// Every method as the method screen offers it: family, approach, kind.
export function variants() {
  const list = [];
  for (const family of FAMILIES) {
    family.approaches.forEach((approach, k) => {
      const method = methodById(approach.method);
      const kinds = approach.kind || method.kinds.length < 2 ? [approach.kind] : method.kinds.map((x) => x.id);
      for (const kind of kinds) {
        list.push({
          family: family.id,
          approach: family.approaches.length > 1 ? k : null,
          kind: approach.kind ? null : kind,
          label: `${approach.method}/${kind ?? approach.kind ?? method.kinds[0].id}`,
        });
      }
    });
  }
  list.push({ family: 'own', approach: null, kind: null, label: 'own tools' });
  return ONLY ? list.filter((v) => ONLY.includes(v.family)) : list;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function stepState(page) {
  return page.evaluate(() => ({
    at: Number(document.querySelector('.routeStep[aria-current]')?.dataset.step ?? -1),
    next: (() => {
      const steps = [...document.querySelectorAll('.routeStep')];
      const at = steps.findIndex((b) => b.hasAttribute('aria-current'));
      return steps.slice(at + 1).find((b) => b.dataset.number)?.dataset.step ?? null;
    })(),
    name: document.querySelector('#stepName')?.textContent.trim() ?? '',
    of: document.querySelector('#stepOf')?.textContent.trim() ?? '',
    textLength: (document.querySelector('#screen')?.innerText ?? '').length,
    // Design round 23: words in sentences on the first screen, outside
    // buttons, labels, headings and the answers themselves.
    sentenceWords: (() => {
      const CONTROL = 'button,label,select,option,input,textarea,summary,h1,h2,h3,h4,h5,h6,th,legend,a,caption,kbd,.routeStep,.helpPanel';
      const DATA = '.quote,.answer,.famAnswer,.bookAnswer,.deidText,.deidContext,.deidWords,.rowText,.walkAnswer,.pickAnswer,.reportQuote,.list,.cards,.answerList,.kwicLines,table,svg,canvas,[contenteditable]';
      const walker = document.createTreeWalker(document.querySelector('#screen') ?? document.body, NodeFilter.SHOW_TEXT);
      const NORWEGIAN = new Set('og jeg det som ikke på med til har var kan meg vi de av om å fra sammen også når eller seg blir litt mye fikk andre hvordan mellom fordi bare'.split(' '));
      let words = 0;
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest(`${CONTROL},${DATA},.srOnly,[hidden],[aria-hidden=true]`)) continue;
        // Chromium gives text in a closed fold a box; it is not on screen.
        if (el.closest('details:not([open]) > :not(summary)') || el.checkVisibility?.() === false) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const box = [...range.getClientRects()].find((r) => r.width > 0 && r.height > 0);
        if (!box || box.top >= innerHeight || box.bottom <= 0) continue;
        const list = n.textContent.split(/\s+/).filter((w) => /[\p{L}]/u.test(w));
        // Answer text in Norwegian is data, wherever it is drawn.
        const norwegian = list.filter((w) => NORWEGIAN.has(w.toLowerCase().replace(/[^\p{L}]/gu, ''))).length;
        if (/[æøåÆØÅ]/.test(n.textContent) || norwegian >= 2) continue;
        words += list.length;
      }
      return words;
    })(),
    // A phone widens its page to fit wide content, so compare with the screen.
    tooWide: document.documentElement.scrollWidth > Math.min(innerWidth, screen.width) + 1,
    // What sticks out: the innermost element whose content is wider than it.
    widest: (() => {
      const edge = Math.min(innerWidth, screen.width) + 1;
      const out = [...document.querySelectorAll('#screen *')].filter((e) => !e.closest('.route') && e.scrollWidth > e.clientWidth + 1
        && getComputedStyle(e).overflowX === 'visible' && e.getBoundingClientRect().right <= edge && e.scrollWidth > edge - e.getBoundingClientRect().left).pop();
      return out ? `${out.tagName.toLowerCase()}.${[...out.classList].join('.')}` : '';
    })(),
  }));
}

// Codes a few answers on the first coding step, and tries what PRs 148-158
// put there: Apply code on a similar answer, Why these?, a code's close answers,
// and the short-answer list.
async function codeSome(page, device, run, waitForMeaning) {
  const seen = run.seen;
  const field = page.locator('#codeField');
  for (const code of ['working together', 'time', 'own growth']) {
    await field.click();
    await field.fill(code);
    await page.keyboard.press(device.short ? 'Shift+Enter' : 'Enter');
    await sleep(400);
  }
  if (await page.locator('.answerList').count()) {
    seen.add('short-answer list');
    const rows = await page.locator('.answerList > li').count();
    if (rows > MOST_LIST_ROWS) run.problems.push(`the short-answer list draws ${rows} rows (at most ${MOST_LIST_ROWS})`);
    if (await page.locator('[data-whole-list]').count()) seen.add('show the other answers');
  }
  if (waitForMeaning) {
    // Most different is on once the similar answers are ready (list or not).
    const ready = await page.waitForSelector('#mostDifferent:not([disabled])', { timeout: MEANING_WAIT_MS }).catch(() => null);
    if (ready) seen.add('similar answers ready');
    else run.problems.push(`similar answers were not ready within ${MEANING_WAIT_MS / 1000} s`);
  }
  const apply = page.locator('[data-apply]:not([disabled])').first();
  if (await apply.count()) {
    seen.add('Apply code on a similar answer');
    await apply.click();
    await sleep(500);
  }
  const why = page.locator('#whyThese').first();
  if (await why.count()) {
    await why.click();
    await sleep(500);
    // PR 149: the explanation is a section of the Project overview.
    const how = await page.evaluate(() => {
      const section = document.querySelector('.atHome #howReads');
      const top = section?.getBoundingClientRect().top;
      return { open: Boolean(section?.open), inView: top !== undefined && top > -2 && top < innerHeight, top: Math.round(top), y: Math.round(scrollY) };
    });
    if (how.open && how.inView) seen.add('Why these? opens the explanation');
    else run.problems.push(`Why these? ${how.open ? `opened the explanation out of view (${how.top} px down, page scrolled ${how.y} px)` : 'did not open the explanation'}`);
  }
  const chip = page.locator('#answerCodes button').first();
  if (await chip.count()) {
    await chip.click();
    await sleep(300);
    if (await page.locator('#peekClose').count()) {
      seen.add('Find answers close to this code');
      await page.locator('#peekClose').click();
      await sleep(800);
    }
  }
}

async function chooseMethod(page, variant, run) {
  await page.waitForSelector('.methodChoice');
  if ((await page.textContent('.methodChoice')).includes('Your data')) run.seen.add('Your data before the method');
  else run.problems.push('the method screen does not show “Your data”');
  await page.click(`[data-method="${variant.family}"]`);
  if (variant.approach !== null) await page.click(`[data-approach="${variant.approach}"]`);
  // The kinds are in view as soon as the method is picked (design round 21).
  if (variant.kind) await page.click(`[data-kind="${variant.kind}"]`);
  await page.click('#start');
  if (await page.waitForSelector('#startNow', { timeout: 1500 }).catch(() => null)) await page.click('#startNow');
  await page.waitForSelector('#stepHead', { timeout: 30000 });
}

// Opens a step: with Next on a laptop, the row of steps at the bottom of a
// phone, or else from the Project overview.
async function openStep(page, at, useNext) {
  if (useNext && await page.locator('#nextStep').isVisible()) { await page.click('#nextStep'); return; }
  const inRow = page.locator(`.routeStep[data-step="${at}"]`);
  if (await inRow.isVisible()) { await inRow.click(); return; }
  if (!(await page.locator(`[data-home-step="${at}"]`).isVisible())) await page.click('#routeToggle');
  await page.click(`[data-home-step="${at}"]`);
}

async function walkRoute(page, device, run, waitForMeaning, shot) {
  let coded = false;
  for (let i = 0; i < MAX_STEPS; i++) {
    await sleep(600);
    const state = await stepState(page);
    run.steps.push(state.name);
    if (!state.name) run.problems.push(`step ${i + 1} has no name`);
    if (state.textLength < 40) run.problems.push(`“${state.name}” looks empty`);
    if (state.sentenceWords > WORD_BUDGET) run.problems.push(`“${state.name}” has ${state.sentenceWords} words in sentences on its first screen (at most ${WORD_BUDGET}; design round 23: explanations go under Help)`);
    if (state.tooWide) run.problems.push(`“${state.name}” is wider than the screen (${state.widest || 'unknown element'})`);
    await shot(`${i + 1}-${state.name}`);
    if (!coded && await page.locator('#codeField').count()) {
      coded = true;
      await codeSome(page, device, run, waitForMeaning);
      await shot(`${i + 1}-${state.name}-coded`);
      // The code's close answers and Why these? open other places; come back.
      const now = await stepState(page);
      if (now.at !== state.at || await page.locator('.atHome, .offRoute').count()) {
        await openStep(page, state.at, false);
        await sleep(600);
      }
    }
    if (state.next === null) return;
    await openStep(page, state.next, true);
    await page.waitForFunction((was) => document.querySelector('#stepName')?.textContent.trim() !== was, state.name, { timeout: 15000 })
      .catch(() => run.problems.push(`Next on “${state.name}” did not open the next step`));
  }
  run.problems.push(`more than ${MAX_STEPS} steps`);
}

async function overviewAndMemos(page, run, shot) {
  await page.click('#routeToggle');
  await sleep(600);
  const listed = await page.locator('[data-home-step]').count();
  if (!listed) run.problems.push('the Project overview lists no steps');
  else run.seen.add('steps on the Project overview');
  await shot('overview');
  await page.click('#projectMenu');
  await page.click('#memosToggle');
  await sleep(600);
  if (await page.locator('.offRoute').count()) run.seen.add('Memos page');
  else run.problems.push('the Memos page did not open');
  await shot('memos');
}

async function runOne(browser, size, variant, waitForMeaning, origin) {
  const device = DEVICES[size];
  const context = await browser.newContext(device.context);
  const page = await context.newPage();
  const run = { size, label: variant.label, steps: [], problems: [], seen: new Set() };
  page.on('pageerror', (e) => run.problems.push(`page error: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') run.problems.push(`console error: ${m.text()}`); });
  const folder = SHOTS && path.join(SHOTS, BROWSER, size, variant.label.replace(/\W+/g, '-'));
  if (folder) fs.mkdirSync(folder, { recursive: true });
  let shots = 0;
  const shot = async (name) => {
    if (folder) await page.screenshot({ path: path.join(folder, `${String(++shots).padStart(2, '0')}-${name.replace(/\W+/g, '-')}.png`) });
  };
  try {
    await page.goto(origin);
    // A first visit reloads once to use several cores (isolation.js).
    await page.waitForFunction(() => crossOriginIsolated, null, { timeout: 10000 }).catch(() => {});
    await page.click(device.data);
    await page.waitForSelector('#go');
    await page.click('#go');
    await chooseMethod(page, variant, run);
    await walkRoute(page, device, run, waitForMeaning, shot);
    await overviewAndMemos(page, run, shot);
  } catch (error) {
    run.problems.push(`stopped: ${error.message.split('\n')[0]}`);
    await shot('stopped').catch(() => {});
  }
  await context.close();
  return run;
}

async function main() {
  const server = await serveDist();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright[BROWSER].launch();
  const runs = [];
  const seen = new Set();
  for (const size of SIZES) {
    for (const [k, variant] of variants().entries()) {
      const waitForMeaning = MEANING === 'all' || (MEANING === 'first' && k === 0);
      const started = Date.now();
      const run = await runOne(browser, size, variant, waitForMeaning, origin);
      run.seen.forEach((s) => seen.add(`${size}: ${s}`));
      runs.push(run);
      const verdict = run.problems.length ? 'FAIL' : 'ok  ';
      console.log(`${verdict} ${BROWSER} ${size} ${run.label}: ${run.steps.length} steps in ${((Date.now() - started) / 1000).toFixed(0)} s (${run.steps.join(' → ')})`);
      for (const problem of [...new Set(run.problems)]) console.log(`       ${problem}`);
    }
  }
  console.log(`\nSeen: ${[...seen].sort().join('; ')}`);
  await browser.close();
  server.close();
  const failed = runs.filter((r) => r.problems.length).length;
  console.log(`${runs.length - failed} of ${runs.length} routes passed in ${BROWSER}.`);
  process.exitCode = failed ? 1 : 0;
}

await main();
