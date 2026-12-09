// Lane D, design round 63 (9 Dec 2026): motion shows where the thing the
// person acted on went; everything else stays still. One set of motion
// tokens; transform and box-shadow only; Reduce motion leaves an outline
// held until the next action instead of any movement.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const sheets = ['../src/styles.css', '../src/map/map.css', '../src/ui/computerTools/computerTools.css'].map(read).join('\n');

test('every duration and easing in the CSS comes from the motion tokens', () => {
  const uses = [...sheets.matchAll(/(?:transition|animation)(?:-duration)?:([^;}]+)/g)].map((m) => m[1].trim());
  assert.ok(uses.length >= 5);
  for (const use of uses) {
    if (/^none(!important)?$/.test(use)) continue;
    assert.doesNotMatch(use, /(^|[\s,])[\d.]+m?s\b/, `a duration written out: ${use}`);
    assert.doesNotMatch(use, /(?<![\w-])(ease|ease-in|ease-out|ease-in-out|linear)(?![\w-])/, `an easing written out: ${use}`);
  }
  assert.match(sheets, /--m-quick:120ms;--m-enter:200ms;--m-travel:300ms;--m-mark:1200ms;--ease-in:cubic-bezier\(\.2,0,0,1\)/);
});

test('motion moves things with transform and marks them with box-shadow, never layout', () => {
  const source = read('../src/ui/motion.js');
  const keys = [...source.matchAll(/\{\s*(\w+):/g)].map((m) => m[1]);
  const animated = new Set(keys.filter((k) => !['duration', 'easing', 'from', 'offset'].includes(k)));
  for (const key of animated) assert.ok(['transform', 'boxShadow', 'selector', 'froms'].includes(key), `animates ${key}`);
});

// A small stand-in for the browser, enough for motion.js.
function browser({ reduce = false } = {}) {
  const animations = [];
  const element = (box) => {
    const classes = new Set();
    return {
      box,
      classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c) },
      getBoundingClientRect: () => box,
      animate(frames, options) { const a = { frames, options, finish() {} }; animations.push(a); return a; },
      parentElement: null,
    };
  };
  globalThis.innerWidth = 1366;
  globalThis.innerHeight = 768;
  globalThis.matchMedia = (q) => ({ matches: reduce && q.includes('reduce') });
  globalThis.getComputedStyle = () => ({ getPropertyValue: (n) => ({ '--m-mark': '1200ms', '--m-travel': '300ms', '--ease-in': 'cubic-bezier(.2,0,0,1)', '--yellow': '#f9c943' })[n] ?? '' });
  globalThis.document = { documentElement: {}, querySelectorAll: () => [], getAnimations: () => [] };
  return { animations, element };
}
const box = (left, top) => ({ left, top, width: 100, height: 30, right: left + 100, bottom: top + 30 });

test('near: the thing is only marked; far: it travels from where it was', async () => {
  const { animations, element } = browser();
  const { travel } = await import(`../src/ui/motion.js?near=${Date.now()}`);
  travel(element(box(100, 100)), box(120, 140));
  assert.equal(animations.length, 1);
  assert.ok('boxShadow' in animations[0].frames[0], 'a mark');
  travel(element(box(900, 100)), box(100, 500));
  assert.equal(animations.length, 2);
  assert.equal(animations[1].frames[0].transform, 'translate(-800px, 400px)');
  assert.equal(animations[1].options.duration, 300);
});

test('with Reduce motion nothing moves: the mark is an outline held until the next action', async () => {
  const { animations, element } = browser({ reduce: true });
  const { travel, mark } = await import(`../src/ui/motion.js?reduce=${Date.now()}`);
  const moved = element(box(900, 100));
  travel(moved, box(100, 500));
  const coded = element(box(100, 100));
  mark(coded);
  assert.equal(animations.length, 0);
  assert.ok(moved.classList.contains('motionHeld'));
  assert.ok(coded.classList.contains('motionHeld'));
  assert.match(read('../src/styles.css'), /\.motionHeld\{box-shadow:0 0 0 3px var\(--hl,var\(--yellow\)\)\}/);
});

test('a cue plays once, after the redraw, and many things at once get one mark', async () => {
  const { animations, element } = browser();
  const { cueMotion, playCue } = await import(`../src/ui/motion.js?cue=${Date.now()}`);
  const parent = element(box(0, 0));
  const things = Array.from({ length: 20 }, (_, k) => Object.assign(element(box(10, 10 + k)), { parentElement: parent }));
  const root = { querySelector: (s) => things[Number(s.slice(1))] };
  cueMotion(things.map((_, k) => `#${k}`), { from: [] });
  playCue(root);
  assert.equal(animations.length, 1, 'one mark for 20 things');
  playCue(root);
  assert.equal(animations.length, 1, 'the cue is used up');
});
