// End-to-end check of every method's route, on the built site, with the
// made-up data: pick the method, walk every step with "Next", code a few
// answers on the first coding step, then open the Project overview and the
// Memos page. Fails on any page error, a step that does not open, an empty
// step, or a page wider than the screen on a phone. Ends with the
// browser's Back from the Memos page.
//
// It presses what a person would press: a control on the screen, found by
// the words on it, never by a name in the code. A control that is hidden
// or has no visible words cannot be pressed, and the route fails there.
//
// It also counts, on every screen it opens, the words, the things to press
// and the closed folds (lib/screenLoad.mjs), and lists the screens over
// their limits. Over a limit is a warning, unless LIMITS=fail.
//
//   npm run build && node scripts/routes.mjs
//
// Options (environment):
//   BROWSER=chromium|webkit   (default chromium; CI runs both)
//   SIZES=laptop,laptopShort,laptopSurvey,phone  (default laptop,
//                              laptopShort and phone; laptopShort is the
//                              survey table on a laptop, laptopSurvey the
//                              survey export twin, opened from the file picker)
//   ONLY=qca,ta/reflexive     (families, or single methods as method/kind,
//                              to walk; default all, plus own tools)
//   PART=1/2                  (every second method, from the first; 2/2 the
//                              others; so two jobs share the walk)
//   MEANING=first|all|none    (wait for similar answers: in the first route
//                              of each size, in every route, or never)
//   SHOTS=folder              (a screenshot of every screen it counts; the
//                              clock is fixed, so the first sample and every
//                              date are the same in every run, and the parts
//                              that change on their own, such as the
//                              computer's meter, are listed beside each
//                              picture, so the screenshot library at
//                              /mnt/project-files/user-tests/screens/ can
//                              tell a changed screen from a moving meter)
//   LIMITS=warn|fail|fail:laptop  (screens over their limits: warn, the
//                              default, or fail the check; fail:laptop fails
//                              only for those sizes and warns for the rest,
//                              as phone and iPad are parked since 7 Dec)
//   ORIGIN=http://127.0.0.1:8765  (walk a site already served, such as the
//                              offline copy's serve.py, instead of dist)
//   OUTSIDE=block             (plan C3: every request to another computer
//                              fails, through a proxy that is not there, and
//                              is listed; any such request fails the check)
//   AXE=1                     (plan C6: run axe-core, WCAG 2.1 A and AA rules,
//                              on every screen it counts; a violation fails
//                              the route)
//   WORD_BUDGET=75            (words in sentences on a step's first screen)
//   FILLED=1                  (backlog 2.5: on a laptop, after each route,
//                              fill the project with a returning project at
//                              real size, made up (about 650 answers coded
//                              with codes that fit them, over 100 codes,
//                              categories, memos; lib/returning.mjs), and open
//                              every step again with the same checks, so
//                              layouts are tested at the size real work has;
//                              plan 4: twice, a project that skips steps and
//                              one done in the method's order)
//   HANDS=folder              (plan 2, C1: the mouse and keys measures of
//                              the coding screen, lib/ergonomics.mjs, are
//                              always printed as warnings; with HANDS they
//                              are also saved as hands-<browser>.json there)
//   KEYS=1                    (plan 2, C7: on a laptop, every frequent job
//                              on the coding screen done with keys alone,
//                              lib/keysOnly.mjs; a job that fails is a
//                              problem; with HANDS, saved as keys-*.json)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { serveDist } from './lib/serveDist.mjs';
import { countScreen, overLimits, LIMITS as SCREEN_LIMITS, FRAME, FRAME_LIMITS, MOST_PRESSES_TO_FIRST_CODE } from './lib/screenLoad.mjs';
import { FAMILIES, OWN, methodById } from '../src/core/methods.js';
import { layoutProblems } from './lib/benchCheck.mjs';
import { codesFor } from './lib/madeUpCodes.mjs';
import { measureStill, STILL_PX, MOVED_PX } from './lib/stillness.mjs';
import { measureCodingScreen, jobLine, SMALLEST, FREQUENT_SMALLEST } from './lib/ergonomics.mjs';
import { keysOnlyPass, keysLine } from './lib/keysOnly.mjs';
import { OneNumber } from './lib/oneNumber.mjs';
import { fillReturning, asksFirst, RETURNING, INTERVIEWS } from './lib/returning.mjs';
import { COMPUTER_DID } from '../src/core/computerHelp.js';

// Playwright is installed globally on the test machine, not as a dependency.
const playwright = createRequire(import.meta.url)('playwright');

const BROWSER = process.env.BROWSER || 'chromium';
const SIZES = (process.env.SIZES || 'laptop,laptopShort,phone').split(',');
const ONLY = process.env.ONLY?.split(',');
const [PART, PARTS] = (process.env.PART || '1/1').split('/').map(Number);
const MEANING = process.env.MEANING || 'first';
const SHOTS = process.env.SHOTS;
const LIMITS_FAIL = /^fail(:|$)/.test(process.env.LIMITS ?? '');
const FAIL_SIZES = process.env.LIMITS?.startsWith('fail:') ? process.env.LIMITS.slice(5).split(',') : null; // null: every size
// Six-week plan week 3: real-size screens (FILLED=1, "Filled: …") fail
// like the rest. What put them over was the app's own words repeated per
// row ("(no summary yet)", "added from the answers") and the person's data
// counted as words to read; their data now carries data-own (screenLoad).
// "laptop" in LIMITS=fail:laptop covers every laptop size (the survey
// table and the survey export are read on a laptop too).
const failsFor = (size) => LIMITS_FAIL && (!FAIL_SIZES || FAIL_SIZES.some((s) => size === s || (s === 'laptop' && size.startsWith('laptop'))));
// Plan 4, week 1 (15 Dec): with returning projects a person could have,
// the first full walk put 14 real-size laptop screens over their limits and
// pushed the answer's codes up to 41 px below a 768 px window. Week 3 of
// plan 4 owned them and emptied both lists: the person's own answers and
// code names count as their data (data-own), present-or-absent codes share
// one frequency table, and the codes' slot holds two rows. Put a name back
// only with a reason and an owner.
const KNOWN_OVER = new Set();
const knownOver = (screen) => /^Filled/.test(screen) && KNOWN_OVER.has(screen.replace(/^Filled(, steps skipped)?: /, ''));
const KNOWN_PROBLEMS = [];
const knownProblem = (text) => KNOWN_PROBLEMS.some((re) => re.test(text));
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
  laptop: {
    context: { viewport: { width: 1366, height: 768 } },
    data: 'Try it with 200 made-up student interviews', check: 'Columns check', looksRight: 'Read the answers', short: false,
  },
  // 14 Dec: short survey answers on a laptop, where Familiarisation reads
  // in clusters, and Help is checked as on the laptop.
  laptopShort: {
    context: { viewport: { width: 1366, height: 768 } },
    data: 'Try it with a made-up survey table', check: 'Table check', looksRight: 'Looks right', short: true, helpToo: true,
    madeUp: new URL('../../test-data/cross-tab/cross-tab-test.xlsx', import.meta.url).pathname,
  },
  // Week 3 of the six-week plan: the made-up twin of a real survey export
  // (test-data/survey-autumn: one row per respondent, two open questions, 36
  // rating scales), opened through the file picker as a person would, so
  // that this layout is walked and filled at its real size too.
  laptopSurvey: {
    context: { viewport: { width: 1366, height: 768 } },
    file: new URL('../../test-data/survey-autumn/survey-autumn-test.xlsx', import.meta.url).pathname,
    check: 'Columns check', looksRight: 'Read the answers', short: true, helpToo: true,
  },
  phone: {
    context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    data: 'Try it with a made-up survey table', check: 'Table check', looksRight: 'Looks right', short: true,
  },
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
          familyName: family.name,
          approachName: family.approaches.length > 1 ? approach.name : null,
          kindName: approach.kind || !kind ? null : method.kinds.find((x) => x.id === kind).cite,
          label: `${approach.method}/${kind ?? approach.kind ?? method.kinds[0].id}`,
        });
      }
    });
  }
  list.push({ family: OWN.id, familyName: 'For any other method', approachName: null, kindName: null, label: 'own tools' });
  const asked = ONLY ? list.filter((v) => ONLY.includes(v.family) || ONLY.includes(v.label)) : list;
  return asked.filter((_, k) => k % PARTS === PART - 1);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A kind's name ends with its source, then (round 13) when the computer suggests, in words.
