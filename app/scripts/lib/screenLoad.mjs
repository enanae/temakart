// How much a screen asks of a person when it opens: words to read, things
// to press, doors that hide more, and how many filled (main) buttons compete.
// Counted as the person sees the screen on arrival, without scrolling, and
// for the whole page. The causes audit (6 Dec) found that the simulated
// walks missed what a first-time user meets: too many words and choices.
//
// Limits are per device. They are set so that the heaviest screens of
// 6 December fail (main a46cf18), about the top tenth for each count; lower
// them as the screens get lighter. Filled buttons: since design round 37 a
// full fill means "your next move" (ui/mainMove.js), so one per view.
export const LIMITS = {
  laptop: { wordsInView: 260, words: 500, controlsInView: 20, doors: 9, filledInView: 1 },
  phone: { wordsInView: 160, words: 600, controlsInView: 14, doors: 9, filledInView: 1 },
};
// The frame, counted once (see countScreen). Set over its heaviest count
// on 9 Dec (main 666a2a5), so that it cannot grow unseen.
export const FRAME = 'Frame: top bar and side list of steps';
export const FRAME_LIMITS = {
  laptop: { wordsInView: 120, words: 160, controlsInView: 16, doors: 7, filledInView: 1 },
  phone: { wordsInView: 110, words: 150, controlsInView: 16, doors: 7, filledInView: 1 },
};
// A screen whose job needs more than the usual limit has its own, with
// the reason, so that it still cannot grow unseen (six-week plan, week 3).
export const OWN_LIMITS = {
  // Design round A3 (Ane, 9 Dec: "Help them choose (no advice)"): the
  // procedures of a family are compared side by side, each with what it
  // does, its source, the material it was written for and when the computer
  // helps; those lines are what is compared. Heaviest on 14 Dec: 292 words
  // in view (grounded theory, five procedures, on the survey table).
  // Plan 5, week 5: the whole choice stands in one window, so what was a
  // screen further down now counts as in view (331 words in all, content
  // analysis with two questions; the page no longer scrolls to compare).
  'Method choice, method picked': { wordsInView: 340 },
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
// The survey table and the survey export on a laptop (routes.mjs, laptopShort, laptopSurvey) have the laptop's limits.
export function overLimits(counts, size, screen = '') {
  const usual = (screen === FRAME ? FRAME_LIMITS : LIMITS)[size.startsWith('laptop') ? 'laptop' : size];
  return Object.entries({ ...usual, ...(size === 'phone' ? {} : OWN_LIMITS[screen]) })
    .filter(([key, most]) => counts[key] > most)
    .map(([key, most]) => `${counts[key]} ${WHAT[key]} (limit ${most})`);
}

// Runs in the page. Text a person cannot see (closed folds, display:none,
// text only for screen readers) is not counted.
//
// Over-budget screens round (9 Dec): the frame (top bar, the side list of
// steps with the project's buttons, the version line) is on every screen
// and learnt once, so it is counted once, as its own row with its own
// limits (FRAME_LIMITS), not again on each screen: it took 6 of the 9
// closed menus a screen may have before the step began. An open side
// sheet (design round 29) is the screen the person asked for, and is
// counted on its own; the step behind it is measured as its own screen.
// Returns the screen's counts, with the frame's under `frame`.
export function countScreen() {
  const frame = [...document.querySelectorAll('.top, .foot, #stepHead, #routeList')];
  const inFrame = (el) => frame.some((f) => f.contains(el));
  // The computer's line ("Finding similar answers: 37%, ready in about 12
  // min") comes and goes by itself, so a frame could pass or fail by when it
  // was counted (22 Dec). On a laptop it is always counted, at its longest.
  const METER_WORDS = 9;
  const meter = document.querySelector('#computerMeter');
  const sheetBox = document.querySelector('.panelStack > .projectHistory:not([hidden]), .helpPanel:not([hidden])');
  const sheetShown = sheetBox && sheetBox.getBoundingClientRect().width > 0 && getComputedStyle(sheetBox).position === 'fixed';
  // One filled button per view (design round 37) holds for the whole page:
  // the step list's Next step can be the main move.
  const screen = sheetShown ? countIn((el) => sheetBox.contains(el))
    : { ...countIn((el) => !inFrame(el)), filledInView: countIn(() => true).filledInView };
  const held = countIn((el) => inFrame(el) && !(sheetShown && sheetBox.contains(el)) && !(innerWidth >= 1024 && meter?.contains(el)));
  const waits = innerWidth >= 1024 && meter ? METER_WORDS : 0;
  return { ...screen, frame: { ...held, wordsInView: held.wordsInView + waits, words: held.words + waits } };

  function countIn(within) {
  const height = innerHeight;
  const width = innerWidth;
  const inView = (r) => r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < height && r.right > 0 && r.left < width;
  // Chromium gives the content of a closed fold a box, though it is not on screen.
  const unseen = (el) => el.closest('script,style,.srOnly,[aria-hidden="true"],[hidden],details:not([open]) > :not(summary)');
  // The person's own text (the methods draft they edit, their data in the
  // analysis table: data-own) is what they are making, not words the app
  // asks them to read (Lane A and C, 9 Dec).
  const own = (el) => el.closest('textarea,[data-own]');
  const wordCount = (text) => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

  let words = 0;
  let wordsInView = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const count = wordCount(node.textContent);
    if (!count || !node.parentElement || unseen(node.parentElement) || own(node.parentElement) || !within(node.parentElement)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const lines = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    if (!lines.length || getComputedStyle(node.parentElement).visibility === 'hidden') continue;
    words += count;
    wordsInView += Math.round((count * lines.filter(inView).length) / lines.length);
  }

  const shown = (el) => !unseen(el) && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const controls = [...document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="radio"], [role="tab"], [role="checkbox"], [role="switch"]')]
    .filter((el) => shown(el) && !el.disabled && within(el));
  const controlsInView = controls.filter((el) => inView(el.getBoundingClientRect()));
  const summaries = [...document.querySelectorAll('details:not([open]) > summary')].filter((el) => shown(el) && within(el));
  const menus = controls.filter((el) => el.getAttribute('aria-expanded') === 'false');
  // A filled button: a full INTED colour behind it (a wash, white or grey is not).
  const FULL = ['rgb(0, 95, 148)', 'rgb(249, 201, 67)', 'rgb(111, 192, 207)', 'rgb(232, 130, 66)', 'rgb(222, 86, 103)'];
  const filledInView = controlsInView.filter((el) => el.matches('button, .btn') && FULL.includes(getComputedStyle(el).backgroundColor)).length;
  // A group moved through with the arrow keys (code lists, a set of
  // options) is one stop for the hand and the eye, as for Tab, and so is a
  // table of cells to press (the overview's data grid): each counts once.
  const GROUP = '[data-arrows],[role="radiogroup"],[role="tablist"],[role="grid"],table';
  const stops = (list) => new Set(list.map((el) => el.closest(GROUP) ?? el)).size;
  // The same holds for doors (round 19, Lane A): the codebook's list of
  // codes folds by the person's own categories, one arrow-key list, so its
  // folds are one door learnt once, not one per category (8 on a real-size
  // project). Folds and menus outside such a list each still count.
  const closedFolds = stops(summaries);
  // The grouping board's themes are such a list too (backlog 12.3): nine
  // closed themes are one door. What is folded inside a theme still counts.
  // So is "Show all 43" under each code beside a theme's definition (28 Dec).
  const repeated = ['.themeOpen', '[data-code-whole]'].map((door) => menus.filter((el) => el.matches(door)));
  const closedMenus = stops(menus.filter((el) => !repeated.flat().includes(el))) + repeated.filter((doors) => doors.length).length;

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
}
