// The first-vision journey, measured in every method kind (six-week plan,
// week 2): from the start screen to a theme made of answers the person
// confirmed. "Load a file, read the answers with their most similar
// answers beside them and close by in space, and make a theme of answers
// I have confirmed" (first-version goal, 3 Dec).
//
// The walk takes the shortest way a person would: the made-up file, the
// columns check, the method, Next step until the first coding step, one
// code typed on the first answer, then that code applied to similar
// answers until the theme holds THEME_SIZE answers. Where the method has
// no Apply code on a similar answer, the similar answer is opened and the
// code typed again.
//
// Per kind it reports presses (clicks and keys that act), pointer travel
// between pressed targets, the person's time estimated with the
// Keystroke-Level Model (Card, Moran and Newell 1980), the computer's own
// wait, and whether the small map and the map of all answers are in view.
//
//   npm run build && node scripts/journey.mjs
//
// Options (environment): ONLY=qca,gt/constructivist (as in routes.mjs),
// OUT=file.json (the rows, for a before-and-after comparison),
// SHOTS=folder (a picture of where each journey ends).
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serveDist } from './lib/serveDist.mjs';
import { variants } from './routes.mjs';

const playwright = createRequire(import.meta.url)('playwright');

const THEME_SIZE = 4; // the first answer and three similar ones
const CODE = 'working together';
const MEANING_WAIT_MS = Number(process.env.WAIT_MS ?? 240000);
const VIEWPORT = { width: 1366, height: 768 };

// Keystroke-Level Model operators, seconds (Card, Moran and Newell 1980).
const KLM = { point: 1.1, click: 0.2, key: 0.28, think: 1.35, home: 0.4 };

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const endsWith = (text) => new RegExp(`${escapeRe(text)}(\\s*Written for: [^]*?)?(\\s*Computer suggests [a-z, ]+)?$`);
const contains = (text) => new RegExp(escapeRe(text));

function visible(page, name, role = 'button') {
  return page.getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true }).first();
}

// A person's record of the journey: what they pressed and where.
class Journey {
  constructor(label) {
    this.label = label;
    this.presses = 0;
    this.keys = 0;
    this.travel = 0;
    this.seconds = 0;
    this.pointer = null;
    this.handOnKeys = false;
    this.waited = 0;
    this.notes = [];
  }

  async click(locator) {
    const box = await locator.boundingBox();
    const at = box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : this.pointer;
    if (this.pointer && at) this.travel += Math.hypot(at.x - this.pointer.x, at.y - this.pointer.y);
    this.pointer = at;
    this.presses += 1;
    this.seconds += KLM.think + KLM.point + KLM.click + (this.handOnKeys ? KLM.home : 0);
    this.handOnKeys = false;
    await locator.click();
  }

  async type(locator, text) {
    await this.click(locator);
    this.seconds += KLM.home + text.length * KLM.key;
    this.handOnKeys = true;
    await locator.fill(text);
  }

  async key(page, name) {
    this.presses += 1;
    this.keys += 1;
    this.seconds += KLM.key;
    await page.keyboard.press(name);
  }

  row() {
    return {
      kind: this.label,
      presses: this.presses,
      travel: Math.round(this.travel),
      seconds: Math.round(this.seconds),
      waited: Math.round(this.waited),
      ...this.facts,
      notes: this.notes,
    };
  }
}

async function press(page, journey, name, role = 'button') {
  const target = visible(page, name, role);
  if (!(await target.waitFor({ timeout: 4000 }).then(() => true, () => false))) throw new Error(`nothing labelled “${name instanceof RegExp ? name.source : name}”`);
  await journey.click(target);
}

async function chooseMethod(page, variant, journey) {
  await page.waitForSelector('.methodChoice');
  await press(page, journey, contains(variant.familyName));
  if (variant.approachName) await press(page, journey, contains(`${variant.approachName} (`), 'radio');
  if (variant.kindName) await press(page, journey, endsWith(variant.kindName), 'radio');
  await press(page, journey, /^(Use this method|Start reading)$/);
  await page.waitForSelector('#stepHead', { timeout: 30000 });
}

// Next step until a step has a code field.
async function toFirstCoding(page, journey) {
  for (let i = 0; i < 12; i++) {
    await sleep(500);
    if (await page.locator('#codeField').filter({ visible: true }).count()) return true;
    const next = page.locator('#nextStep').filter({ visible: true });
    if (!(await next.count())) return false;
    await journey.click(next);
    const goOn = page.locator('#nextWarnGo').filter({ visible: true });
    if (await goOn.waitFor({ timeout: 600 }).then(() => true, () => false)) await journey.click(goOn);
  }
  return false;
}

async function codeHere(page, journey) {
  await journey.type(page.locator('#codeField'), CODE);
  await journey.key(page, 'Enter');
  await sleep(400);
}