// Design round A3: a procedure card reads its source, when the computer helps, then "Written for: …".
const endsWith = (text) => new RegExp(`${escapeRe(text)}(\\s*·?\\s*Computer suggests [a-z, ]+)?(\\s*Written for: [^]*?)?$`);
const contains = (text) => new RegExp(escapeRe(text));
// A step's button reads "3 Codebook": its number, then its name. A screen
// reader hears whose it is after the name, where a sighted person sees the logo.
const stepButton = (label) => new RegExp(`^(\\d+ )?${escapeRe(label)}(\\s*, added by temakart)?$`);

// Presses what a person would press: a control on the screen, found by its
// visible words (its accessible name, which is its visible text here).
function onScreen(page, name, role = 'button') {
  return page.getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
}
// Mayring's codes are categories (version 1.3).
const CLOSE_ANSWERS = /^Find answers close to this (code|category)$/;

async function press(page, run, name, role = 'button') {
  const target = onScreen(page, name, role);
  // A menu can take a moment to open.
  if (!(await target.waitFor({ timeout: 3000 }).then(() => true, () => false))) throw new Error(`nothing on the screen is labelled “${name instanceof RegExp ? name.source : name}”`);
  if (!run.coded) run.pressesToFirstCode += 1;
  await target.click();
}

// Counts what the screen asks of a person, as it opens (and takes its picture).
const AXE = process.env.AXE === '1';
const axeSource = AXE ? fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8') : '';

// Plan C6: axe-core on the screen as it stands, WCAG 2.1 A and AA.
async function axeScreen(page, run, screen) {
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ content: axeSource });
  const found = await page.evaluate(async () => {
    const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
    return result.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
  });
  for (const v of found) run.problems.push(`${screen}: axe ${v.id} (${v.impact}) at ${v.nodes.join(', ')}`);
}

async function measure(page, run, screen) {
  const { frame, ...counts } = await page.evaluate(countScreen);
  run.screens.push({ screen, counts }, { screen: FRAME, counts: frame });
  // Plan 4 week 3: the frame is counted on every screen but reported as
  // one row; when it is over, say on which screen and what it held.
  const frameLimit = FRAME_LIMITS[run.size.startsWith('laptop') ? 'laptop' : 'phone']?.wordsInView ?? Infinity;
  if (frame.wordsInView > frameLimit) {
    const text = await page.evaluate(() => [...document.querySelectorAll('.top, .foot, #stepHead, #routeList')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()).join(' | '));
    console.log(`frame over on ${run.size} ${run.label}, “${screen}”: ${frame.wordsInView} words in view: ${text}`);
  }
  // WORDS_WHERE=1 (plan 4 week 3): on a screen over 500 words on the page,
  // print where the words are (the parts with the most), to find the cause.
  if (process.env.WORDS_WHERE && counts.words > 500) {
    const parts = await page.evaluate(() => {
      const by = new Map();
      const walker = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || !el.getClientRects().length || el.closest('script,style,.srOnly,[aria-hidden="true"],[hidden],details:not([open]) > :not(summary),textarea,[data-own],#routeList,.top')) continue;
        const w = n.textContent.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length;
        const box = el.closest('li, section, details, table, [id]');
        const key = box ? `${box.tagName.toLowerCase()}${box.id ? `#${box.id}` : ''}.${[...box.classList].join('.')} “${(box.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)}”` : 'body';
        by.set(key, (by.get(key) ?? 0) + w);
      }
      return [...by].sort((a, b) => b[1] - a[1]).slice(0, 6);
    });
    console.log(`       words on “${screen}”: ${parts.map(([k, w]) => `${w} in ${k}`).join(' | ')}`);
  }
  if (AXE) await axeScreen(page, run, screen);
  // design round 37: a full fill means "your next move", so at most one shows.
  await page.waitForTimeout(50); // ui/mainMove.js settles once per frame
  const mains = await page.evaluate(() => [...document.querySelectorAll('.btn.main')].filter((el) => el.getClientRects().length).map((el) => el.textContent.trim()));
  if (mains.length > 1) run.problems.push(`${screen}: ${mains.length} main moves (${mains.join(', ')}); one full fill per view`);
  // Journey walk (8 Dec, cause 2): the side list of steps, with the
  // project's buttons at its foot, fits the window on a laptop.
  const railOver = await page.evaluate(() => {
    const route = document.querySelector('.work:not(.atHome) > .route');
    if (!route || innerWidth < 1024) return 0;
    const parts = [...route.querySelectorAll('.projectButtons .btn, .routeStep')].filter((el) => el.getClientRects().length);
    return parts.length ? Math.round(Math.max(...parts.map((el) => el.getBoundingClientRect().bottom)) - innerHeight) : 0;
  });
  if (railOver > 0) run.problems.push(`${screen}: the side list of steps runs ${railOver} px past the bottom of the window`);
  await run.shot(screen);
}

// Help says what this screen shows (14 Dec, Ane: Help said "None on this
// step" under Computer help and then explained clusters). Under "Computer
// help here", Help names exactly the computer tools the screen marks
// (data-computer); this checks the other way round, from what a person
// sees: a control named after a computer tool, or Help's own words about
// one, while Help says the step has none. The methods section draft is
// left out: it tells the whole project's story.
async function checkHelpMatches(page, run, screen) {
  const names = Object.values(COMPUTER_DID).map(([name]) => name);
  const found = await page.evaluate((names) => {
    const panel = [...document.querySelectorAll('.helpPanel')].find((p) => !p.hidden);
    if (!panel) return null;
    const own = panel.innerText.split('In your methods section draft')[0];
    if (!/Computer help here\s*None on this step/.test(own)) return [];
    const after = own.split('None on this step.')[1] ?? '';
    const said = [...new Set((after.match(/\b(clusters?|embedding model|topic models?|similar answers|keyness|word frequencies|outliers|the map)\b/gi) ?? []).map((w) => w.toLowerCase()))]
      .map((w) => `Help speaks of “${w}”`);
    const screenEl = document.querySelector('#screen') ?? document.body;
    const controls = [...screenEl.querySelectorAll('button, [role=tab], option, summary')]
      .filter((el) => !el.closest('.helpPanel, .route, .projectButtons') && (el.tagName === 'OPTION' ? !el.disabled : el.getClientRects().length > 0))
      .map((el) => el.innerText?.trim() || el.textContent.trim())
      .filter((text) => names.some((n) => text === n || text.startsWith(`${n} `) || text.startsWith(`${n}\n`)) || /^In clusters\b/.test(text));
    return [...said, ...[...new Set(controls)].map((c) => `the screen offers “${c.split('\n')[0]}”`)];
  }, names);
  if (found === null) return;
  for (const what of found) run.problems.push(`“${screen}”: Help says no computer help here, but ${what}`);
  if (found.length === 0) run.seen.add('Help names the computer tools the screen offers');
}

