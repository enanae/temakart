// How much a screen asks of a person when it opens: words to read, things
// to press, doors that hide more, and how many filled (main) buttons compete.
// Counted as the person sees the screen on arrival, without scrolling, and
// for the whole page. The causes audit (6 Dec) found that the simulated
// walks missed what a first-time user meets: too many words and choices.
//
// Limits are per device. They are set so that the heaviest screens of
// 6 December fail (main a46cf18), about the top tenth for each count; lower
// them as the screens get lighter. Filled buttons: Next is filled on every
// step, so 2 means a second main action competes with it; counted, not yet
// held to one.
export const LIMITS = {
  laptop: { wordsInView: 260, words: 500, controlsInView: 20, doors: 9, filledInView: 2 },
  phone: { wordsInView: 160, words: 600, controlsInView: 14, doors: 9, filledInView: 2 },
};
// Presses from the start screen to the first code, in any route.
export const MOST_PRESSES_TO_FIRST_CODE = 10;

const WHAT = {
  wordsInView: 'words in the first view',
  words: 'words on the page',
  controlsInView: 'things to press in the first view (an arrow-key group counts once)',
  doors: 'closed folds and menus',
  filledInView: 'filled buttons in the first view',
};

// The parts of a screen over its limits, in words.
export function overLimits(counts, size) {
  return Object.entries(LIMITS[size])
    .filter(([key, most]) => counts[key] > most)
    .map(([key, most]) => `${counts[key]} ${WHAT[key]} (limit ${most})`);
}

// Runs in the page. Text a person cannot see (closed folds, display:none,
// text only for screen readers) is not counted.
export function countScreen() {
  const height = innerHeight;
  const width = innerWidth;
  const inView = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < height && r.right > 0 && r.left < width;
  // Chromium gives the content of a closed fold a box, though it is not on screen.
  const unseen = (el) => el.closest('script,style,.srOnly,[aria-hidden="true"],[hidden],details:not([open]) > :not(summary)');
  const wordCount = (text) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

  let words = 0;
  let wordsInView = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const count = wordCount(node.textContent);
    if (!count || !node.parentElement || unseen(node.parentElement)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!lines.length || getComputedStyle(node.parentElement).visibility === 'hidden') continue;
    words += count;
    wordsInView += Math.round((count * lines.filter(inView).length) / lines.length);
  }

  const shown = (el) => !unseen(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const controls = [...document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="radio"], [role="tab"], [role="checkbox"], [role="switch"]')]
    .filter((el) => shown(el) && !el.disabled);
  const controlsInView = controls.filter((el) => inView(el.getBoundingClientRect()));
  const closedFolds = [...document.querySelectorAll('details:not([open]) > summary')].filter(shown).length;
  const closedMenus = controls.filter((el) => el.getAttribute('aria-expanded') === 'false').length;
  // A filled button: a dark background behind light text.
  const dark = (colour) => {
    const [r, g, b, a = 1] = (colour.match(/[\d.]+/g) ?? []).map(Number);
    return a > 0.5 && 0.299 * r + 0.587 * g + 0.114 * b < 128;
  };
  const filledInView = controlsInView.filter((el) => el.tagName === 'BUTTON' && dark(getComputedStyle(el).backgroundColor)).length;
  // A group moved through with the arrow keys (code lists, a set of
  // options) is one stop for the hand and the eye, as for Tab, and so is a
  // table of cells to press (the overview's data grid): each counts once.
  const GROUP = '[data-arrows],[role="radiogroup"],[role="tablist"],[role="grid"],table';
  const stops = (list) => new Set(list.map((el) => el.closest(GROUP) ?? el)).size;

  return {
    wordsInView,
    words,
    screens: Math.round((document.documentElement.scrollHeight / height) * 10) / 10,
    controlsInView: stops(controlsInView),
    controls: stops(controls),
    doors: closedFolds + closedMenus,
    filledInView,
  };
}
