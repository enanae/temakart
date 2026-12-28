// Plan 2, C7: the keyboard-only pass. On the coding screen of a route,
// each frequent job is done with keys alone, the way a keyboard-first
// person or a screen-reader user would, and checked by what it changed:
// the answer on screen, the codes on it, where the cursor is. The keys are
// the app's own (ui/keys.js, D3); a job with no key is reached with Tab,
// and the number of Tab presses is the measure.
//
// Starts with the cursor in the code field, as the coding screen opens.

const MOST_TABS = 80;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const answerText = (page) => page.evaluate(() => document.querySelector('.quote')?.textContent.trim().slice(0, 80) ?? '');
const focusId = (page) => page.evaluate(() => {
  const el = document.activeElement;
  return el?.id || el?.getAttribute('data-focus') || el?.tagName.toLowerCase() || '';
});
const codesOnAnswer = (page) => page.evaluate(() => [...document.querySelectorAll('#answerCodes > *')].map((t) => t.textContent.trim()));

async function toField(page) {
  await page.keyboard.press('Escape');
  await sleep(100);
  await page.keyboard.press('c');
  await sleep(200);
  return (await focusId(page)) === 'codeField';
}

// Where the coding screen puts the cursor when it opens or after Next
// answer; the jobs that start there start there.
// Where the field waits for a part of the answer (plan 6, week 4), the arrow
// key chooses a sentence first.
async function inField(page) {
  if (await page.evaluate(() => Boolean(document.querySelector('#codeField')?.readOnly))) {
    await page.locator('[data-focus="quote"]').filter({ visible: true }).first().focus();
    await page.keyboard.press('ArrowDown');
    await sleep(200);
  }
  await page.locator('#codeField').focus();
  await sleep(100);
}

// Tab presses from the code field until `selector` has the focus, going
// forward or back, whichever is shorter; null when Tab never gets there.
async function tabsTo(page, selector) {
  const counts = [];
  for (const key of ['Tab', 'Shift+Tab']) {
    await inField(page);
    let n = 0;
    for (; n < MOST_TABS; n++) {
      if (await page.evaluate((s) => document.activeElement?.matches(s), selector)) break;
      await page.keyboard.press(key);
    }
    if (n < MOST_TABS) counts.push(n);
  }
  return counts.length ? Math.min(...counts) : null;
}

// From the answer (after Esc), Tab presses until the code field has the cursor.
async function tabsFromAnswer(page) {
  await inField(page);
  await page.keyboard.press('Escape');
  for (let n = 0; n < MOST_TABS; n++) {
    if ((await focusId(page)) === 'codeField') return n;
    await page.keyboard.press('Tab');
  }
  return null;
}