async function stepState(page) {
  return page.evaluate(() => ({
    at: Number(document.querySelector('.routeStep[aria-current]')?.dataset.step ?? -1),
    next: (() => {
      const steps = [...document.querySelectorAll('.routeStep')];
      const at = steps.findIndex((b) => b.hasAttribute('aria-current'));
      return steps.slice(at + 1).find((b) => b.dataset.number)?.dataset.step ?? null;
    })(),
    nextLabel: (() => {
      const steps = [...document.querySelectorAll('.routeStep')];
      const at = steps.findIndex((b) => b.hasAttribute('aria-current'));
      return steps.slice(at + 1).find((b) => b.dataset.number)?.dataset.label ?? null;
    })(),
    name: document.querySelector('#stepName')?.textContent.trim() ?? '',
    // Plan 2 A4: where the step's forward move is, so it can be one place.
    nextBox: (() => {
      const el = document.querySelector('#nextStep');
      const r = el?.getClientRects().length ? el.getBoundingClientRect() : null;
      return r ? { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) } : null;
    })(),
    of: document.querySelector('#stepOf')?.textContent.trim() ?? '',
    textLength: (document.querySelector('#screen')?.innerText ?? '').length,
    // Design round 23: words in sentences on the first screen, outside
    // buttons, labels, headings, the answers themselves and what the person
    // wrote (data-own, as in lib/screenLoad.mjs).
    sentenceWords: (() => {
      const CONTROL = 'button,label,select,option,input,textarea,summary,h1,h2,h3,h4,h5,h6,th,legend,a,caption,kbd,.routeStep,.helpPanel';
      const DATA = '.quote,.answer,.famAnswer,.bookAnswer,.deidText,.deidContext,.deidWords,.rowText,.walkAnswer,.pickAnswer,.reportQuote,.list,.cards,.answerList,.kwicLines,.groupMap,table,svg,canvas,[contenteditable],[data-own]';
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
      if (!out) return '';
      // Widths of what is inside, so a failure in an engine we cannot run
      // here (WebKit on CI) says which part is too wide.
      const parts = [...out.children].map((c) => `${c.tagName.toLowerCase()} ${Math.round(c.getBoundingClientRect().width)}`).join(', ');
      return `${out.tagName.toLowerCase()}.${[...out.classList].join('.')} ${Math.round(out.getBoundingClientRect().width)} px wide, ${out.scrollWidth} px of content${parts ? `: ${parts}` : ''}`;
    })(),
  }));
}

// Design round 32: rows of buttons on one line, nothing sticking out of
// its box or the window, and a workbench that fits the window.
async function checkLayout(page, run, screen) {
  const { wrapped, spilled, cutOff } = await page.evaluate(layoutProblems);
  for (const row of wrapped) run.problems.push(`“${screen}”: the row ${row} wraps onto a second line`);
  for (const part of spilled) run.problems.push(`“${screen}”: ${part} sticks out`);
  for (const part of cutOff) run.problems.push(`“${screen}”: ${part}`);
}

// Round 15 (per-action check): a code just added shows beside the field,
// even on a long answer: the answer's codes are in the window with the field.
async function checkCodesBesideField(page, run, screen) {
  const codes = await page.evaluate(() => {
    const box = document.querySelector('#answerCodes');
    if (!box || !box.children.length || !box.getClientRects().length) return null;
    const r = box.getBoundingClientRect();
    return { below: Math.round(r.bottom - innerHeight), above: Math.round(-r.top) };
  });
  if (codes === null) return;
  if (codes.below > 0 || codes.above > 0) run.problems.push(`“${screen}”: the answer's codes are out of the window (${codes.below > 0 ? `${codes.below} px below` : `${codes.above} px above`}) after a code was added`);
  else run.seen.add('the answer\'s codes in view after a code is added');
}

// Two answers of a category pressed stand side by side, each inside its own
// half. With several questions the question line once ran over the other
// answer (found in the live app after PR 561).
async function checkPressedAnswers(page, run, screen) {
  const category = page.locator('[data-read-category]').filter({ visible: true }).first();
  if (!await category.count()) return;
  await category.click();
  const answers = page.locator('[data-press-answer]');
  if (await answers.count() < 2) return;
  await answers.nth(0).click();
  await answers.nth(1).click();
  const spill = await page.$$eval('[data-pressed]', (parts) => parts.map((part) => part.scrollWidth - part.clientWidth));
  if (spill.length !== 2) run.problems.push(`“${screen}”: ${spill.length} answers stand side by side after two were pressed`);
  if (spill.some((px) => px > 1)) run.problems.push(`“${screen}”: a pressed answer runs ${Math.max(...spill)} px out of its place`);
  run.seen.add('two answers of a category side by side');
}

// The first coding step on a small laptop window (1280 × 650): the code
// field and Next answer are in the first view, under an answer of at least
// three lines, and the bench fits, then back to the size the route runs at.
const LEAST_ANSWER = 120; // px: the question and three lines
async function checkSmallLaptop(page, run, screen) {
  const was = page.viewportSize();
  // Ane's laptop window, 7 Dec: about 1290 x 650-700 CSS px.
  await page.setViewportSize({ width: 1280, height: 650 });
  await sleep(500);
  await page.evaluate(() => scrollTo(0, 0));
  const { field, answer } = await page.evaluate(() => {
    const bottoms = ['#codeField', '#nextInOrder'].map((part) => document.querySelector(part)?.getBoundingClientRect().bottom ?? 0);
    return { field: Math.round(Math.max(...bottoms) - innerHeight), answer: document.querySelector('.answerRead')?.clientHeight ?? null };
  });
  if (field > 0) run.problems.push(`“${screen}” at 1280 × 650: the code field or Next answer ends ${field} px below the window`);
  else run.seen.add('code field in view at 1280 × 650');
  if (answer !== null && answer < LEAST_ANSWER) run.problems.push(`“${screen}” at 1280 × 650: the answer gets ${answer} px`);
  await checkLayout(page, run, `${screen}, 1280 × 650`);
  await checkWheel(page, run, screen);
  await page.evaluate(() => scrollTo(0, 0));
  await page.setViewportSize(was);
  await sleep(300);
}

// Ane, 7 Dec 15:52 UTC: "i am trying to scroll but hardly any of it works".
// A real wheel over the answer and over the side panel must move something
// (the page, or the part under the pointer) while there is more to see.
async function checkWheel(page, run, screen) {
  const moved = () => page.evaluate(() => scrollY + [...document.querySelectorAll('*')].reduce((sum, el) => sum + el.scrollTop, 0));
  for (const part of ['.read2 > .answer', '#side']) {
    const box = await page.locator(part).first().boundingBox().catch(() => null);
    if (!box) continue;
    const more = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY);
    if (more < 40) continue;
    const before = await moved();
    await page.mouse.move(box.x + box.width / 2, Math.min(box.y + box.height / 2, 600));
    await page.mouse.wheel(0, 300);
    await sleep(400);
    if (await moved() === before) run.problems.push(`“${screen}” at 1280 × 650: the wheel over ${part} scrolls nothing`);
    else run.seen.add('the wheel scrolls over the answer and the side panel');
    await page.evaluate(() => scrollTo(0, 0));
  }
}

// 8 Dec (Ane, after Pattern confirmation jumped): nothing moves unless the
// person moved it. A press with a real pointer (or a key): the pressed
// control stays within STILL_PX, text above it neither comes nor goes, and
// what the person was reading stays within MOVED_PX
// (scripts/stillness.mjs presses every control; this guards the loop).
async function checkStill(page, run, screen, target, what, { key = null } = {}) {
  const r = await measureStill(page, target, { key });
  const moved = [];
  if (r.pressed !== null && r.pressed > STILL_PX) moved.push(`${key ? 'the field' : 'the button'} moved ${r.pressed} px`);
  if (r.moved.px > MOVED_PX) moved.push(`“${r.moved.text}” moved ${r.moved.px} px`);
  if (r.above > MOVED_PX) moved.push(`${r.above} px of text came or went above it (${r.aboveText.map((t) => `“${t}”`).join(', ')})`);
  if (Math.abs(r.scroll) > MOVED_PX) moved.push(`the page scrolled ${r.scroll} px by itself`);
  if (moved.length) run.problems.push(`“${screen}”: ${what}: ${moved.join(', ')}`);
  if (moved.length && process.env.STILL_SHOTS) await page.screenshot({ path: `${process.env.STILL_SHOTS}/${run.label ?? 'run'}-${what.replace(/\W+/g, '-')}.png` });
  else run.seen.add(`${what}: nothing else moved`);
  return r;
}

