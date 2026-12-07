// Design round 32 (Ane, 7 Dec 2026): "what do the users need to keep in
// sight, and what is okay to be scrolling through?" A workbench screen
// fits the window on a laptop: its head and toolbars stay put, and only
// its panes scroll, each inside itself, so nothing is cut off at the
// bottom and the whole bench is in view. A screen opts in by marking its
// split view .bench and the parts that scroll .pane. Documents (overview,
// report) keep scrolling as pages.
import { $ } from './dom.js';

export const BENCH = '(min-width: 1024px) and (min-height: 560px)';
const GAP_BELOW = 16;

// The panes' height: the window, less what sits above the step's body.
export function fitBench(container) {
  const work = $('.work', container);
  const body = $('#tabBody', container);
  if (!work || !body) return;
  const on = Boolean($('.bench', body)) && matchMedia(BENCH).matches && !work.classList.contains('atHome');
  work.classList.toggle('fit', on);
  document.body.classList.toggle('benchFit', on);
  if (!on) { body.style.removeProperty('--benchH'); return; }
  const top = body.getBoundingClientRect().top + window.scrollY;
  body.style.setProperty('--benchH', `${Math.max(320, Math.floor(window.innerHeight - top - GAP_BELOW))}px`);
}

// Fits again when the window changes or anything above the body grows
// (Help opened, a panel shown).
let watched = null;
export function watchBench(container) {
  if (watched) { watched.observer.disconnect(); window.removeEventListener('resize', watched.fit); }
  const fit = () => fitBench(container);
  const observer = new ResizeObserver(fit);
  for (const part of container.querySelectorAll('#stepHead, .workInfo, .projectPanels')) observer.observe(part);
  window.addEventListener('resize', fit);
  watched = { observer, fit };
}

// Keeps an element in view in the pane that holds it, or in the window.
export function keepInView(element, block = 'center') {
  const pane = element.closest('.work.fit .pane');
  const frame = pane ? pane.getBoundingClientRect() : { top: 0, bottom: window.innerHeight, height: window.innerHeight };
  const box = element.getBoundingClientRect();
  if (box.top < frame.top || box.bottom > frame.bottom) element.scrollIntoView({ block: box.height > frame.height ? 'start' : block });
}