// Each job: what it does with keys, and whether it worked.
const JOBS = [
  { id: 'field', name: 'Back to the code field from the answer (C)', run: async (page) => {
    await inField(page);
    const ok = await toField(page);
    const tabs = ok ? null : await tabsFromAnswer(page);
    // A keyboard path either way; C is the shorter promise (ui/keys.js).
    return { ok: ok || tabs !== null, keys: ok ? 'Esc, C' : tabs === null ? '' : `Esc, ${tabs} Tab`, tabs, note: ok ? '' : `C does not go there${tabs === null ? ', nor does Tab' : ''}` };
  } },
  { id: 'code', name: 'Code an answer and go on (Shift+Enter)', run: async (page) => {
    await inField(page);
    const before = await answerText(page);
    await page.keyboard.type('keys only');
    await page.keyboard.press('Shift+Enter');
    await sleep(500);
    // A fixed codebook (quantitative) asks before a new name is added; the
    // cursor is still in the field, and the two answers are the next Tab stops.
    if (await page.locator('#addToCodebook').count()) {
      await page.keyboard.press('Tab');
      while ((await focusId(page)) !== 'addToCodebook') await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await sleep(400);
      await page.keyboard.press('Shift+Enter');
      await sleep(500);
    }
    const after = await answerText(page);
    const focus = await focusId(page);
    const ok = after !== before && (focus === 'codeField' || focus === 'condensed-whole' || focus === 'quote');
    return { ok, keys: 'type, Shift+Enter', note: ok ? '' : `answer ${after === before ? 'did not change' : 'changed'}, cursor on ${focus}` };
  } },
  { id: 'reuse', name: 'Apply a code you have (type it, Enter)', run: async (page) => {
    await inField(page);
    await page.keyboard.type('keys only');
    await page.keyboard.press('Enter');
    await sleep(400);
    const ok = (await codesOnAnswer(page)).some((c) => c.includes('keys only'));
    return { ok, keys: 'type, Enter', note: ok ? '' : 'no "keys only" code on the answer' };
  } },
  { id: 'next', name: 'Next answer (J)', run: async (page) => {
    await page.keyboard.press('Escape');
    const before = await answerText(page);
    await page.keyboard.press('j');
    await sleep(400);
    const ok = (await answerText(page)) !== before;
    return { ok, keys: 'Esc, J', note: ok ? '' : 'the answer did not change' };
  } },
  { id: 'back', name: 'Back to the answer before (K)', run: async (page) => {
    await page.keyboard.press('Escape');
    const before = await answerText(page);
    await page.keyboard.press('k');
    await sleep(400);
    const ok = (await answerText(page)) !== before;
    return { ok, keys: 'Esc, K', note: ok ? '' : 'the answer did not change' };
  } },
  { id: 'memo', name: 'Write a memo on this answer (W)', run: async (page) => {
    await page.keyboard.press('Escape');
    await page.keyboard.press('w');
    await sleep(300);
    const focus = await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA');
    if (focus) await page.keyboard.press('Escape');
    await sleep(200);
    const stillOpen = await page.evaluate(() => [...document.querySelectorAll('textarea')].some((t) => t.getClientRects().length && t.closest('[data-memo-form], form')));
    const note = !focus ? 'no memo field took the cursor' : stillOpen ? 'Esc leaves the memo form open' : '';
    return { ok: focus, keys: 'Esc, W', note };
  } },
  { id: 'help', name: 'Open Help (Tab)', run: async (page) => {
    const tabs = await tabsTo(page, '#stepHelpBtn');
    return { ok: tabs !== null, keys: tabs === null ? '' : `${tabs} Tab`, tabs, note: tabs === null ? 'Tab never reaches Help' : '' };
  } },
  { id: 'moveOn', name: 'Go to the next step (Tab)', run: async (page) => {
    // Where the slot holds Again or Back, the job has no control here at
    // all; the mouse probe reports that, not this pass.
    if (!(await page.locator('#nextStep').filter({ visible: true }).count())) return { ok: true, keys: '', note: 'no Next step on this screen' };
    const tabs = await tabsTo(page, '#nextStep');
    return { ok: tabs !== null, keys: tabs === null ? '' : `${tabs} Tab`, tabs, note: tabs === null ? 'no Next step here, or Tab never reaches it' : '' };
  } },
];

// Key letters shown on the buttons once the keyboard is in use (keysInUse.js).
async function keysShown(page) {
  return page.evaluate(() => [...document.querySelectorAll('kbd.keyHint')].filter((k) => k.getClientRects().length && getComputedStyle(k).visibility !== 'hidden').map((k) => k.textContent.trim()));
}

export async function keysOnlyPass(page) {
  const jobs = [];
  for (const job of JOBS) {
    try { jobs.push({ id: job.id, name: job.name, ...await job.run(page) }); } catch (error) { jobs.push({ id: job.id, name: job.name, ok: false, note: error.message.split('\n')[0] }); }
  }
  return { jobs, shown: [...new Set(await keysShown(page))] };
}

export function keysLine(job) {
  return `${job.ok ? 'ok  ' : 'NO  '}${job.name}${job.keys ? `: ${job.keys}` : ''}${job.note ? ` (${job.note})` : ''}`;
}