// Codes a few answers on the first coding step, and tries what PRs 148-158
// put there: Apply code on a similar answer, Why these?, a code's close answers,
// and the short-answer list.
// Week 5: a priori quantitative coding says once that a typed name is not
// in the codebook. Plan 4 week 3: "Add to the codebook" adds it, as a
// person who means it would.
async function applyAgainIfAsked(page, device, seen) {
  // Read at once: an empty error line is not visible, and waiting for it would hold the check.
  const said = await page.evaluate(() => document.querySelector('#codeError')?.textContent ?? '');
  if (!/not in the codebook/.test(said)) return;
  seen.add('a name not in a fixed codebook is said once, with Add to the codebook');
  await page.locator('#addToCodebook').click();
  await sleep(400);
}

// A method that codes meaning units waits for a part of a longer answer
// (plan 6, week 4), and the line above the field says so. A person presses a
// sentence first; so does the check.
const partWaits = (page) => page.evaluate(() => /^First choose a part/.test(document.querySelector('#partWhere')?.textContent ?? ''));
async function choosePartIfAsked(page, seen) {
  if (!(await partWaits(page))) return;
  await page.locator('.answer [data-s], .answerList li[aria-current] [data-s]').filter({ visible: true }).first().click();
  await sleep(300);
  seen.add('a longer answer waits for a part before it is coded');
}

// 28 Dec 2026: the words at the edge of a long answer looked like a control,
// and pressing them did nothing.
async function checkMoreLines(page, run) {
  const box = page.locator('.answerRead');
  const more = page.locator('.moreLines');
  const place = () => box.evaluate((answer) => answer.scrollTop);
  await box.evaluate((answer) => { answer.scrollTo({ top: 0, behavior: 'instant' }); });
  await sleep(100);
  const label = await more.textContent();
  if (!/^Show \d+ more lines?/.test(label)) { run.problems.push(`a cut answer says “${label}”, not how many lines are left`); return; }
  await more.click();
  await sleep(300);
  const on = await page.evaluate(() => document.activeElement?.id);
  if (!(await place() > 0) || on !== 'codeField') run.problems.push(`“${label}” scrolled the answer ${await place()} px, cursor on ${on}`);
  else run.seen.add('Show more lines reads on in the answer');
}

async function codeSome(page, device, run, waitForMeaning, shoot = async () => {}) {
  const seen = run.seen;
  const field = onScreen(page, /^(Code|Category) for /, 'combobox');
  run.coded = true;
  const screen = await page.locator('#stepName').first().innerText().catch(() => 'coding');
  // Plan 4, week 1: codes that fit the answer on screen (lib/madeUpCodes.mjs),
  // as a person would give them. An answer that says nothing to code is
  // passed with Next answer, as a person would (not counted as a press on
  // the way to the first code: which answer comes first is the method's
  // random order, not the app's path).
  let fit = [];
  for (let tries = 0; tries < 12; tries++) {
    const shown = await page.evaluate(() => document.querySelector('.answer .answerRead, .answer, .answerList li[aria-current]')?.innerText ?? '');
    fit = codesFor(shown);
    if (fit.length) break;
    const next = page.locator('#nextInOrder').filter({ visible: true });
    if (!(await next.count())) break;
    await next.click();
    await sleep(500);
  }
  if (!fit.length) {
    run.problems.push(`“${screen}”: none of the first answers says anything lib/madeUpCodes.mjs has a code for`);
    return;
  }
  run.fit = fit;
  for (const [k, { code }] of fit.entries()) {
    await choosePartIfAsked(page, seen);
    await field.click();
    await field.fill(code);
    // The first code on an answer: the field stays under the cursor.
    if (k === 0 && !device.short) {
      await checkStill(page, run, screen, field, 'Enter in the code field', { key: 'Enter' });
      await applyAgainIfAsked(page, device, seen);
      continue;
    }
    if (k === 0) {
      // design round 37: with a code typed, adding it is the next move.
      // The mark follows on the next frame; headless WebKit can take longer
      // than 50 ms to draw one, and on a busy machine longer than a second
      // (24 Dec), so wait up to five for it.
      // Seen once is enough: read again, it can fall in the one frame after the
      // similar answers arrive and the screen is redrawn.
      const filled = await page.waitForFunction(() => /^Apply (code|category)/.test(document.querySelector('.btn.main')?.textContent.trim() ?? ''), null, { timeout: 5000 }).then(() => true, () => false);
      const main = await page.evaluate(() => document.querySelector('.btn.main')?.textContent.trim() ?? '');
      if (!filled) run.problems.push(`with a code typed, the filled button is "${main}", not Apply code`);
      else seen.add('typing a code fills Apply code');
    }
    await page.keyboard.press(device.short ? 'Shift+Enter' : 'Enter');
    await sleep(400);
    await applyAgainIfAsked(page, device, seen);
  }
  await shoot();
  if (!device.short) await checkCodesBesideField(page, run, await page.locator('#stepName').first().innerText().catch(() => 'coding'));
  if (!device.short) run.hands = { screen, ...await measureCodingScreen(page) };
  // 8 Dec (Ane): after a click on Next answer, typing goes into the code field;
  // design round 64: where the kind condenses, into the condensed meaning
  // unit field first, the step before the code in the method's order.
  const next = page.locator('#nextInOrder').filter({ visible: true });
  if (!device.short && await next.count()) {
    await checkStill(page, run, screen, next, 'Next answer');
    const focused = await page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);
    const condensing = await page.locator('#condensed-whole').count();
    if (focused !== 'codeField' && !(condensing && focused === 'condensed-whole')) run.problems.push(`after a click on Next answer the cursor is on ${focused}, not in the code field`);
    else seen.add('Next answer puts the cursor in the code field');
  }
  // Lane A (12 Dec): Page Down from the code field reads on in a long
  // answer, and the cursor stays in the field. The test answers are short,
  // so the box is made low enough to scroll for this check, by a style rule
  // so that it stays low when the similar answers arrive and redraw it.
  if (!device.short && await page.locator('.answerRead').count()) {
    const low = await page.addStyleTag({ content: '.answerRead { height: 2.5em !important; }' });
    await page.locator('#codeField').focus();
    await page.keyboard.press('PageDown');
    // It scrolls smoothly, and not before the browser has a moment: with the
    // embedding model still starting, WebKit had not begun after 300 ms (30 Dec).
    await page.waitForFunction(() => document.querySelector('.answerRead').scrollTop > 0, null, { timeout: 5000 }).catch(() => {});
    const after = await page.evaluate(() => ({ top: document.querySelector('.answerRead').scrollTop, on: document.activeElement?.id }));
    if (!(after.top > 0) || after.on !== 'codeField') run.problems.push(`Page Down in the code field: answer scrolled ${after.top} px, cursor on ${after.on}`);
    else seen.add('Page Down in the code field reads on in the answer');
    await checkMoreLines(page, run);
    await low.evaluate((rule) => rule.remove());
    await page.locator('.answerRead').evaluate((box) => { box.scrollTop = 0; });
  }
  // After the Next answer check, so its stillness is measured untouched.
  if (!device.short && process.env.KEYS === '1') {
    run.keys = { screen, ...await keysOnlyPass(page) };
    for (const job of run.keys.jobs.filter((j) => !j.ok)) run.problems.push(`“${screen}”, keys only: ${keysLine(job)}`);
    await page.locator('#codeField').focus();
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
  // Only on a similar answer the last code fits too, as a person would.
  const fitting = await page.evaluate((source) => {
    const like = new RegExp(source.pattern, source.flags);
    const buttons = [...document.querySelectorAll('button[data-code-here]')].filter((b) => b.getClientRects().length);
    return buttons.findIndex((b) => like.test((b.closest('[data-arrow-item]') ?? b.parentElement).querySelector('.t')?.textContent.trim() ?? ''));
  }, { pattern: fit.at(-1).cue.source, flags: fit.at(-1).cue.flags });
  const code = page.locator('button[data-code-here]').filter({ visible: true });
  if (fitting >= 0) {
    seen.add('Apply code on a similar answer');
    await code.nth(fitting).click();
    await page.locator('.answerInUse button[data-apply][aria-pressed="false"]').filter({ hasText: fit.at(-1).code }).first().click();
    await sleep(500);
  } else if (await code.count()) seen.add('Apply code on a similar answer: none of those shown fits, left as they are');
  if (await onScreen(page, 'Why these?').count()) {
    await press(page, run, 'Why these?');
    await sleep(500);
    // Design round 50: the explanation opens in place, in the similar
    // answers panel: a ruler of closeness with a numbered dot per answer.
    const how = await page.evaluate(() => {
      const panel = document.querySelector('#whyThese-panel');
      const top = panel?.getBoundingClientRect().top;
      return { open: Boolean(panel), dots: panel?.querySelectorAll('.whyDot').length ?? 0, inView: top !== undefined && top > -2 && top < innerHeight, top: Math.round(top), y: Math.round(scrollY) };
    });
    if (how.open && how.dots && how.inView) seen.add('Why these? opens the explanation');
    else run.problems.push(`Why these? ${how.open ? (how.dots ? `opened the explanation out of view (${how.top} px down, page scrolled ${how.y} px)` : 'showed no closeness dots') : 'did not open the explanation'}`);
    // Close it again, as a reader would, so later screens are counted as
    // they open, not with the explanation the check opened.
    if (how.open) {
      await press(page, run, 'Why these?');
      await sleep(300);
    }
  }
  const chip = page.getByRole('group', { name: /^(Codes|Categories) for this answer/ }).getByRole('button').filter({ visible: true }).first();
  if (await chip.count()) {
    await chip.click();
    await sleep(300);
    // Greyed while the similar answers are being found, which a slow computer takes long over.
    const close = onScreen(page, CLOSE_ANSWERS);
    if (await close.count() && await close.isEnabled()) {
      seen.add('Find answers close to this code');
      await press(page, run, CLOSE_ANSWERS);
      await sleep(800);
    }
  }
}