async function similarReady(page, journey) {
  const tab = page.getByRole('tab', { name: 'Similar answers' }).filter({ visible: true }).first();
  if (await tab.count() && await tab.getAttribute('aria-selected') !== 'true') {
    if (!journey.notes.includes('similar answers behind a tab')) journey.notes.push('similar answers behind a tab');
    await journey.click(tab);
  }
  const show = visible(page, 'Show similar answers');
  if (await show.count()) {
    journey.notes.push('similar answers hidden until asked');
    await journey.click(show);
  }
  const started = Date.now();
  const ready = await page.waitForSelector('.nearCard', { timeout: MEANING_WAIT_MS }).then(() => true, () => false);
  journey.waited += (Date.now() - started) / 1000;
  return ready;
}

async function themeSize(page) {
  return page.evaluate((code) => {
    const rows = [...document.querySelectorAll('.routeStep, [data-code], .codeRow, li')];
    const row = rows.find((el) => el.textContent.trim().startsWith(code) && /\d+ (students?|answers?)/.test(el.textContent));
    const match = row?.textContent.match(/(\d+) (students?|answers?)/);
    return match ? Number(match[1]) : null;
  }, CODE);
}

// Applies the code to similar answers until the theme holds THEME_SIZE.
async function makeTheme(page, journey) {
  let confirmed = 1;
  for (let guard = 0; confirmed < THEME_SIZE && guard < 8; guard++) {
    const apply = page.getByRole('button', { name: /^Apply code “/ }).filter({ visible: true }).and(page.locator(':enabled')).first();
    if (await apply.count()) {
      await journey.click(apply);
      await sleep(400);
      confirmed += 1;
      continue;
    }
    // No Apply code on the similar answers: open one and code it.
    const card = page.locator('.nearCard button.card').filter({ visible: true }).first();
    if (!(await card.count())) { journey.notes.push('no similar answer to open'); break; }
    if (!journey.notes.includes('opens each similar answer to code it')) journey.notes.push('opens each similar answer to code it');
    await journey.click(card);
    await sleep(500);
    if (!(await page.locator('#codeField').filter({ visible: true }).count())) { journey.notes.push('similar answer opened without a code field'); break; }
    await codeHere(page, journey);
    confirmed += 1;
    await similarReady(page, journey);
  }
  return confirmed;
}

async function facts(page) {
  return page.evaluate(() => {
    const seen = (el) => Boolean(el && el.getClientRects().length && el.getBoundingClientRect().top < innerHeight);
    const buttons = [...document.querySelectorAll('button, [role=tab]')].filter((b) => b.getClientRects().length);
    return {
      step: document.querySelector('#stepName')?.textContent.trim() ?? '',
      smallMap: seen(document.querySelector('#nearMap svg, #nearMap canvas')),
      allAnswersMap: buttons.some((b) => /Map of all answers|^Map$/.test(b.textContent.trim())),
    };
  });
}

async function walk(browser, origin, variant) {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  const journey = new Journey(variant.label);
  page.on('pageerror', (e) => journey.notes.push(`page error: ${e.message}`));
  try {
    await page.goto(origin);
    await press(page, journey, 'Try it with 200 made-up student interviews');
    await page.waitForSelector('#go');
    await press(page, journey, 'Read the answers');
    await chooseMethod(page, variant, journey);
    if (!(await toFirstCoding(page, journey))) throw new Error('no coding step reached');
    const firstStep = (await facts(page)).step;
    await codeHere(page, journey);
    if (!(await similarReady(page, journey))) throw new Error('similar answers never shown');
    const confirmed = await makeTheme(page, journey);
    journey.facts = { ...(await facts(page)), firstStep, confirmed, listed: await themeSize(page) };
  } catch (error) {
    journey.notes.push(`stopped: ${error.message.split('\n')[0]}`);
    journey.facts = { ...(await facts(page).catch(() => ({}))), confirmed: 0 };
  }
  if (process.env.SHOTS) {
    fs.mkdirSync(process.env.SHOTS, { recursive: true });
    await page.screenshot({ path: `${process.env.SHOTS}/${variant.label.replace(/\W+/g, '-')}.png` });
  }
  await context.close();
  return journey.row();
}

async function main() {
  const server = await serveDist();
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await playwright.chromium.launch();
  const rows = [];
  for (const variant of variants().filter((v) => v.label !== 'own tools')) {
    const row = await walk(browser, origin, variant);
    rows.push(row);
    console.log(`${row.kind}: ${row.presses} presses, ${row.travel} px, ~${row.seconds} s person, ${row.waited} s wait; theme ${row.confirmed}/${THEME_SIZE}; small map ${row.smallMap ? 'yes' : 'no'}, map of all answers ${row.allAnswersMap ? 'yes' : 'no'}; ${row.firstStep ?? ''}${row.notes.length ? ` [${row.notes.join('; ')}]` : ''}`);
  }
  await browser.close();
  server.close();
  if (process.env.OUT) fs.writeFileSync(process.env.OUT, JSON.stringify(rows, null, 1));
}

await main();
