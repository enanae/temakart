// Measures what moves on the screen when a person presses something
// (stillness sweep, route check). See scripts/stillness.mjs for why.

// A pressed control may move at most this far (HiLight: at most 1 px).
export const STILL_PX = 1;
// Text that stays the same may move at most this far before the eye loses
// its place (about a third of a line of body text).
export const MOVED_PX = 8;

// The computer's progress, which changes by itself while it works.
const PROGRESS = /Waits for the similar answers|Finding similar answers|ready in|\d+ ?%/;

// Every visible element with text of its own, in window coordinates.
// Runs in the page.
function snapshot(focusId) {
  const skip = 'header, footer, .topBar, #computerMeter, .computerMeter, [aria-hidden="true"], script, style, .srOnly';
  const blocks = [];
  const count = new Map();
  // The box that scrolls around a text, by its place and size: text
  // replaced inside a box that keeps its place and size pushes nothing
  // outside it (design round A2: the answer reads in a box of one height).
  // So does the line over the code field, with its buttons or without: it
  // keeps one height, and a change of that is still seen here.
  // Known by its first class: a later one can be a state (the answer's
  // fade where it is cut, plan 5 week 3), and says nothing of its place.
  const holders = new Map();
  const holderOf = (el) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (!holders.has(p)) {
        const o = getComputedStyle(p).overflowY;
        const r = p.getBoundingClientRect();
        holders.set(p, o === 'auto' || o === 'scroll' || p.matches('.codeWhat') ? `${p.tagName}.${p.classList[0] ?? ''}|${Math.round(r.top)}|${Math.round(r.height)}` : null);
      }
      if (holders.get(p)) return holders.get(p);
    }
    return null;
  };
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest(skip)) continue;
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/\s+/g, ' ').trim();
    if (!own) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
    const base = `${el.tagName}|${own.slice(0, 100)}`;
    const n = count.get(base) ?? 0;
    count.set(base, n + 1);
    blocks.push({ base, key: `${base}|${n}`, text: own.slice(0, 60), long: own.length, top: r.top, left: r.left, right: r.right, bottom: r.bottom, pressed: Boolean(el.closest('[data-still-pressed]')), holder: holderOf(el) });
  }
  // A text that shows more than once (Open the answer, Details) cannot be
  // told apart when one before it goes away: such blocks are not compared.
  for (const b of blocks) b.unique = count.get(b.base) === 1;
  // The pressed control, or after a redraw the control with the same
  // data-focus name (the app's own name for it, kept across redraws).
  const el = document.querySelector('[data-still-pressed]') ?? (focusId ? document.querySelector(`[data-focus="${CSS.escape(focusId)}"]`) : null);
  const pressed = el?.getBoundingClientRect();
  const a = document.activeElement;
  const f = a && a !== document.body ? a.getBoundingClientRect() : null;
  return {
    blocks,
    pressed: pressed && pressed.width ? { top: pressed.top, left: pressed.left } : null,
    focus: f ? { what: `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ''} ${(a.innerText || a.getAttribute('aria-label') || a.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 30)}`, top: f.top, left: f.left, bottom: f.bottom, right: f.right } : null,
    scrollY,
    height: innerHeight,
  };
}

// Union length of vertical intervals.
function covered(intervals) {
  let total = 0;
  let end = -Infinity;
  for (const [a, b] of intervals.sort((x, y) => x[0] - y[0])) {
    if (b <= end) continue;
    total += b - Math.max(a, end);
    end = b;
  }
  return Math.round(total);
}

// Where a control is. A screen that draws itself again (a count, a list)
// replaces its buttons, and a box asked for in that instant is empty though
// the button never left the screen (CI, 22 Dec, ta/codebook). So an empty
// answer is asked again; a control that is really gone still has none.
async function boxOf(page, target, within = 2000) {
  const until = Date.now() + within;
  let box = await target.boundingBox();
  while (!box && Date.now() < until) {
    await page.waitForTimeout(50);
    box = await target.boundingBox();
  }
  return box;
}