async function chooseMethod(page, variant, run) {
  await page.waitForSelector('.methodChoice');
  await sleep(300);
  await measure(page, run, 'Method choice');
  if ((await page.textContent('.methodChoice')).includes('Your data')) run.seen.add('Your data before the method');
  else if (!run.seen.has('Your data before the method')) run.problems.push('neither the column check nor the method screen shows “Your data”');
  // Design round 25: a choice reads “what it is for”, then its name (and
  // for a kind, its source), so each is found by the name inside it.
  await press(page, run, contains(variant.familyName));
  if (variant.approachName) await press(page, run, contains(`${variant.approachName} (`), 'radio');
  // The kinds are in view as soon as the method is picked (design round 21).
  if (variant.kindName) await press(page, run, endsWith(variant.kindName), 'radio');
  await sleep(300);
  await measure(page, run, 'Method choice, method picked');
  await press(page, run, /^(Use this method|Start reading)$/);
  await page.waitForSelector('#stepHead', { timeout: 30000 });
}

// Opens a step: with Next on a laptop, the row of steps at the bottom of a
// phone, or else from the Project overview.
async function openStep(page, run, label, useNext) {
  if (useNext && await onScreen(page, `Next step: ${label}`).count()) {
    await press(page, run, `Next step: ${label}`);
    await goOnIfAsked(page, run, label);
    return;
  }
  if (!(await onScreen(page, stepButton(label)).count())) await press(page, run, 'Overview');
  await press(page, run, stepButton(label));
  await goOnIfAsked(page, run, label);
}

// Round 21 (Ane, 14 Dec: warn once, never block): leaving a step far from
// its rule, or with nothing done, asks first; the walk goes on, as a person may.
async function goOnIfAsked(page, run, label) {
  const warned = page.locator('#nextWarnGo').filter({ visible: true });
  if (!(await asksFirst(page, label))) return;
  // Plan 4, week 3 (handoff 1): every step's warning is pictured, not only
  // the first of the route, so readers see what a student leaving early
  // on that step is told.
  await run.shot(`Next step asks, before ${label}`);
  run.warnedAt = [...(run.warnedAt ?? []), label];
  await press(page, run, (await warned.textContent()).trim());
  // Not part of the way to the first code: a person who does the skipped
  // step's work is never asked (the walk skips it to reach every screen).
  if (!run.coded) run.pressesToFirstCode -= 1;
}

// 8 Dec (Ane): pointing at a button must not move it. On De-identify,
// pointing at Replace showed the placeholder in the example, the line
// rewrapped, the buttons jumped, the pointer fell off and it flickered.
// A real pointer, over each visible button in turn: its box must stay put.
const MOST_HOVERED = 25;
async function checkHoverStill(page, run, name) {
  const buttons = page.locator('#screen .btn').filter({ visible: true });
  const count = Math.min(await buttons.count(), MOST_HOVERED);
  const moved = (a, b) => a && b && (Math.abs(b.y - a.y) > 1 || Math.abs(b.x - a.x) > 1);
  // Pointing at the button, from away: how far it moves.
  const point = async (button) => {
    await page.mouse.move(0, 0);
    const before = await button.boundingBox();
    if (!before) return null;
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await sleep(40);
    return { before, after: await button.boundingBox() };
  };
  for (let k = 0; k < count; k++) {
    const button = buttons.nth(k);
    let seen = await point(button);
    // The page can still shift on its own, such as when the computer's
    // meter in the top bar goes away (CI, phone, 8 Dec: every button 27 px
    // up at once). A move counts only if pointing again, once the page is
    // still, moves the button again.
    if (seen && moved(seen.before, seen.after)) { await sleep(400); seen = await point(button); }
    if (!seen) continue;
    const { before, after } = seen;
    if (moved(before, after)) {
      run.problems.push(`“${name}”: pointing at “${(await button.textContent()).trim()}” moves it ${Math.round(after.y - before.y)} px; a button must stay under the pointer`);
    }
  }
  await page.mouse.move(0, 0);
}

// Plan 2, A4: "Next step" at one place on every step of a route. Its words
// name the step it opens, so its width follows the name; its right end
// (the arrow) and its top are the place the hand learns.
const NEXT_PLACE_PX = 8;
function checkNextPlace(run) {
  const boxes = (run.nextBoxes ?? []).filter((b) => b.box);
  if (boxes.length < 2) return;
  for (const [what, at] of [['right end', (b) => b.x + b.w], ['top', (b) => b.y]]) {
    const values = boxes.map((b) => at(b.box));
    const spread = Math.max(...values) - Math.min(...values);
    if (spread > NEXT_PLACE_PX) {
      const list = boxes.map((b) => `${b.step} ${at(b.box)}`).join(', ');
      run.problems.push(`“Next step” moves: its ${what} is ${spread} px apart over the steps (at most ${NEXT_PLACE_PX}): ${list}`);
    }
  }
}

