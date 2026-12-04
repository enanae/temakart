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

// The method screen: "I'll choose the tools myself", with the computer
// helping while reading.
async function chooseOwnToolsWhileReading() {
  await page.click('[data-method="own"]');
  await page.click('[data-setting="help"]');
  await page.check('input[name="help"][value="while"]');
}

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
  check(/^Version [0-9a-f]{7}/.test(await page.textContent('#version')), 'the version is shown at the foot of the page');
  await page.waitForTimeout(500);
  check(await page.locator('#update').isHidden(), 'no update notice while this is the newest version');
  check((await page.locator('link[href^="app."][href$=".css"], script[src^="app."]').count()) === 2, 'the page loads fingerprinted app files');
  check((await page.locator('.where').count()) === 1, 'a fresh browser says themes are kept in this browser only');
  await shot('1-start');

  // A survey table made for people is unfolded on its own check screen.
  await page.click('#tryTable');
  await page.waitForSelector('#sheet');
  check((await page.textContent('.tableCheck .box:nth-child(2) h2')).startsWith('136 students, 257 answers'), 'the made-up survey table reads as 136 students and 257 answers');
  await page.mouse.move(0, 0); // the pointer would otherwise point at a cell too
  await page.focus('#sheet td[tabindex="0"]');
  await page.keyboard.press('ArrowRight');
  check((await page.textContent('#meaning')).includes('Cell C14 becomes'), 'arrow keys move through the sheet and say what a cell becomes');
  await shot('1b-table');
  await page.click('#back');
  await page.waitForSelector('#tryTest');
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  check((await page.inputValue('#text')) === 'Svar', 'answer column guessed');
  check((await page.inputValue('#person')) === 'IntervjuID', 'person column guessed');
  await page.waitForTimeout(500);
  check(!(await page.isChecked('#remember')), 'remembering the similar answers is off by default');
  await page.check('#remember');
  await shot('2-columns');
  const started = Date.now();
  await page.click('#go');

  // Asked once per project: which method? Nothing is picked in advance.
  // "I'll choose the tools myself" has every built tool on; the computer
  // helps while reading.
  await page.waitForSelector('.methodChoice');
  check(await page.isDisabled('#start'), 'method screen: nothing is picked in advance');
  await shot('2b-method');
  await chooseOwnToolsWhileReading();
  await page.click('#start');
  await page.waitForSelector('.mosaic i.on', { timeout: 120000 });
  await shot('3-reading');
  await page.click('#startNow');
  await page.waitForSelector('.route');
  check((await page.locator('.routeStep[aria-current="step"]').textContent()).includes('De-identify'), 'a new project starts at step 1, De-identify');
  check(await page.evaluate(() => document.activeElement?.classList.contains('deidRow')), 'focus lands on the first word to check');
  await page.click('[data-tool="similar"]');
  await page.waitForSelector('.read .quote');
  check(await page.isDisabled('#nextSimilar'), 'reading can start before similar answers are ready; Next similar waits');
  check((await page.textContent('.meaningWait [data-meaning-status]')).length > 10, 'progress shows where the similar answers will appear');
  await page.waitForSelector('.cards .card', { timeout: 300000 });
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

  // The whole map (epic G2): List is the default, M switches to the map.
  check(await page.getAttribute('[data-mapview="list"]', 'aria-pressed') === 'true', 'reading opens as a list');
  const readingNow = await page.textContent('.quote');
  await page.focus('.quote');
  await page.keyboard.press('m');
  await page.waitForSelector('.mapCaption', { timeout: 60000 });
  check(await page.getAttribute('[data-mapview="map"]', 'aria-pressed') === 'true', 'M shows the map');
  check(/Here, \d+% of each paragraph’s 5 closest/.test(await page.textContent('.mapCaption')), 'the caption gives this file’s own kept-neighbours figure');
  check((await page.locator('.mapNear').count()) === 5, 'the map opens on the answer being read, with its 5 closest listed');
  check((await page.textContent('.mapPicked .t')) === readingNow, 'the picked dot is the answer being read');
  await shot('4b-map');
  await page.focus('#mapCanvas');
  await page.keyboard.press('ArrowRight');
  const picked = await page.textContent('.mapPicked .t');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.read .quote');
  check((await page.textContent('.quote')) === picked, 'Enter on the map opens the picked answer in the list');
  await page.keyboard.press('m');
  await page.waitForSelector('#mapCanvas');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.read .quote');
  check(await page.evaluate(() => document.activeElement?.dataset.focus) === 'view-list', 'Esc goes back to the list, focus on List');
  await page.click('#historyToggle');
  { const trail = await page.textContent('#projectHistory'); check(/Whole map of [\d,]+ paragraphs laid out with UMAP/.test(trail), 'the audit trail has the map’s settings'); }
  await page.click('#historyToggle');

  // View B (epic G3): one small map per group, as a view in Compare groups.
  await page.click('[data-tool="compare"]');
  await page.click('[data-view="map"]');
  await page.waitForSelector('#groupMapCaption .mapCaption', { timeout: 60000 });
  const groupMaps = await page.locator('.groupMap canvas').count();
  check(groupMaps >= 2, `Compare groups shows one small map per group (${groupMaps})`);
  const firstMap = page.locator('.groupMap canvas').first();
  await firstMap.focus();
  await page.keyboard.press('ArrowRight');
  check((await page.textContent('#groupMapSide')).includes('in the file'), 'arrow keys pick an answer in a group map and show it beside the maps');
  await shot('4c-group-maps');
  await page.click('[data-view="categories"]');
  await page.click('[data-tool="similar"]');
  await page.waitForSelector('.read .quote');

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

  // Keyboard first: make a theme with Enter, then J moves on instead of typing into the field.
  await page.focus('#themeName');
  await page.keyboard.type('Keyboard theme');
  await page.keyboard.press('Enter');
  check((await page.evaluate(() => document.activeElement?.dataset.focus ?? '')).startsWith('chip-'), 'after Make theme, focus moves to the new theme tag');
  const beforeJ = await page.textContent('.meta');
  await page.keyboard.press('j');
  check((await page.textContent('.meta')) !== beforeJ && (await page.inputValue('#themeName')) === '', 'J moves to the next answer after making a theme');
  await page.keyboard.press('Shift+Tab'); // the tag before it, or the field: either way, then Tab into the field
  await page.focus('#themeName');
  await page.keyboard.type('half-typed');
  await page.keyboard.press('Escape');
  await page.keyboard.press('k');
  check((await page.inputValue('#themeName')) === '' && (await page.evaluate(() => document.activeElement?.id)) === 'nextSimilar', 'Esc leaves the theme field, then K works');
  await page.focus('[data-focus^="chip-"]');
  await page.keyboard.press('Enter');
  check((await page.locator('.chip.on').count()) === 1, 'Enter on a theme tag tags the answer');
  await page.keyboard.press('Enter');
  check((await page.locator('.chip.on').count()) === 0, 'Enter again takes the tag off');
  await page.click('[data-tool="growTheme"]');
  await page.click('#delete');
  await page.click('[data-tool="similar"]');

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
  let opened = await page.textContent('.meta');

  await page.click('[data-tool="growTheme"]');
  await page.waitForSelector('.proposal.first');
  await shot('5-grow');
  await page.keyboard.press('y');
  check((await page.locator('.grow .list .card').count()) === 3, 'Y confirms a proposal');
  check((await page.textContent('#announce')).startsWith('Added to'), 'a yes is read out');
  const afterYes = await page.evaluate(() => document.activeElement?.dataset.focus);
  check(afterYes === 'yes-0' || afterYes === 'proposalsEnd', 'after a yes, focus is on the next proposal');
  await page.keyboard.press('n');
  check((await page.locator('.small', { hasText: 'you said no to 1' }).count()) === 1, 'N rejects a proposal');
  check((await page.textContent('#announce')).startsWith('Left out of'), 'a no is read out');
  await page.click('#rejectedToggle');
  check((await page.locator('[data-sayyes]').count()) === 1, 'the answers said no to can be listed');
  await page.click('[data-sayyes]');
  check((await page.locator('.grow .list .card').count()) === 4, 'a no can be changed to yes');
  await page.locator('[data-takeout]').last().click();
  check((await page.locator('.grow .list .card').count()) === 3, 'a confirmed answer can be taken out');
  check((await page.textContent('#progress')).includes('paragraphs read'), 'progress shows one count, in paragraphs');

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
  await page.click('[data-tool="similar"]');
  for (let n = 0; n < 5; n++) await page.click('#nextUnread');
  opened = await page.textContent('.meta');
  await page.click('[data-tool="growTheme"]');
  check((await page.locator('#undo').count()) === 1, 'Undo is still there after reading on');
  await page.click('#undo');
  check((await page.locator('.picker .chip').count()) === 2, 'Undo brings the theme back');
  check((await page.textContent('#announce')).endsWith('is back.'), 'Undo is read out');
  check((await page.evaluate(() => document.activeElement?.dataset.focus ?? '')).startsWith('pick-'), 'after Undo, focus is on the theme that came back');

  await page.click('[data-tool="outliers"]');
  check((await page.locator('.unusual .card').count()) > 10, 'unusual answers listed');
  await shot('6-unusual');
  await page.click('[data-tool="similar"]'); // the next visit opens on this step

  await page.reload();
  check((await page.locator('.saved').count()) === 1, 'the start screen says the work is saved');
  await page.click('#tryTest');
  await page.waitForSelector('#go');
  await page.waitForFunction(() => document.querySelector('#remember')?.checked);
  const reopened = Date.now();
  await page.click('#go');
  await page.waitForSelector('.read .quote', { timeout: 300000 });
  check(Date.now() - reopened < 10000, `a remembered file opens in seconds (${((Date.now() - reopened) / 1000).toFixed(1)} s)`);
  check((await page.locator('.chip').count()) === 2, 'themes come back after a reload');
  check((await page.textContent('.meta')) === opened, 'a return visit opens on the answer you were reading');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('7-phone');
  const wide = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  check(!wide, 'no sideways scrolling on a phone');
  const route = await page.evaluate(() => { const r = document.querySelector('.route').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, h: innerHeight }; });
  check(route.bottom <= route.h + 1 && route.top >= route.h - 80, `on a phone the route sits at the bottom, in thumb reach (top ${Math.round(route.top)} of ${route.h})`);
  check(await stays('#nextUnread', 10) <= 1, 'Next unread stays in place over 10 presses (phone)');
  await page.locator('.cards .card').first().scrollIntoViewIfNeeded();
  await page.locator('.cards .card').first().click();
  const answerTop = await page.evaluate(() => document.querySelector('.answer').getBoundingClientRect().top);
  check(answerTop > -1 && answerTop < 200, `on a phone, the new answer starts in view after tapping a similar answer (top ${Math.round(answerTop)})`);

  check(await page.evaluate(() => document.querySelector('.cards').getBoundingClientRect().top < document.querySelector('.localMap').getBoundingClientRect().top), 'on a phone, similar answers come before the picture');

  // A laptop at 200 % zoom is a 640 x 400 window.
  await page.setViewportSize({ width: 640, height: 400 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const quoteTop = await page.evaluate(() => document.querySelector('.quote').getBoundingClientRect().top);
  check(quoteTop < 400, `at 200 % zoom the answer starts on the first screen (${Math.round(quoteTop)} px)`);
  await page.setViewportSize({ width: 1280, height: 900 });

  await page.goto(home);
  await page.click('[data-ask]');
  await page.click('[data-remove]');
  await page.waitForSelector('#removed:has-text("Removed")');
  check((await page.locator('.saved').count()) === 0 && (await page.textContent('#removed')).includes('Removed'), 'saved work can be removed from this browser');
  const readingsLeft = () => page.evaluate(() => new Promise((resolve) => {
    const request = indexedDB.open('temakart-readings');
    request.onsuccess = () => {
      const db = request.result;
      const count = db.transaction('paragraphs').objectStore('paragraphs').count();
      count.onsuccess = () => { resolve(count.result); db.close(); };
    };
  }));
  await page.waitForTimeout(300);
  check((await readingsLeft()) === 0, 'removing saved work also removes its remembered similar answers');

  // Code first: the made-up survey table, "After I have coded".
  await page.click('#tryTable');
  await page.waitForSelector('#sheet');
  check(/has a KODER column, with \d+ codes for \d+ students/.test(await page.textContent('#codesLine')), 'codes typed in the file are offered');
  await page.click('#bringCodes');
  check((await page.textContent('#codesLine')).includes('will be brought in'), 'Bring in these codes says how many will come');
  check(await page.evaluate(() => document.activeElement?.id) === 'bringCodes', 'focus stays on the codes button');
  await page.click('#go');
  await page.waitForSelector('.methodChoice');
  await page.click('[data-method="phen"]'); // phenomenography: the computer helps after coding
  await page.fill('#expectation', 'HF snakker om personlig utvikling.');
  await page.click('#start');
  await page.waitForSelector('.deidStep', { timeout: 10000 });
  check(await page.isVisible('.deidStep'), 'a new code-first project starts at step 1, De-identify');
  await page.click('.route [data-tool="readCode"]');
  await page.waitForSelector('.read2 .quote', { timeout: 10000 });
  check(/words? to check in step 1, De-identify/.test(await page.textContent('#deidReminder')), 'other steps point to De-identify while words are left');
  // The concordance (epic C1): U asks for a word; Esc gives focus back.
  await page.focus('.read2 .quote');
  await page.keyboard.press('u');
  check(await page.evaluate(() => document.activeElement?.id) === 'kwicWord', 'U opens the concordance and asks for a word');
  await page.keyboard.type('tverrfag');
  await page.keyboard.press('Enter');
  check(/\d+ uses in \d+ students/.test(await page.textContent('.kwicCount')), 'the concordance gives uses and students');
  check(await page.locator('.kwic thead th').count() === 3, 'the concordance is a table with words before, the word and words after');
  await page.keyboard.press('Escape');
  check(await page.isHidden('.kwicPanel') && await page.evaluate(() => document.activeElement?.classList.contains('quote')), 'Esc closes the concordance and focus goes back to the answer');
  check(true, 'after I have coded: reading starts at once, without waiting for the model');
  const meta = await page.textContent('.read2 .meta');
  check(/^Student \d{3} · faculty and year hidden while you code$/.test(meta), `groups are hidden while coding (${meta})`);
  check(!/HF|SV|MN|year/.test(await page.textContent('.read2 .answer .quote')), 'the answer shows no group');
  check((await page.locator('.read2 .other').count()) === 1, "the same student's other answer sits under the answer");
  await page.fill('#codeName', 'nytt blikk');
  await page.press('#codeName', 'Enter');
  await page.fill('#codeName', 'tid');
  await page.press('#codeName', 'Enter');
  const codesHere = await page.locator('#answerCodes .code').allTextContents();
  check(codesHere.some((c) => c.includes('nytt blikk')) && codesHere.some((c) => c.includes('tid')), 'an answer can have several codes');
  check(await page.evaluate(() => document.activeElement?.dataset.focus) === 'quote', 'after adding, focus goes back to the answer, so J, K and B work');
  check((await page.textContent('.mine')).includes('1 student'), 'your codes are counted by students');
  await page.press('#codeName', 'Escape');
  await page.keyboard.press('k');
  check(await page.evaluate(() => document.activeElement?.id) === 'nextInOrder', 'K moves to the next answer in mixed order');
  check(await stays('#nextInOrder', 5) <= 1, 'Next in mixed order stays in place over 5 presses');
  await page.fill('#codeName', 'ny');
  check((await page.locator('#codeList option[value="nytt blikk"]').count()) === 1, 'existing codes are offered while typing');
  await page.fill('#codeName', '');
  await shot('8-code');
  await page.waitForSelector('#mostDifferent:not([disabled])', { timeout: 300000 });
  check(true, 'Next most different comes alive once the computer has read the answers');
  check(/Looks familiar · /.test(await page.textContent('.variety')) && !/\d/.test(await page.textContent('.variety')), 'Looks familiar is words, not a number');
  await page.click('#mostDifferent');
  check(await stays('#mostDifferent', 5) <= 1, 'Next most different stays in place over 5 presses');
  check((await page.locator('.seal').count()) === 1, 'similar answers start sealed');
  await page.click('#openHere');
  check((await page.locator('.similarOpen .card').count()) === 5, 'opening shows five similar answers for this answer');
  await page.click('#nextInOrder');
  check((await page.locator('.seal').count()) === 1, 'the seal closes again on the next answer');
  // Codes to categories.
  await page.click('[data-tool="categories"]');
  await page.fill('#categoryName', 'Changing as a person');
  await page.press('#categoryName', 'Enter');
  check((await page.locator('.cat').count()) === 1, 'a category can be made');
  check(await page.evaluate(() => document.activeElement?.id) === 'categoryName', 'focus stays in the category name field');
  await page.click('.loose [data-drag]:has-text("nytt blikk")');
  await page.selectOption('#moveTo', { label: 'Changing as a person' });
  check((await page.locator('.cat [data-drag]').count()) === 1, 'a code moves into a category with “Move to”');
  check((await page.textContent('.cat .catFoot')).includes('1 student'), 'a category counts students');
  await page.locator('.loose [data-drag]').first().dragTo(page.locator('.cat'));
  check((await page.locator('.cat [data-drag]').count()) === 2, 'a code can be dragged into a category');
  await page.fill('[data-diff]', 'About who the student becomes.');
  await page.fill('#categoryName', 'Ready for working life');
  await page.press('#categoryName', 'Enter');
  await page.click('[data-view="map"]');
  check((await page.locator('.mapLines line').count()) === 0, 'the map has no line before anything is written');
  await page.fill('[data-pair]', 'now vs. later');
  await page.press('[data-pair]', 'Enter');
  check((await page.locator('.mapLines line').count()) === 1, 'writing what separates two categories draws their line');
  await shot('10-map');
  await page.click('[data-view="board"]');
  check((await page.inputValue('[data-diff]')) === 'About who the student becomes.', 'what makes a category different is kept');

  // Challenge a code.
  await page.click('[data-tool="negativeCases"]');
  await page.waitForSelector('#challengeCode');
  await page.selectOption('#challengeCode', 'nytt blikk');
  check((await page.locator('[data-focus="closeEnd"], #notThis').count()) >= 1, 'challenge shows answers close in meaning but not coded, or says there are none');
  if (await page.locator('#notThis').count()) {
    await page.fill('#closeWhy', 'about time, not a new view');
    await page.click('#notThis');
    check(['notThis', 'closeEnd'].includes(await page.evaluate(() => document.activeElement?.dataset.focus)), 'after "Not this", focus stays in the list');
  }
  await shot('11-challenge');

  // Compare groups: groups are shown here for the first time.
  await page.click('[data-tool="compare"]');
  await page.waitForSelector('.cmp');
  check((await page.locator('.cmp tbody tr, .cmp tr:has(.rowBtn)').count()) >= 2, 'compare shows one row per category');
  check((await page.locator('.cmp th[scope="col"]').count()) === 4, 'compare by faculty shows three groups');
  check((await page.locator('.cellBtn').allTextContents()).every((t) => /^(\d+ of \d+|not read yet)$/.test(t)), 'each cell counts students out of those read in the group');
  check((await page.locator('.cmp th[scope="col"] small:has-text("read")').count()) === 3, 'each group says how many students were read');
  check((await page.textContent('.cmpBody')).includes('HF snakker om personlig utvikling.'), 'what you expected sits beside the table');
  await page.click('.rowBtn >> nth=0');
  check((await page.locator('.dot').count()) === 136, 'choosing a category shows one dot per student');
  await page.click('.cellBtn >> nth=0');
  check(await page.evaluate(() => document.activeElement?.classList.contains('cellBtn')), 'focus stays on the chosen cell');
  check(/· \d+ students?$/.test((await page.textContent('.side .box:last-child b')).trim()), 'choosing a cell shows its answers');
  await page.click('[data-by="Year"]');
  check((await page.locator('.cmp th[scope="col"]').count()) === 4, 'compare by year shows three groups');
  await page.click('[data-focus="by-Both"]');
  check((await page.locator('.cmp th .few, .cmpBody .few').count()) >= 1, 'groups with few students read are marked, or one line says every group is small');
  check((await page.locator('[data-view="map"]').count()) === 0, 'in phenomenography the group maps are one switch away, not shown');
  // Epic C5: in phenomenography keywords and word frequencies are one
  // switch away; switched on, they show here and add no step.
  check((await page.locator('[data-view="words"], [data-view="counts"]').count()) === 0, 'in phenomenography keywords and word frequencies are one switch away');
  const stepsBefore = await page.locator('.route .routeStep').count();
  await page.click('#methodButton');
  await page.waitForSelector('#projectMethod .toolSwitch');
  await page.click('[data-tool-switch="keywords"]');
  await page.click('[data-tool-switch="wordCounts"]');
  await page.click('#methodButton');
  await page.waitForSelector('[data-view="counts"]');
  check((await page.locator('.route .routeStep').count()) === stepsBefore, 'switching on the corpus tools adds no step');
  // Keywords (epic C2): keyness for one group against the others.
  await page.click('[data-view="words"]');
  await page.waitForSelector('.keyWords');
  check(await page.evaluate(() => document.activeElement?.dataset.focus) === 'view-words', 'focus stays on Keywords (keyness)');
  check((await page.textContent('.keyWords')).includes('not likely by chance') || (await page.textContent('.keyWords')).includes('No word is used'), 'keywords say what they show in one line');
  // Word frequencies (epic C3): uses and students side by side, stop words left out.
  await page.click('[data-view="counts"]');
  await page.waitForSelector('.countTable');
  const countedWords = await page.locator('.countTable tbody th').allInnerTexts();
  check(countedWords.length > 0 && !countedWords.includes('og'), 'word frequencies leave out stop words such as og');
  await page.fill('#stopWord', 'og');
  await page.click('#stopCount');
  await page.waitForSelector('[data-count-again], .kwicFormList');
  check((await page.locator('.countTable tbody th').allInnerTexts()).includes('og'), 'a stop word can be counted after all');
  check(await page.evaluate(() => document.activeElement?.id) === 'stopWord', 'focus stays in the stop-word field');
  await page.click('#historyToggle');
  const corpusTrail = await page.textContent('#projectHistory');
  check(corpusTrail.includes('Used word frequencies') && corpusTrail.includes('list of 2026-12-04'), 'the audit trail says how word frequencies were made (C4)');
  check(corpusTrail.includes('Word frequencies: counted “og”, not a stop word'), 'the audit trail names a stop word counted after all');
  await page.click('#historyToggle');
  await page.click('[data-view="categories"]');
  await page.waitForSelector('.cmp');
  await page.click('#historyToggle');
  await page.keyboard.press('Escape');
  check(await page.locator('#projectHistory').isHidden(), 'Esc closes the project history');
  check(await page.evaluate(() => document.activeElement?.id) === 'historyToggle', 'after Esc, focus is back on Project history');
  await page.click('#historyToggle');
  await page.click('[data-tool="categories"]');
  check(await page.locator('#projectHistory').isHidden(), 'changing tab closes the project history');
  await shot('12-compare');

  await page.click('#historyToggle');
  const historyText = await page.textContent('#projectHistory');
  for (const line of ['Brought in 11 codes for 7 students from the KODER column of “Initial coding”', 'Chose when the computer helps: After I have coded', 'Chose the method: Phenomenography, Marton', 'Wrote down my preconceptions', 'Made the code “nytt blikk”', 'Showed similar answers for student', 'Made the category “Changing as a person”']) {
    check(historyText.includes(line), `project history: ${line}`);
  }
  await shot('9-history');
  const readWhileCoding = Number((await page.textContent('#progress')).match(/^\d+/)[0]);
  // De-identify is step 1 of every route (epic B4). It says pseudonymised,
  // never anonymised; J moves through the words and N marks one.
  await page.keyboard.press('Escape');
  check((await page.locator('.routeStep').first().textContent()).includes('De-identify'), 'De-identify is step 1 of the route');
  await page.click('[data-tool="deidentify"]');
  await page.waitForSelector('.deidStep');
  const deidText = await page.textContent('.deidStep');
  check(deidText.includes('pseudonymised') && !/(?<!not )anonymised/.test(deidText.replace('pseudonymised', '')), 'the De-identify step says pseudonymised, never that the text is anonymised');
  const before = await page.textContent('.deidProgress');
  if (await page.locator('.deidRow').count()) {
    await page.keyboard.press('j');
    await page.keyboard.press('n');
    check((await page.textContent('.deidProgress')) !== before, `N marks a word as not identifying (${before.trim()} before)`);
    // R replaces the word with a numbered placeholder (epic B2).
    const open = page.locator('.deidRow:not(.done)').first();
    const key = await open.getAttribute('data-key');
    await open.focus();
    await page.keyboard.press('r');
    const row = page.locator(`.deidRow[data-key="${key}"]`);
    check(/Replaced with \[(person|place|course|detail) \d+\]/.test(await row.textContent()), 'R replaces a word with a numbered placeholder');
    check(await row.locator('.deidContext .placeholder').count() === 1, 'the word shows as a placeholder tag in its context');
    await page.click(`[data-unreplace="${key}"]`);
    check(!(await row.textContent()).includes('Replaced with'), 'Undo shows the word again');
    // Use by use: one use replaced, the rest still undecided (epic B2).
    const byUse = page.locator('.deidRow:not(.done) [data-by-use]').first();
    if (await byUse.count()) {
      const word = await byUse.getAttribute('data-by-use');
      await byUse.click();
      const uses = page.locator(`.deidRow[data-key="${word}"] .deidUse`);
      await uses.first().locator('[data-choice="replace"]').click();
      check(await uses.first().locator('.placeholder').count() === 1 && await uses.nth(1).locator('.placeholder').count() === 0, 'use by use replaces only the use chosen');
      await page.click(`[data-unreplace="${word}"]`);
    }
  }
  await page.click('#historyToggle');
  check(!(await page.textContent('#projectHistory')).includes('Canvas-siden'), 'the audit trail never names a word found by de-identification');
  await page.keyboard.press('Escape');

  // The Method panel: a tool switched off leaves the route, keeps focus on
  // its switch, and comes back when switched on.
  await page.click('#methodButton');
  await page.waitForSelector('#projectMethod .toolSwitch');
  check(await page.getAttribute('#deidMarks', 'aria-checked') === 'false' && await page.locator('.toCheck').count() === 0, 'words to check get no mark while reading until the switch is on');
  await shot('13-method-panel');
  await page.click('[data-tool-switch="compare"]');
  check((await page.locator('.route [data-tool="compare"]').count()) === 0, 'switching a tool off takes its step out of the route');
  check(await page.evaluate(() => document.activeElement?.dataset.focus) === 'switch-compare', 'focus stays on the switch after switching');
  await page.click('[data-tool-switch="compare"]');
  check((await page.locator('.route [data-tool="compare"]').count()) === 1, 'switching it on again brings the step back');
  // How the computer helps is changed on the method screen; then the route
  // has a step for similar answers while reading.
  await page.click('#changeMethod');
  await page.click('[data-setting="help"]');
  await page.check('input[name="help"][value="while"]');
  await page.click('#start');
  await page.click('[data-tool="similar"]');
  await page.waitForSelector('.read .quote');
  const readAfterSwitch = Number((await page.textContent('#progress')).match(/^\d+/)[0]);
  check(readAfterSwitch >= readWhileCoding, `switching keeps what was read (${readWhileCoding} answers, ${readAfterSwitch} paragraphs)`);
  await page.click('#historyToggle');
  check((await page.textContent('#projectHistory')).includes('Switched when the computer helps to: While I read'), 'the help can be changed from the Method button, and the trail says so');
  await page.keyboard.press('Escape');
  await page.reload();
  await page.click('#tryTable');
  await page.click('#go');
  await page.waitForSelector('.read .quote, .read2 .quote', { timeout: 300000 });
  check((await page.locator('.methodChoice').count()) === 0, 'the method is asked once per project');

  // A newer version on the website: the page offers to reload.
  await page.route('**/version.json', (route) => route.fulfill({ contentType: 'application/json', body: '{"id":"newer00","date":"2026-12-31"}' }));
  await page.goto(home);
  await page.waitForSelector('#update:not([hidden])', { timeout: 5000 });
  check(true, 'a newer version on the website shows "Reload to update"');
  await page.unroute('**/version.json');

  check(outside.length === 0, `no requests to other websites (${outside.join(', ')})`);
  check(withBody.length === 0, 'no request carried a body');
  check((await page.textContent('#sentBytes')) === '0 bytes', 'live counter shows 0 bytes sent');
} finally {
  await browser.close();
  server.close();
}