// Presses target with a real pointer (or a key, with key set, into the
// focused target) and says what moved. Returns
// { pressed: px | null (gone), moved: { px, text } (above the pointer),
// pushed: { px, text } (below it), above: px, scroll: px, focus: { what, d } }.
export async function measureStill(page, target, { wait = 700, key = null } = {}) {
  // A person scrolls a control into view before pressing it.
  await target.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(150);
  const box = await boxOf(page, target);
  if (!box) throw new Error(`not on the screen: ${target}`);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const focusId = await target.evaluate((el) => { el.dataset.stillPressed = '1'; return el.dataset.focus ?? null; });
  // The screen settles first (a list that opens on typing, a count), so
  // only what the press itself moves is measured.
  if (key) { await target.focus(); await page.waitForTimeout(400); }
  else {
    await page.mouse.move(x, y);
    await page.waitForTimeout(250);
  }
  const watch = () => (process.env.STILL_WATCH ? page.evaluate(([sel, text]) => [...document.querySelectorAll(sel)].slice(0, 6).map((e) => `${e.className}:${Math.round(e.getBoundingClientRect().top)}+${Math.round(e.getBoundingClientRect().height)} [${getComputedStyle(e).borderTopWidth} ${getComputedStyle(e).paddingTop} ${getComputedStyle(e).outlineStyle}] ${text ? e.textContent.trim().slice(0, 80) : ''}`).join(' '), [process.env.STILL_WATCH, Boolean(process.env.STILL_TEXT)]) : null);
  const watched = await watch();
  if (process.env.STILL_CROP) await page.screenshot({ path: `${process.env.STILL_CROP}-before.png` });
  const before = await page.evaluate(snapshot, focusId);
  if (key) await page.keyboard.press(key);
  else await page.mouse.click(x, y);
  await page.waitForTimeout(wait);
  const after = await page.evaluate(snapshot, focusId);
  if (process.env.STILL_CROP) await page.screenshot({ path: `${process.env.STILL_CROP}-after.png` });
  if (process.env.STILL_WATCH) console.log('WATCH', watched, '=>', await watch());
  await page.evaluate(() => document.querySelector('[data-still-pressed]')?.removeAttribute('data-still-pressed')).catch(() => {});

  const was = new Map(before.blocks.map((b) => [b.key, b]));
  const now = new Map(after.blocks.map((b) => [b.key, b]));
  const inView = (b, h) => b.bottom > 0 && b.top < h;
  // The same text in a new place: above or level with the pointer (what
  // the person was reading moved), or below it (pushed by something that
  // opened in between).
  let moved = { px: 0, text: '' };
  let pushed = { px: 0, text: '' };
  for (const [k, b] of was) {
    const c = now.get(k);
    if (!c || !b.unique || !c.unique || b.pressed || c.pressed || b.long < 12 || !inView(b, before.height) || PROGRESS.test(b.text)) continue;
    const px = Math.round(Math.max(Math.abs(c.top - b.top), Math.abs(c.left - b.left)));
    const seen = { px, text: b.text, from: Math.round(b.top), to: Math.round(c.top) };
    if (b.top > y + 20) { if (px > pushed.px) pushed = seen; } else if (px > moved.px) moved = seen;
  }
  // Text that came or went above the pointer, in view: it pushes or pulls
  // what the person is reading.
  // Only text wholly above the pressed control and in its column counts
  // (a message beside it, or a panel in another column, does not), and
  // not the computer's progress line.
  const top = y - box.height / 2;
  const inColumn = (b) => b.left < box.x + box.width && b.right > box.x;
  const holdersBefore = new Set(before.blocks.map((b) => b.holder));
  const heldStill = (b) => b.holder && holdersBefore.has(b.holder) && after.blocks.some((c) => c.holder === b.holder);
  const counts = (b, h) => b.unique && !b.pressed && b.bottom <= top && inColumn(b) && inView(b, h) && !PROGRESS.test(b.text) && !heldStill(b);
  const gone = before.blocks.filter((b) => !now.has(b.key) && counts(b, before.height));
  const came = after.blocks.filter((b) => !was.has(b.key) && counts(b, after.height));
  const changed = [...gone, ...came];
  // Text swapped for text of the same height (a count, a label) moves
  // nothing; what counts is the height that came or went.
  const above = Math.abs(covered(came.map((b) => [b.top, b.bottom])) - covered(gone.map((b) => [b.top, b.bottom])));
  // The pressed control, or, when the screen was drawn again, the control
  // with the same words in the same order.
  const again = focusId ? null : before.blocks.filter((b) => b.pressed).map((b) => [b, now.get(b.key)]).find(([, c]) => c);
  const pressed = before.pressed && after.pressed
    ? Math.round(Math.max(Math.abs(after.pressed.top - before.pressed.top), Math.abs(after.pressed.left - before.pressed.left)))
    : again ? Math.round(Math.max(Math.abs(again[1].top - again[0].top), Math.abs(again[1].left - again[0].left))) : null;
  if (process.env.STILL_DEBUG) console.log('STILL', JSON.stringify({ before: before.pressed, after: after.pressed, moved: [...was].filter(([k, b]) => now.get(k) && Math.abs(now.get(k).top - b.top) > 1).slice(0, 8).map(([k, b]) => [b.text.slice(0, 30), Math.round(b.top), Math.round(now.get(k).top)]) }));
  const f = after.focus;
  const focus = f ? { what: f.what, d: Math.round(Math.hypot(Math.max(f.left - x, 0, x - f.right), Math.max(f.top - y, 0, y - f.bottom))) } : { what: 'nothing', d: null };
  return { pressed, moved, pushed, above, aboveText: changed.slice(0, 3).map((b) => b.text), scroll: Math.round(after.scrollY - before.scrollY), focus };
}