async function walkRoute(page, device, run, waitForMeaning) {
  let coded = false;
  for (let i = 0; i < MAX_STEPS; i++) {
    await sleep(600);
    const state = await stepState(page);
    run.steps.push(state.name);
    (run.nextBoxes ??= []).push({ step: state.name, box: state.nextBox });
    if (!state.name) run.problems.push(`step ${i + 1} has no name`);
    if (state.textLength < 40) run.problems.push(`“${state.name}” looks empty`);
    if (state.sentenceWords > WORD_BUDGET) run.problems.push(`“${state.name}” has ${state.sentenceWords} words in sentences on its first screen (at most ${WORD_BUDGET}; design round 23: explanations go under Help)`);
    if (state.tooWide) run.problems.push(`“${state.name}” is wider than the screen (${state.widest || 'unknown element'})`);
    await measure(page, run, `Step: ${state.name}`);
    await checkLayout(page, run, state.name);
    await checkHoverStill(page, run, state.name);
    // Help opens beside the work, and moves nothing (design round 51).
    const help = onScreen(page, /^Help( on |$)/);
    if ((!device.short || device.helpToo) && !process.env.NOHELP && await help.count()) {
      await checkStill(page, run, state.name, help, 'Help');
      await checkHelpMatches(page, run, state.name);
      // Close it with its own Close button, so later steps open without it.
      const closeHelp = page.locator('[data-close-help]').filter({ visible: true }).first();
      const closed = await closeHelp.count() && await closeHelp.click({ timeout: 3000 }).then(() => true, () => false);
      if (!closed && await help.getAttribute('aria-expanded').catch(() => null) === 'true') await help.click({ timeout: 3000 }).catch(() => page.keyboard.press('Escape'));
      await sleep(300);
      if (await page.locator('[data-close-help]').filter({ visible: true }).count()) run.problems.push(`“${state.name}”: Help did not close`);
    } else if ((!device.short || device.helpToo) && !process.env.NOHELP) {
      // A step without a Help button to press: the checks above did not run
      // (from 9 Dec its name became "Help on <step>" and they stopped, unseen).
      run.problems.push(`“${state.name}”: no Help button found`);
    }
    if (!coded && await page.locator('#codeField').count()) {
      coded = true;
      run.codedAt = state.name;
      if (!device.short) await checkSmallLaptop(page, run, state.name);
      // Six-week plan, week 5: the picture shows the reader's own codes,
      // taken before the check's extra presses (the keys-only code, a code's
      // close answers), which readers took for work they had not done.
      await codeSome(page, device, run, waitForMeaning, () => run.shot(`${state.name}, coded`));
      // The code's close answers and Why these? open other places; come back.
      const now = await stepState(page);
      if (now.at !== state.at || await page.locator('.atHome, .offRoute').count()) {
        await openStep(page, run, state.name, false);
        await sleep(600);
      }
    }
    if (state.next === null) { checkNextPlace(run); return; }
    await openStep(page, run, state.nextLabel, true);
    await page.waitForFunction((was) => document.querySelector('#stepName')?.textContent.trim() !== was, state.name, { timeout: 15000 })
      .catch(() => run.problems.push(`Next on “${state.name}” did not open the next step`));
  }
  run.problems.push(`more than ${MAX_STEPS} steps`);
}

async function overviewAndMemos(page, run) {
  await press(page, run, 'Overview');
  await sleep(600);
  const listed = await page.locator('[data-home-step]').count();
  if (!listed) run.problems.push('the Project overview lists no steps');
  else run.seen.add('steps on the Project overview');
  await measure(page, run, 'Project overview');
  // The project's buttons are a group on the overview (design round 24).
  await press(page, run, 'Method');
  await sleep(600);
  await measure(page, run, 'Method panel');
  // A row wider than a phone's screen zooms the whole page out (22 Dec).
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - screen.width);
  if (wide > 1) run.problems.push(`the Method panel is ${wide} px wider than the screen`);
  // Over-budget screens round (9 Dec): over the work, the Method sheet is
  // modal: the work behind cannot be pressed, and the scrim closes it.
  if (await page.locator('.sheetScrim:not([hidden])').count()) {
    if (!(await page.evaluate(() => document.querySelector('#tabBody')?.inert))) run.problems.push('the work behind the Method sheet can still be pressed');
    await page.mouse.click(40, 300);
    await sleep(300);
    if (await page.locator('#projectMethod:not([hidden])').count()) run.problems.push('a press on the scrim did not close the Method sheet');
    else if (await page.evaluate(() => document.querySelector('#tabBody')?.inert)) run.problems.push('the work stayed out of reach after the Method sheet closed');
    else run.seen.add('Method sheet modal over the work');
  }
  await press(page, run, /^Memos( \d+)?$/);
  await sleep(600);
  // Design round 29, part 3: on a laptop Memos opens in the side sheet
  // (and closes the Method sheet); on a phone it is a page.
  if (await page.locator('#projectMemos:not([hidden])').count()) {
    if (await page.locator('#projectMethod:not([hidden])').count()) run.problems.push('Memos opened with the Method sheet still open');
    else run.seen.add('Memos side sheet');
    await measure(page, run, 'Memos sheet');
    await page.keyboard.press('Escape');
    await sleep(300);
    if (await page.locator('#projectMemos:not([hidden])').count()) run.problems.push('Esc did not close the Memos sheet');
    // Design round 35: the methods section draft and the exports are one
    // project sheet, beside Memos, reachable before the last step.
    await press(page, run, 'Draft and exports');
    await sleep(600);
    if (!(await page.locator('#projectOutputs:not([hidden]) [data-export]').count())) run.problems.push('Draft and exports shows no export');
    await measure(page, run, 'Draft and exports sheet');
    await openDraft(page);
    if (!(await page.locator('#projectOutputs #draftText').isVisible())) run.problems.push('Draft and exports did not show the methods section draft');
    else run.seen.add('Draft and exports sheet');
    await measure(page, run, 'Draft and exports sheet, draft');
    await page.keyboard.press('Escape');
    await sleep(300);
    await page.locator('[data-home-step]').first().click();
    await sleep(600);
  } else if (await page.locator('.offRoute').count()) {
    run.seen.add('Memos page');
    await measure(page, run, 'Memos page');
  } else run.problems.push('Memos did not open');
  // The browser's Back goes to the place before, the Project overview.
  await page.goBack();
  await sleep(600);
  if (await page.locator('.atHome').count()) run.seen.add('browser Back');
  else run.problems.push('browser Back did not open the Project overview again');
}

// Design round 29, part 4: a reload keeps your place, and Continue on the
// overview goes back to the step with the last work, not the last look.
async function reloadAndContinue(page, run) {
  const stops = page.locator('[data-home-step]');
  if (!(await stops.count())) return;
  await stops.last().click();
  await sleep(800);
  const before = (await stepState(page)).name;
  run.reloadedAt = Date.now();
  await page.reload();
  await page.waitForFunction((was) => document.querySelector('#stepName')?.textContent.trim() === was, before, { timeout: 20000 })
    .then(() => run.seen.add('reload keeps the step'), () => run.problems.push(`a reload on “${before}” did not open it again`));
  if (!run.codedAt) return;
  await press(page, run, 'Overview');
  await sleep(600);
  await press(page, run, /^Continue at /);
  await sleep(800);
  const at = (await stepState(page)).name;
  if (at === run.codedAt) run.seen.add('Continue goes to the step with the last work');
  else run.problems.push(`Continue opened “${at}”, not “${run.codedAt}” where the work was`);
}

