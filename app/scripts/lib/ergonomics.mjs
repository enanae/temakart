// Plan 2, story C1 (Ane, 9 Dec: "ergonomics of mouse movement and button
// use"): how far the hand travels for the jobs people do most, read from
// where the controls are on the screen, without pressing anything.
//
// For each job, the controls it presses in order. From their boxes:
// - pointer travel: the straight lines between their centres, in px;
// - Fitts's index of difficulty per move, log2(D / W + 1), with W the
//   target's width along the line the pointer comes in on (MacKenzie
//   1992), and its sum over the job;
// - presses, and hand switches between typing and the pointer;
// - whether every pressed control has a shortcut (a keyboard path);
// - targets under 24 px (WCAG 2.2, 2.5.8) and frequent targets under
//   40 px (a job's own targets).
// The route check measures the coding screen of every route (HANDS=1
// prints the table); walks read the same numbers.

export const SMALLEST = 24; // WCAG 2.2, 2.5.8 Target Size (Minimum)
export const FREQUENT_SMALLEST = 40; // a target pressed for every answer

const TYPE = 'type';
const PRESS = 'press';

// A step of a job: where it is, and whether the hand types there or presses.
// `keyed` names how the step is done from the keyboard when the control
// itself carries no aria-keyshortcuts (Enter in the code field adds it).
const step = (what, find, { act = PRESS, keyed = null } = {}) => ({ what, find, act, keyed });

const CODE_FIELD = { selector: '#codeField' };
const ADD_CODE = { selector: 'button.make', text: '^(Add|Apply) (code|category)' };
const NEXT_ANSWER = { selector: '#nextInOrder' };

// The coding screen's frequent jobs (plan 2, A2 measures the same five).
export const CODING_JOBS = [
  { id: 'code', name: 'Code an answer and go on', steps: [
    step('type a code', CODE_FIELD, { act: TYPE }),
    step('Add code', ADD_CODE, { keyed: 'Enter' }),
    step('Next answer', NEXT_ANSWER, { keyed: 'Shift+Enter' }), // adds and goes on (pilot P3)
    step('back to the code field', CODE_FIELD, { act: TYPE }),
  ] },
  { id: 'reuse', name: 'Apply a code from Your codes', steps: [
    step('the code field', CODE_FIELD, { act: TYPE }),
    step('a code in Your codes', { selector: '.codeRow' }),
  ],
  // Where Your codes is a closed tab beside Similar answers, the tab is one
  // more press first; the code's place is not known until it opens.
  closed: [
    step('the code field', CODE_FIELD, { act: TYPE }),
    step('the Your codes tab', { selector: '#side-codes' }),
  ] },
  { id: 'memo', name: 'Write a memo on this answer', steps: [
    step('the code field', CODE_FIELD, { act: TYPE }),
    step('Write a memo', { selector: 'button', text: '^Write a memo' }),
  ] },
  { id: 'moveOn', name: 'Go to the next step', steps: [
    step('the code field', CODE_FIELD, { act: TYPE }),
    step('Next step', { selector: '#nextStep' }),
  ] },
  { id: 'help', name: 'Open Help', steps: [
    step('the code field', CODE_FIELD, { act: TYPE }),
    step('Help', { selector: '#stepHelpBtn' }),
  ] },
];

// In the page: the box and key of each step's control, the first one
// shown. Returns null for a control the screen does not have.
export function locate(steps) {
  const shown = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  return steps.map(({ find }) => {
    const pattern = find.text ? new RegExp(find.text) : null;
    const el = [...document.querySelectorAll(find.selector)].find((x) => shown(x) && (!pattern || pattern.test(x.textContent.trim())));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, w: r.width, h: r.height, key: el.getAttribute('aria-keyshortcuts') };
  });
}

// In the page: every control shown whose smaller side is under `limit`.
export function smallTargets(limit) {
  const controls = document.querySelectorAll('button, a[href], input:not([type=hidden]), select, summary, [role=button], [role=tab]');
  return [...controls].map((el) => ({ el, r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.width > 0 && r.height > 0 && Math.min(r.width, r.height) < limit)
    .map(({ el, r }) => ({ text: (el.getAttribute('aria-label') || el.textContent).trim().replace(/\s+/g, ' ').slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) }));
}

const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

// The target's width along the line from `from` to `to` (MacKenzie 1992).
export function widthAlong(from, to) {
  const a = centre(from), b = centre(to);
  const dx = Math.abs(b.x - a.x), dy = Math.abs(b.y - a.y);
  if (dx === 0 && dy === 0) return Math.min(to.w, to.h);
  const across = dx === 0 ? Infinity : to.w * Math.hypot(dx, dy) / dx;
  const down = dy === 0 ? Infinity : to.h * Math.hypot(dx, dy) / dy;
  return Math.min(across, down);
}

export function move(from, to) {
  const a = centre(from), b = centre(to);
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  return { distance, fitts: Math.log2(distance / widthAlong(from, to) + 1) };
}

const handSwitches = (steps) => steps.slice(1).filter((s, i) => s.act !== steps[i].act).length;

// One job's numbers from its steps and their boxes. `missing` names the
// steps whose control is not on this screen; nothing else is counted then.
export function measureJob(job, boxes) {
  const missing = job.steps.filter((_, i) => !boxes[i]).map((s) => s.what);
  if (missing.length) return { id: job.id, name: job.name, missing };
  const moves = boxes.slice(1).map((box, i) => move(boxes[i], box));
  const pressed = job.steps.filter((s) => s.act === PRESS);
  const pressedBoxes = boxes.filter((_, i) => job.steps[i].act === PRESS);
  return {
    id: job.id,
    name: job.name,
    presses: pressed.length,
    travel: Math.round(moves.reduce((sum, m) => sum + m.distance, 0)),
    fitts: Number(moves.reduce((sum, m) => sum + m.fitts, 0).toFixed(2)),
    handSwitches: handSwitches(job.steps),
    keyboardPath: job.steps.every((s, i) => s.act === TYPE || s.keyed || boxes[i].key),
    smallFrequent: pressedBoxes.filter((b) => Math.min(b.w, b.h) < FREQUENT_SMALLEST).length,
  };
}

// The coding screen open in `page`: every job measured, plus the screen's
// targets under 24 px.
export async function measureCodingScreen(page) {
  const jobs = [];
  for (const job of CODING_JOBS) {
    const open = measureJob(job, await page.evaluate(locate, job.steps));
    const closed = open.missing && job.closed ? measureJob({ ...job, steps: job.closed }, await page.evaluate(locate, job.closed)) : null;
    jobs.push(closed && !closed.missing ? { ...closed, presses: closed.presses + 1, tabClosed: true } : open);
  }
  const small = await page.evaluate(smallTargets, SMALLEST);
  return { jobs, small };
}

export function jobLine(job) {
  if (job.missing) return `${job.name}: not on this screen (${job.missing.join(', ')})`;
  const keys = job.keyboardPath ? 'shortcut: yes' : 'shortcut: no';
  const first = job.tabClosed ? ' (Your codes is a closed tab: the travel is to the tab; the code is one more press)' : '';
  const small = job.smallFrequent ? `, ${job.smallFrequent} target${job.smallFrequent > 1 ? 's' : ''} under ${FREQUENT_SMALLEST} px` : '';
  return `${job.name}: ${job.presses} press${job.presses === 1 ? '' : 'es'}, ${job.travel} px, ${job.fitts} bits, ${job.handSwitches} hand switch${job.handSwitches === 1 ? '' : 'es'}, ${keys}${small}${first}`;
}
