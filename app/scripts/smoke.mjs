// End-to-end check of the built site in a headless browser, with the
// synthetic test file: load, read, make a theme, grow it. Also checks the
// privacy promise: every request must go to the app's own server, and no
// request may carry a body.
//
//   npm run build && node scripts/smoke.mjs [screenshot folder]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// Playwright is installed globally on the test machine, not as a dependency.
const { chromium } = createRequire(import.meta.url)('playwright');

const DIST = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const SHOTS = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2' };

function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    const target = fs.existsSync(file) && fs.statSync(file).isDirectory() ? path.join(file, 'index.html') : file;
    if (!target.startsWith(DIST) || !fs.existsSync(target)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(target)] ?? 'application/octet-stream' });
    fs.createReadStream(target).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const check = (ok, message) => { if (!ok) throw new Error(message); console.log(`ok  ${message}`); };

const server = await serve();
const home = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const outside = [];
const withBody = [];
page.on('request', (r) => {
  if (!r.url().startsWith(home) && !/^(data|blob):/.test(r.url())) outside.push(r.url());
  if (r.postData()) withBody.push(r.url());
});
page.on('pageerror', (e) => console.error('page error:', e.message));
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true }); };

try {
  await page.goto(home);
  await shot('1-start');
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  check((await page.inputValue('#text')) === 'Svar', 'answer column guessed');
  check((await page.inputValue('#person')) === 'IntervjuID', 'person column guessed');
  await shot('2-columns');
  const started = Date.now();
  await page.click('#go');
  await page.waitForSelector('.mosaic i.on', { timeout: 120000 });
  await shot('3-reading');
  await page.waitForSelector('.read .quote', { timeout: 300000 });
  console.log(`    reading took ${((Date.now() - started) / 1000).toFixed(0)} s`);
  check((await page.locator('.cards .card').count()) === 5, 'five similar answers shown');
  check((await page.locator('.localMap g[data-i]').count()) === 5, 'small map shows five answers');
  await shot('4-read');

  // Keyboard users keep their place: focus stays on the button they pressed.
  await page.focus('#nextUnread');
  await page.keyboard.press('Enter');
  check(await page.evaluate(() => document.activeElement?.id) === 'nextUnread', 'focus stays on Next unread after pressing it');
  await page.keyboard.press('k');
  check(await page.evaluate(() => document.activeElement?.id) === 'nextSimilar', 'K moves to the next similar answer and focuses its button');
  check((await page.textContent('#announce')).startsWith('Answer from'), 'screen readers hear which answer opened');

  // Press in place: the move buttons do not move, whatever the answer's length.
  const stays = async (selector, presses) => {
    const ys = [];
    for (let n = 0; n < presses; n++) {
      ys.push((await page.locator(selector).boundingBox()).y);
      await page.click(selector);
    }
    return Math.max(...ys) - Math.min(...ys);
  };
  check(await stays('#nextUnread', 10) <= 1, 'Next unread stays in place over 10 presses (laptop)');
  check(await stays('#nextSimilar', 10) <= 1, 'Next similar stays in place over 10 presses (laptop)');

  await page.fill('#themeName', 'Not understanding each other’s terms');
  await page.click('#newTheme button');
  check((await page.locator('.chip.on').count()) === 1, 'theme made with the current answer');
  await page.fill('#themeName', 'not understanding each other’s terms ');
  await page.click('#newTheme button');
  check((await page.textContent('#themeError')).includes('already a theme'), 'a second theme with the same name is refused');
  check((await page.locator('.chip').count()) === 1, 'no duplicate theme was made');
  await page.click('#nextSimilar');
  await page.click('.chip');
  check((await page.locator('.chip.on').count()) === 1, 'second answer tagged');
  const opened = await page.textContent('.meta');

  await page.click('[data-tab="grow"]');
  await page.waitForSelector('.proposal.first');
  await shot('5-grow');
  await page.keyboard.press('y');
  check((await page.locator('.grow .list .card').count()) === 3, 'Y confirms a proposal');
  await page.keyboard.press('n');
  check((await page.locator('.small', { hasText: 'you said no to 1' }).count()) === 1, 'N rejects a proposal');

  await page.fill('#codebookName', 'Workload');
  await page.click('#codebookTheme button');
  check((await page.locator('.picker .chip').count()) === 2, 'a codebook theme can be made without an answer');
  await page.click('#rename');
  await page.fill('#renameField', 'Uneven workload');
  await page.press('#renameField', 'Enter');
  check((await page.locator('.picker .chip', { hasText: 'Uneven workload' }).count()) === 1, 'a theme can be renamed');
  await page.click('#delete');
  check((await page.locator('.picker .chip').count()) === 1, 'a theme can be deleted');
  check(await page.evaluate(() => document.activeElement?.id) === 'undo', 'focus moves to Undo, not to the next Delete');
  await page.click('#undo');
  check((await page.locator('.picker .chip').count()) === 2, 'Undo brings the theme back');

  await page.click('[data-tab="unusual"]');
  check((await page.locator('.unusual .card').count()) > 10, 'unusual answers listed');
  await shot('6-unusual');

  await page.reload();
  check((await page.locator('.saved').count()) === 1, 'the start screen says the work is saved');
  await page.click('#tryTest');
  await page.click('#go');
  await page.waitForSelector('.read .quote', { timeout: 300000 });
  check((await page.locator('.chip').count()) === 2, 'themes come back after a reload');
  check((await page.textContent('.meta')) === opened, 'a return visit opens on the answer you were reading');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('7-phone');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!wide, 'no sideways scrolling on a phone');
  const headerAndTabs = await page.evaluate(() => document.querySelector('.tabs').getBoundingClientRect().bottom);
  check(headerAndTabs <= 120, `header and tabs fit in 120 px on a phone (${Math.round(headerAndTabs)})`);
  check(await stays('#nextUnread', 10) <= 1, 'Next unread stays in place over 10 presses (phone)');
  await page.locator('.cards .card').first().scrollIntoViewIfNeeded();
  await page.locator('.cards .card').first().click();
  const answerTop = await page.evaluate(() => document.querySelector('.answer').getBoundingClientRect().top);
  check(answerTop >= 0 && answerTop < 200, 'on a phone, the new answer starts in view after tapping a similar answer');

  check(outside.length === 0, `no requests to other websites (${outside.join(', ')})`);
  check(withBody.length === 0, 'no request carried a body');
  check((await page.textContent('#sentBytes')) === '0 bytes', 'live counter shows 0 bytes sent');
} finally {
  await browser.close();
  server.close();
}