// Backlog 2.5 (9 Dec): the same project after real work. Every step in the
// step list opens with about 650 answers coded and over 100 codes; nothing
// may stick out, wrap, run past the window or break. Plan 4, week 1: twice,
// with the two returning projects of lib/returning.mjs, one done in the
// method's order and one that skips steps and says so. Computational
// grounded theory is left out: its steps need found clusters, not codes.
const FILLED = process.env.FILLED === '1';
const RELOAD_GRACE = 8000; // ms after a reload in which a cut-off load is not the app's fault
async function walkFilled(page, run, device) {
  for (const kind of [RETURNING.SKIPS, RETURNING.PLAUSIBLE]) {
    const name = kind === RETURNING.SKIPS ? 'Filled, steps skipped' : 'Filled';
    const markReload = () => { run.reloadedAt = Date.now(); };
    const filled = await fillReturning(page, { kind, file: device.madeUp ?? device.file ?? INTERVIEWS, onReload: markReload });
    markReload();
    if (!filled) { run.problems.push(`${name}: no answers to fill`); return; }
    run.seen.add(`${name.toLowerCase()} project opens`);
    const numbers = new OneNumber(page);
    await numbers.start();
    const labels = await page.$$eval('.routeStep', (bs) => bs.filter((b) => b.getClientRects().length && b.dataset.number).map((b) => b.dataset.label));
    for (const label of labels) {
      // From the step list itself: a step can show a view under the next
      // step's name (phenomenography: Categories of description has an
      // "Outcome space" view).
      await page.locator(`.route .routeStep[data-label="${label}"]`).filter({ visible: true }).first().click();
      await goOnIfAsked(page, run, label);
      await page.waitForFunction((want) => document.querySelector('#stepName')?.textContent.trim() === want, label, { timeout: 15000 })
        .catch(async () => run.problems.push(`${name}: “${label}” did not open (the screen shows “${(await stepState(page)).name}”)`));
      await sleep(800);
      const state = await stepState(page);
      if (state.tooWide) run.problems.push(`${name}: “${state.name}” is wider than the screen (${state.widest || 'unknown element'})`);
      await measure(page, run, `${name}: ${state.name}`);
      await checkLayout(page, run, `${name.toLowerCase()}: ${state.name}`);
      await numbers.read(state.name);
      await checkPressedAnswers(page, run, `${name}: ${state.name}`);
    }
    await numbers.readReportMarks();
    await press(page, run, 'Method');
    await sleep(600);
    await measure(page, run, `${name}: Method panel`);
    await page.keyboard.press('Escape');
    await checkOneNumber(page, run, name, numbers);
  }
}

// The sheet opens on the exports; the draft is the tab beside them.
async function openDraft(page) {
  await page.locator('#output-draft').click();
  await sleep(300);
}

// Plan 5, week 1: the same thing has the same number on every step, on the
// Overview and in the methods section draft.
async function checkOneNumber(page, run, name, numbers) {
  await press(page, run, 'Overview');
  await sleep(600);
  await numbers.readOverview();
  await page.getByRole('button', { name: /Draft and exports/ }).filter({ visible: true }).first().click();
  await sleep(600);
  await numbers.read('Draft and exports');
  await openDraft(page);
  await numbers.read('Methods section draft');
  await page.keyboard.press('Escape');
  await page.locator('[data-home-step]').first().click();
  for (const problem of numbers.problems()) run.problems.push(`${name}: not one number: ${problem}`);
}

const ORIGIN = process.env.ORIGIN?.replace(/\/$/, '');
const BLOCK_OUTSIDE = process.env.OUTSIDE === 'block';
const outside = [];

async function runOne(browser, size, variant, waitForMeaning, origin) {
  const device = DEVICES[size];
  const context = await browser.newContext(device.context);
  // Every request, the service worker's too, that goes anywhere but the
  // app's own server.
  context.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(`${origin}/`) && !/^(data|blob|about|chrome-extension):/.test(url)) outside.push(`${size} ${variant.label}: ${url}`);
  });
  // The screenshot library compares pictures between runs: one fixed day.
  if (SHOTS) await context.clock.setFixedTime(new Date('2026-12-01T10:00:00'));
  const page = await context.newPage();
  const run = { size, label: variant.label, steps: [], problems: [], seen: new Set(), screens: [], coded: false, pressesToFirstCode: 0 };
  // WebKit reports a load cut off by a reload ("access control checks",
  // "Load failed"), sometimes seconds later, from a worker that was still
  // fetching the model. Only right after this script's own reloads.
  const cutOffByReload = (text) => Date.now() - (run.reloadedAt || 0) < RELOAD_GRACE && /access control checks|Load failed/.test(text);
  page.on('pageerror', (e) => { if (!cutOffByReload(e.message)) run.problems.push(`page error: ${e.message}`); });
  page.on('console', (m) => { if (m.type() === 'error' && !cutOffByReload(m.text())) run.problems.push(`console error: ${m.text()}`); });
  const folder = SHOTS && path.join(SHOTS, BROWSER, size, variant.label.replace(/\W+/g, '-'));
  if (folder) fs.mkdirSync(folder, { recursive: true });
  let shots = 0;
  run.shot = async (name) => {
    if (!folder) return;
    const file = path.join(folder, `${String(++shots).padStart(2, '0')}-${name.replace(/\W+/g, '-')}`);
    await page.screenshot({ path: `${file}.png` });
    // Parts that move on their own while the computer works: left out when
    // the library compares this picture with the last one.
    const moving = await page.evaluate(() => {
      const parts = [...document.querySelectorAll('.computerMeter, [role=progressbar], progress')];
      // A line that says how far the computer has come ("Waits for the
      // similar answers: 51%, ready in under a minute").
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (/\d+ ?%/.test(n.textContent) && n.parentElement) parts.push(n.parentElement);
      }
      return parts.map((el) => el.getBoundingClientRect()).filter((r) => r.width && r.height)
      .map((r) => [Math.floor(r.left), Math.floor(r.top), Math.ceil(r.right), Math.ceil(r.bottom)]);
    });
    fs.writeFileSync(`${file}.json`, JSON.stringify({ moving }));
  };
  try {
    await page.goto(origin);
    // A first visit reloads once to use several cores (isolation.js).
    // The reloaded page is isolated before it has a body, so the start screen
    // itself is waited for too (25 Dec: "createTreeWalker" on nothing).
    await page.waitForFunction(() => crossOriginIsolated && document.querySelector('#fileInput'), null, { timeout: 10000 }).catch(() => {});
    await page.waitForSelector('#fileInput', { state: 'attached' });
    await measure(page, run, 'Start');
    if (device.file) {
      run.pressesToFirstCode += 1; // choosing the file in the picker
      await page.setInputFiles('#fileInput', device.file);
    } else await press(page, run, device.data);
    await page.waitForSelector('#go');
    await sleep(300);
    // A file from the picker is kept for a reload only when asked.
    if (device.file) await page.getByLabel('Remember this file on this computer').check();
    await measure(page, run, device.check);
    // Design round 42: the data's shape is open on the column check.
    if (await page.locator('.columns .dataShape').count()) run.seen.add('Your data before the method');
    await press(page, run, device.looksRight);
    await chooseMethod(page, variant, run);
    await walkRoute(page, device, run, waitForMeaning);
    await overviewAndMemos(page, run);
    await reloadAndContinue(page, run);
    if (FILLED && size !== 'phone' && variant.label !== 'gt/computational') await walkFilled(page, run, device);
  } catch (error) {
    // The first line says what failed; the call log names what it waited for.
    const waited = error.message.split('\n').find((line) => line.includes('waiting for'))?.trim();
    run.problems.push(`stopped: ${error.message.split('\n')[0]}${waited ? ` (${waited})` : ''}`);
    await run.shot('stopped').catch(() => {});
  }
  // A context already gone (a crashed page) must not end the whole check.
  await context.close().catch((e) => run.problems.push(`closing the browser context: ${e.message.split('\n')[0]}`));
  return run;
}

async function main() {
  const server = ORIGIN ? null : await serveDist();
  const origin = ORIGIN ?? `http://127.0.0.1:${server.address().port}`;
  // A proxy nobody listens on: requests to other computers fail, while the
  // browser still reaches 127.0.0.1 directly (loopback is never proxied).
  const browser = await playwright[BROWSER].launch(BLOCK_OUTSIDE ? { proxy: { server: 'http://127.0.0.1:9', bypass: '127.0.0.1,localhost' } } : {});
  const runs = [];
  const seen = new Set();
  for (const size of SIZES) {
    for (const [k, variant] of variants().entries()) {
      const waitForMeaning = MEANING === 'all' || (MEANING === 'first' && k === 0);
      const started = Date.now();
      const run = await runOne(browser, size, variant, waitForMeaning, origin);
      run.seen.forEach((s) => seen.add(`${size}: ${s}`));
      runs.push(run);
      run.known = run.problems.filter(knownProblem);
      run.problems = run.problems.filter((p) => !knownProblem(p));
      const verdict = run.problems.length ? 'FAIL' : 'ok  ';
      console.log(`${verdict} ${BROWSER} ${size} ${run.label}: ${run.steps.length} steps in ${((Date.now() - started) / 1000).toFixed(0)} s (${run.steps.join(' → ')})`);
      for (const problem of [...new Set(run.problems)]) console.log(`       ${problem}`);
      for (const problem of [...new Set(run.known)]) console.log(`       known: ${problem}`);
      if (process.env.HANDS) saveNextPlaces(runs);
    }
  }
  console.log(`\nSeen: ${[...seen].sort().join('; ')}`);
  await browser.close();
  server?.close();
  const failed = runs.filter((r) => r.problems.length).length;
  console.log(`${runs.length - failed} of ${runs.length} routes passed in ${BROWSER}.`);
  console.log(`${outside.length} requests to other computers${BLOCK_OUTSIDE ? ' (blocked)' : ''}.`);
  for (const line of [...new Set(outside)].slice(0, 20)) console.log(`       ${line}`);
  const heavy = reportLoad(runs);
  reportHands(runs);
  process.exitCode = failed || (BLOCK_OUTSIDE && outside.length) || heavy ? 1 : 0;
}

