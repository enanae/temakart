// Lane D, design round 63 (9 Dec 2026): motion shows where the thing the
// person just acted on went, at the moment it went there; everything they
// did not act on stays still (layout-stability.md: nothing moves unless
// the person moved it).
//
// Decision D, "travel only where the eye cannot follow, mark everything
// else" (19-user walk, 14 of 19, trust 4.3 of 5):
//   near  the result lands within a glance of where the person pressed:
//         a highlighter mark that fades (afterglow: Baudisch and others
//         2006; the yellow fade, Linderman 2004)
//   far   another column or region, or out of view: the thing travels from
//         where it was (object constancy, Heer and Robertson 2007; FLIP),
//         then is marked
// Rules: transform and box-shadow only, so nothing reflows; motion never
// makes anyone wait (the result, focus and announcement are there at once,
// motion plays on top) and the next press or key finishes it; with Reduce
// motion nothing travels and the mark becomes an outline held until the
// next action (WCAG 2.3.3). Durations and easing are the tokens in
// styles.css (--m-travel, --m-mark, --ease-in).
//
//   cueMotion(selector, { from })  before the redraw an action causes:
//                                  what to show after it (a selector, or a
//                                  list of them) and the element (or list)
//                                  each thing was in before
//   playCue(root)                  after the redraw (Workspace render)
//   mark(element) / travel(element, fromBox)  for parts that draw themselves

const FAR = 250; // px: about one glance from where the person looked
const MOST = 12; // more things than this at once: marks only, no travel

import { matches } from './media.js';

const reduced = () => matches('(prefers-reduced-motion: reduce)');
const token = (name, fallback) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value.endsWith('ms') ? parseFloat(value) : fallback;
};
const ease = () => getComputedStyle(document.documentElement).getPropertyValue('--ease-in').trim() || 'ease-out';

let cue = null;

// One held outline at a time; the next action takes it off.
function release() {
  for (const el of document.querySelectorAll('.motionHeld')) el.classList.remove('motionHeld');
}
function finishAll() {
  for (const animation of document.getAnimations?.() ?? []) if (animation.id === 'motion') animation.finish();
}
const settle = () => { finishAll(); release(); };
const MODIFIER = /^(Shift|Control|Alt|AltGraph|Meta)$/;

// Called once by main.js. Capture: the next press or key finishes any
// motion and takes off a held mark before the action it starts runs.
export function watchMotion(doc = document) {
  doc.addEventListener('pointerdown', settle, true);
  doc.addEventListener('keydown', (event) => { if (!MODIFIER.test(event.key)) settle(); }, true);
}

export const whereIs = (el) => el?.getBoundingClientRect?.() ?? null;

// The mark's colour: the highlighter of the theme or category it sits in,
// else the INTED yellow.
function colourOf(el) {
  const style = getComputedStyle(el);
  return style.getPropertyValue('--hl').trim() || style.getPropertyValue('--yellow').trim() || '#f9c943';
}

export function mark(el) {
  if (!el) return;
  if (reduced()) { el.classList.add('motionHeld'); return; }
  const colour = colourOf(el);
  const animation = el.animate(
    [{ boxShadow: `0 0 0 4px ${colour}` }, { boxShadow: `0 0 0 4px ${colour}`, offset: 0.25 }, { boxShadow: '0 0 0 4px transparent' }],
    { duration: token('--m-mark', 1200), easing: ease() },
  );
  animation.id = 'motion';
}

const inView = (box) => box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
const far = (from, to) => !inView(from) || !inView(to)
  || Math.hypot(from.left + from.width / 2 - (to.left + to.width / 2), from.top + from.height / 2 - (to.top + to.height / 2)) > FAR;

// Travels from where it was if that is far, then marks; near, only marks.
export function travel(el, from) {
  if (!el) return;
  if (!from || reduced()) { mark(el); return; } // no layout read: nothing travels
  const to = el.getBoundingClientRect();
  if (!far(from, to)) { mark(el); return; }
  const animation = el.animate(
    [{ transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }, { transform: 'none' }],
    { duration: token('--m-travel', 300), easing: ease() },
  );
  animation.id = 'motion';
  animation.onfinish = () => mark(el);
}

// A side sheet the person opened slides in from the edge it lives on. Close is
// at once: a delayed hide would make focus wait.
export function enter(sheet, { fromLeft = false } = {}) {
  if (reduced()) return;
  const animation = sheet.animate([{ transform: `translateX(${fromLeft ? '-' : ''}100%)` }, { transform: 'none' }], { duration: token('--m-enter', 200), easing: ease() });
  animation.id = 'motion';
}

export function cueMotion(selector, { from = null } = {}) {
  const froms = (Array.isArray(from) ? from : [from]).map(whereIs);
  cue = { selector, froms };
}

// Two frames after the redraw: the workbench fits its panes a frame after
// a redraw (bench.js), and measuring before that made the browser anchor
// the scroll at the half-fitted layout (the code field moved 52 px).
export function playCue(root = document) {
  if (!cue) return;
  const { selector, froms } = cue;
  cue = null;
  const frame = globalThis.requestAnimationFrame ?? ((f) => f());
  frame(() => frame(() => show(root, selector, froms)));
}

function show(root, selector, froms) {
  // A list of selectors: one thing each, travelling from its own place.
  const found = Array.isArray(selector) ? selector.map((s) => root.querySelector(s)) : [root.querySelector(selector)];
  if (found.length > MOST) { mark(found.find(Boolean)?.parentElement); return; } // many at once: one mark
  found.forEach((el, k) => travel(el, froms[k] ?? null));
}