// The heaviest count of each screen over all routes, per device.
function heaviest(runs) {
  const screens = new Map();
  for (const run of runs) {
    for (const { screen, counts } of run.screens) {
      const key = `${run.size}\t${screen}`;
      const was = screens.get(key) ?? { size: run.size, screen, counts: {}, routes: 0, worst: run.label, wordiest: run.label };
      if ((counts.wordsInView ?? 0) > (was.counts.wordsInView ?? -1)) was.worst = run.label;
      if ((counts.words ?? 0) > (was.counts.words ?? -1)) was.wordiest = run.label; // week 3: which route to open to see it
      for (const [k, v] of Object.entries(counts)) was.counts[k] = Math.max(was.counts[k] ?? 0, v);
      was.routes += 1;
      screens.set(key, was);
    }
  }
  return [...screens.values()];
}

// Lists every screen with its counts, marks those over their limits, and
// returns how many are over. On GitHub the list also goes to the summary.
function reportLoad(runs) {
  const rows = heaviest(runs).sort((a, b) => a.size.localeCompare(b.size) || b.counts.wordsInView - a.counts.wordsInView);
  const over = rows.map((row) => ({ ...row, over: overLimits(row.counts, row.size, row.screen) }));
  const table = ['| Device | Screen | Words in view | Words | Screens tall | Press in view | Press | Closed folds | Filled | Over limits |', '|---|---|---|---|---|---|---|---|---|---|'];
  console.log(`\nWhat each screen asks of a person (heaviest over all routes; limits: ${JSON.stringify(SCREEN_LIMITS)})`);
  for (const row of over) {
    const c = row.counts;
    console.log(`${row.over.length ? 'OVER' : 'ok  '} ${row.size} ${row.screen}: ${c.wordsInView} words in view, ${c.words} in all (${c.screens} screens), ${c.controlsInView} to press in view (${c.controls} in all), ${c.doors} closed, ${c.filledInView} filled${row.over.length ? ` (${row.over.join('; ')}; most words in ${row.wordiest}, most in view in ${row.worst})` : ''}`);
    table.push(`| ${row.size} | ${row.screen} | ${c.wordsInView} | ${c.words} | ${c.screens} | ${c.controlsInView} | ${c.controls} | ${c.doors} | ${c.filledInView} | ${row.over.join('; ')} |`);
    if (row.over.length && process.env.GITHUB_ACTIONS) {
      console.log(`::warning title=Screen over its limits (${BROWSER})::${row.size} ${row.screen}: ${row.over.join('; ')}`);
    }
  }
  const presses = runs.filter((r) => r.coded).map((r) => `${r.pressesToFirstCode > MOST_PRESSES_TO_FIRST_CODE ? 'OVER ' : ''}${r.size} ${r.label} ${r.pressesToFirstCode}`);
  const longWays = runs.filter((r) => r.coded && r.pressesToFirstCode > MOST_PRESSES_TO_FIRST_CODE);
  console.log(`\nPresses from the start screen to the first code (limit ${MOST_PRESSES_TO_FIRST_CODE}): ${presses.join(', ')}`);
  if (longWays.length && process.env.GITHUB_ACTIONS) {
    console.log(`::warning title=Long way to the first code (${BROWSER})::${longWays.map((r) => `${r.size} ${r.label}: ${r.pressesToFirstCode} presses`).join('; ')}`);
  }
  const count = over.filter((row) => row.over.length).length + longWays.length;
  const known = over.filter((row) => row.over.length && knownOver(row.screen)).length;
  const failing = over.filter((row) => row.over.length && failsFor(row.size) && !knownOver(row.screen)).length + longWays.filter((r) => failsFor(r.size)).length;
  console.log(`${count} over their limits in ${BROWSER} (screens, and routes with a long way to the first code)${known ? `, ${known} of them known` : ''}${LIMITS_FAIL ? `; ${failing} fail the check (LIMITS=${process.env.LIMITS})` : '; a warning, LIMITS=fail makes it fail'}.`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Screens in ${BROWSER}: ${count} over their limits\n\n${table.join('\n')}\n\nPresses from the start screen to the first code (limit ${MOST_PRESSES_TO_FIRST_CODE}): ${presses.join(', ')}\n`);
  }
  return failing;
}

// Plan 2, A4: where "Next step" sits on every step of every route, saved
// after each route, so the place can be compared across all of them.
function saveNextPlaces(runs) {
  fs.mkdirSync(process.env.HANDS, { recursive: true });
  const file = path.join(process.env.HANDS, `next-step-${BROWSER}.json`);
  fs.writeFileSync(file, JSON.stringify(runs.map((r) => ({ size: r.size, route: r.label, next: r.nextBoxes ?? [] })), null, 1));
}

// Plan 2, C1: the coding screen's frequent jobs on every route, measured
// by lib/ergonomics.mjs. Warnings only, for now.
function reportHands(runs) {
  const measured = runs.filter((r) => r.hands);
  if (!measured.length) return;
  console.log(`\nMouse and keys on the coding screen (targets under ${SMALLEST} px; a job's own targets under ${FREQUENT_SMALLEST} px)`);
  for (const run of measured) {
    console.log(`${run.size} ${run.label} (${run.hands.screen})`);
    for (const job of run.hands.jobs) console.log(`       ${jobLine(job)}`);
    if (run.hands.small.length) {
      const list = run.hands.small.map((t) => `“${t.text}” ${t.w}×${t.h}`).join(', ');
      console.log(`       under ${SMALLEST} px: ${list}`);
      if (process.env.GITHUB_ACTIONS) console.log(`::warning title=Targets under ${SMALLEST} px (${BROWSER})::${run.size} ${run.label}: ${list}`);
    }
  }
  const keyed = runs.filter((r) => r.keys);
  if (keyed.length) {
    console.log('\nKeys only on the coding screen (lib/keysOnly.mjs)');
    for (const run of keyed) {
      console.log(`${run.size} ${run.label} (${run.keys.screen}); keys shown: ${run.keys.shown.join(' ') || 'none'}`);
      for (const job of run.keys.jobs) console.log(`       ${keysLine(job)}`);
    }
  }
  if (process.env.HANDS && keyed.length) {
    fs.mkdirSync(process.env.HANDS, { recursive: true });
    fs.writeFileSync(path.join(process.env.HANDS, `keys-${BROWSER}.json`), JSON.stringify(keyed.map((r) => ({ route: r.label, ...r.keys })), null, 1));
  }
  if (process.env.HANDS) {
    fs.mkdirSync(process.env.HANDS, { recursive: true });
    const file = path.join(process.env.HANDS, `hands-${BROWSER}.json`);
    fs.writeFileSync(file, JSON.stringify(measured.map((r) => ({ size: r.size, route: r.label, ...r.hands })), null, 1));
    console.log(`Saved ${file}`);
  }
}

// Run as a script; other scripts (the stillness sweep) import variants().
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
