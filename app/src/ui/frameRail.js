// Design round 29 (7 Dec 2026, round 11 problems 1 and 6; Ane's brief:
// trust the path without text in front of you, and respect people who
// know their method). On a laptop the row of steps becomes a lasting list
// at the left of every step: the method and its source at the top, a ring
// on each step that fills with its work (design round 33), how far the current step is, and the
// project's Memos, Method and Audit trail at its foot. Every row stays
// pressable, in any order. On the Project overview the list is not shown:
// the overview's own picture of the steps is the large version of it.
import { $, $$, esc } from './dom.js';
import { methodById, kindOf } from '../core/methods.js';
import { stepStatus } from './stepStatus.js';
import { stepProgress, ringSvg, progressWords, isFull, isView, isStarted, sampleOf, stepCount } from './stepProgress.js';
import { markThings, fitRailThings } from './stepThings.js';
import { mark } from './motion.js';
import { setForward, loopStartOf } from './routeBar.js';

export const WIDE = '(min-width: 1024px)';

// The top of the list: the method, and whose method it is.
export function railHeadHtml(project) {
  const method = project.method && methodById(project.method.id);
  if (!method) return '';
  // Round 79: while the way waits until step 2, no kind is named.
  const kind = project.method.pending ? null : kindOf(method, project.method.kind);
  return `<p class="railMethod"><b>${esc(method.name)}</b>${kind?.cite ? `<span class="small">${esc(kind.cite)}</span>` : ''}</p>`;
}

// Each draw: a ring on each step that fills with the work done there
// (design round 33; it replaced the "been here" tick of design round 29,
// which three fresh-eyes reviewers read as "done"), the current step's
// measure, and where the project's buttons sit.
export function markRail(container, ws) {
  const { steps, current } = ws.routeNav;
  for (const button of $$('.routeStep', container)) {
    const i = Number(button.dataset.step);
    const step = steps[i];
    const tick = $('.railTick', button);
    if (tick) tick.hidden = true;
    button.classList.toggle('visited', false);
    if (step.home && step.number) {
      let progress = { worked: false };
      try { progress = stepProgress(ws, step); } catch { /* counts not ready yet: an empty ring */ }
      let ring = $('.railRing', button);
      if (!ring) { ring = document.createElement('span'); ring.className = 'railRing'; button.prepend(ring); }
      ring.innerHTML = `${ringSvg(progress, step.number)}<span class="srOnly">${progressWords(progress)},</span>`;
    }
    const measure = button.parentElement.querySelector('.stepMeasure');
    if (!measure) continue;
    // The guidelines round (8 Dec): the step's own things replace its count line.
    const things = i === current && matchMedia(WIDE).matches && markThings(container, ws, button.parentElement);
    if (!things) button.parentElement.querySelector('.railThings')?.remove();
    const text = i === current && !things ? measureOf(ws, step) : '';
    // Each fact on a line of its own ("12 of 200 answers coded" / "5 codes"),
    // so the line count never changes as a number grows or shrinks and the
    // steps under it stay still (CI, 8 Dec: "0 codes" to "1 code" unwrapped).
    measure.innerHTML = text.split(', ').map((part) => `<span>${esc(part)}</span>`).join('');
    measure.hidden = !text;
  }
  markCountLine(container, ws);
  markWayPending(container, ws);
  markBracket(container, ws); // before Next: the round's marks reach the bracket's foot
  markNext(container, ws);
  placeProjectButtons(container);
  fitRailThings(container);
}

// Round 79: while the way (kind) waits until step 2, the list shows only
// De-identify (the steps after it depend on the way), and Next says what
// comes next: the choice.
function markWayPending(container, ws) {
  const pending = Boolean(ws.project.method?.pending);
  container.classList.toggle('wayPending', pending);
  const next = $('#nextStep', container);
  if (pending && next) setForward(next, ws.project.method.pending === 'kind' ? 'Next: Choose how you get there' : 'Next: Choose where your codes come from');
}

// Design round 49 (8 Dec 2026, round 15 cause 1): whatever the method
// repeats is drawn in the list of steps as one bracket, a labelled group.
// A defined loop is bracketed over its steps and named "Round N"; while the
// first sample is open the label names it in students. A method that has a
// first sample but no defined loop (Elo and Kyngäs, Graneheim and Lundman:
// free loops) gets the bracket over the sample's steps up to the codebook.
// The bracket's foot holds the one move on to the remaining answers, unless
// the method has its own step for it (core/firstSample.js bracketOf).
import { bracketOf } from '../core/firstSample.js';

export { bracketOf };

// Lane A (A3 cause 4, 9 Dec): the sample is named in both units the steps
// count in, students and answers, so "1 of 119 answers" under it agrees
// with "20 of 200 students" above it. answers: the sample's answers, or null.
export function bracketLabel(bracket, project, answers = null) {
  const sample = project.activeSample;
  const students = sample ? `${sample.students.length} of ${sample.of} students${answers ? ` · ${answers} answers` : ''}` : '';
  if (!bracket.loop) return `First sample · ${students}`;
  const after = !sample && project.firstSample?.done && project.round === 2 ? ' · the remaining answers' : '';
  return `Round ${project.round}${sample ? ` · first sample, ${students}` : after}`;
}

function markBracket(container, ws) {
  for (const old of $$('.bracketLabel, .bracketFoot', container)) old.remove();
  for (const li of $$('#routeList li.inBracket', container)) li.classList.remove('inBracket', 'bracketLast');
  for (const button of $$('.routeStep[aria-describedby="bracketLabel"]', container)) button.removeAttribute('aria-describedby');
  if (!matchMedia(WIDE).matches) return;
  const sample = ws.project.activeSample;
  const bracket = bracketOf(ws.routeNav.steps, sample);
  if (!bracket) return;
  const rows = $$('.routeStep', container)
    .filter((button) => Number(button.dataset.step) >= bracket.from && Number(button.dataset.step) <= bracket.to)
    .map((button) => button.parentElement);
  if (!rows.length) return;
  // The screen reader user's condition in the walk: each step in the
  // bracket is described by the bracket's label, so the group is heard.
  for (const li of rows) {
    li.classList.add('inBracket');
    $('.routeStep', li).setAttribute('aria-describedby', 'bracketLabel');
  }
  const label = document.createElement('li');
  label.className = 'bracketLabel inBracket';
  label.id = 'bracketLabel';
  label.textContent = bracketLabel(bracket, ws.project, sampleOf(ws)?.length ?? null);
  rows[0].before(label);
  if (!(bracket.foot && sample && ws.codeRemaining)) { rows.at(-1).classList.add('bracketLast'); return; }
  const left = ws.answers.length - ws.sampleAnswers().length;
  const foot = document.createElement('li');
  foot.className = 'bracketFoot inBracket bracketLast';
  foot.setAttribute('data-arrow-item', '');
  foot.innerHTML = `<button class="btn small" id="codeRemaining" data-focus="codeRemaining" title="${left.toLocaleString('en-GB')} answers from the other ${sample.of - sample.students.length} students">Code the remaining answers</button>`;
  rows.at(-1).after(foot);
  $('#codeRemaining', foot).onclick = () => {
    if (bracket.loop) ws.project.startRound('First sample');
    ws.codeRemaining();
  };
}

// Design round 33: Next is the filled (main) button only once this step's
// work is done: its ring is full, or a step with no count holds work. Until
// then it is plain like Overview, and still pressable, so the method's
// order guides without stopping anyone.
function markNext(container, ws) {
  const next = $('#nextStep', container);
  const step = ws.routeNav.steps[ws.routeNav.current];
  if (!next || !step) return;
  let progress = { worked: false };
  try { progress = stepProgress(ws, step); } catch { /* counts not ready yet */ }
  const ready = !matchMedia(WIDE).matches || isView(step.tool) || (progress.share !== undefined ? isFull(progress) : progress.worked); // laptop first (Ane, 7 Dec): phones keep their look
  if (ready) delete next.dataset.notReady; else next.dataset.notReady = '';
  // Design round 42: a full count makes the next step the main move.
  if (matchMedia(WIDE).matches && isFull(progress)) next.dataset.stepDone = ''; else delete next.dataset.stepDone;
  noteFinished(container, ws, isFull(progress));
  let input = matchMedia(WIDE).matches ? thinInput(ws) : -1;
  const round = roundDoor(ws);
  markAfterRound(next, ws, round);
  // Round 78, round 77: one door to a step. A round that goes back to the
  // step this one is built on takes the slot; no second "Back" to it.
  if (input >= 0 && input === round) input = -1;
  markInputBack(container, ws, input, isStarted(progress));
  markRoundRow(container, ws, round);
  markNextRuler(next, ws, step, input);
}

// Round 78 (first-hour re-measure, 9 Dec; fresh eyes 3 of 3): at the last
// step of the first sample's bracket, "Next: Second coder" at 0 of 119 read
// as a way past the sample and its revision. While the bracket's foot holds
// the move on to the remaining answers, the step after the round is not
// offered in the step head; the step list still opens every step.
export function afterRound(ws) {
  if (!matchMedia(WIDE).matches) return false;
  const { steps, current } = ws.routeNav;
  const sample = ws.project.activeSample;
  const bracket = sample ? bracketOf(steps, sample) : null;
  return Boolean(bracket?.foot && ws.codeRemaining && current === bracket.to);
}

// Round 77 (Lane D with Lane A, 9 Dec; walk 11 of 18, both experts): where
// the method revises what the first sample was coded with, that round is
// the move it expects next, so it takes the forward slot: Mayring's
// defined loop goes back to its first step (Mayring 2014: revise the
// categories after part of the material); Hsieh and Shannon's directed
// analysis goes back to the codebook the sample was coded with (2005:
// revise the coding scheme). The step index, or -1. Elsewhere (Elo and
// Kyngäs: familiarisation, then open coding) the bracket's foot holds the
// move on at the round's end, as in round 78.
export function roundDoor(ws) {
  if (!afterRound(ws)) return -1;
  const { steps } = ws.routeNav;
  const bracket = bracketOf(steps, ws.project.activeSample);
  return bracket.loop || steps[bracket.from].tool === 'codeCards' ? bracket.from : -1;
}

function markAfterRound(next, ws, round) {
  delete next.dataset.to;
  if (round >= 0) {
    // "Revise" first (Mayring 2014: revision of the categories; Hsieh and
    // Shannon 2005: revise the coding scheme), so the move does not read as
    // going back (fresh eyes, 12 Dec: "Round 2: <step 2>" read as back);
    // "round", the step list's own word for the bracket. Codes stay as they are.
    setForward(next, `Revise in round ${ws.project.round + 1}: ${ws.routeNav.steps[round].label}`, 'Your codes are kept');
    next.dataset.to = String(round);
    next.hidden = false;
    delete next.dataset.afterRound;
    return;
  }
  if (afterRound(ws)) next.dataset.afterRound = ''; else delete next.dataset.afterRound;
}

// Round 77: the step list agrees with the slot. The row the round goes
// back to is marked, and the bracket's foot is drawn as a plain row while
// the slot holds the round; at a loop's last step with no round due, the
// loop's first row is marked, so another round is one press (GT22).
function markRoundRow(container, ws, round) {
  const { steps, current } = ws.routeNav;
  const row = round >= 0 ? round : loopStartOf(steps, current);
  for (const button of $$('.routeStep', container)) button.classList.toggle('roundNext', Number(button.dataset.step) === row);
  $('#codeRemaining', container)?.classList.toggle('roundLater', round >= 0);
}

// Design round "Moving on early" (9 Dec, round 18 fresh eyes: all three
// readers moved on after 1 answer; the walk chose D, no gate). The step
// this one is built on, when it is not at its end yet: the nearest earlier
// step not at its end, looking back no further than the last step that is.
// Steps whose job is to look (views) are skipped. -1 when there is none.
// (It first preferred a step with a count; on Report that named coding
// while the page itself pointed at Categories, its real input.)
export function thinInput(ws) {
  const { steps, current } = ws.routeNav;
  for (let i = current - 1; i >= 0; i -= 1) {
    const step = steps[i];
    if (!step?.home || !step.number || isView(step.tool) || step.tool === steps[current]?.tool) continue;
    // De-identify has no end to reach: a file with no names in it is done
    // untouched. As the main move it read as "you skipped something" to all
    // three first-hour readers (9 Dec, third measure).
    if (step.tool === 'deidentify') continue;
    let progress;
    try { progress = stepProgress(ws, step); } catch { return -1; }
    const done = progress.share !== undefined ? progress.share >= 1 : progress.worked;
    return done ? -1 : i;
  }
  return -1;
}

// "Back to step N", never filled (round 19: a filled Back read as "go
// backwards"); since round 77 a plain link above the title.
function markInputBack(container, ws, input, started) {
  const button = $('#inputBack', container);
  if (!button) return;
  const { current, steps } = ws.routeNav;
  // Decided on arrival: once work starts here it never appears mid-work,
  // which moved the moves beside the answer (route check, 9 Dec: "Most
  // different moved 44 px" when a new code made the codebook unfinished).
  const shownHere = !button.hidden && button.dataset.at === String(current);
  if (input < 0 || (started && !shownHere)) {
    button.hidden = true;
    for (const key of ['to', 'at']) delete button.dataset[key];
    return;
  }
  const step = steps[input];
  // Round 77: a plain link on the line above the title, the arrow before
  // the words and not read out; the line has room for the step's name.
  const words = step.number ? `Back to step ${step.number}: ${step.label}` : `Back to ${step.label}`;
  button.innerHTML = `<span aria-hidden="true">← </span>${esc(words)}`;
  button.dataset.to = String(input);
  button.dataset.at = String(current);
  button.hidden = false;
}

// Backlog 1.8, design round "Done enough to move on" (9 Dec; walk chose B):
// beside Next, the step's own count on a ruler, ending where the method
// says enough is (Braun and Clarke: the whole dataset read once; the first
// sample; Mayring: revise after it). Laptop only; nothing is gated.
function markNextRuler(next, ws, step, input = -1) {
  let ruler = next.parentElement.querySelector('.nextRuler');
  let count = null;
  try {
    count = matchMedia(WIDE).matches ? stepCount(ws, step) : null;
    // A step with no count of its own, built on a thin one: that one's
    // ruler ("Moving on early", D); "Back to step N" beside it names it.
    if (!count && input >= 0) count = stepCount(ws, ws.routeNav.steps[input]);
  } catch { /* counts not ready yet */ }
  if (!count) { ruler?.remove(); return; }
  if (!ruler) {
    ruler = document.createElement('span');
    ruler.className = 'nextRuler small';
    next.before(ruler);
  }
  const share = Math.min(1, count.done / count.of);
  ruler.innerHTML = `<span class="nrCount">${count.done.toLocaleString('en-GB')} of ${count.of.toLocaleString('en-GB')}</span><span class="nrBar" aria-hidden="true"><span style="width:${(share * 100).toFixed(1)}%"></span></span><span class="nrEnd">${esc(count.end)}</span>`;
  ruler.classList.toggle('full', share >= 1);
}

// Design round 72 (Lane D, finishing something): the press that fills a
// step's count is told so, once, where the eye is not: the step's ring and
// Next get the round 63 mark (the fill had moved to Next silently), and the
// press's own spoken line gains "That was the last of this step." Arriving on
// a step that is already full says nothing: it was finished before.
const finished = new WeakMap(); // container -> { step, full }
function noteFinished(container, ws, full) {
  const step = ws.routeNav.current;
  const was = finished.get(container);
  finished.set(container, { step, full });
  if (!full || !was || was.step !== step || was.full) return;
  setTimeout(() => {
    mark($('.routeStep[aria-current] .railRing', container));
    mark($('#nextStep', container));
    const said = $('#announce', container);
    const next = $('#nextStep', container)?.dataset.label ?? '';
    if (said) said.textContent = `${said.textContent.trim()} That was the last of this step.${next ? ` ${next}.` : ''}`.trim();
  }, 0);
}

// Backlog 1.9 (round 17 walk cause 2): the count over the coding step's
// answer said "2 of 1,195 answers read" while the step list said "1 of 200
// students read" or "1 of 119 answers coded": the same work in three units.
// It now says what the step list says, in the step's own unit; on a laptop,
// where the step list and the ruler under Next show it, it is not shown.
function markCountLine(container, ws) {
  const line = $('#progress', container);
  if (!line || line.hidden || !ws.answers) return;
  line.textContent = measureOf(ws, ws.routeNav.steps[ws.routeNav.current]).split(', ')[0];
}

// The coding screen knows its counts; the other screen has none to give.
function measureOf(ws, step) {
  if (!ws.answers) return '';
  try { return stepStatus(ws, step); } catch { return ''; }
}

// Memos, Method and Audit trail: at the foot of the list on a laptop,
// in the overview's group of buttons everywhere else.
function placeProjectButtons(container) {
  const box = $('#projectBox', container);
  const work = $('.work', container);
  if (!box || !work) return;
  const inRail = matchMedia(WIDE).matches && !work.classList.contains('atHome');
  const target = inRail ? $('#routeList', container) : $('#stepHead .stepMoves', container);
  if (target && box.parentElement !== target) target.append(box);
  // Design round 42: on a laptop Overview is the first of the project's
  // buttons in the list, so the step's header holds only Help and Next.
  const overview = $('#routeToggle', container);
  const buttons = $('#projectButtons', container);
  const moves = $('#stepHead .stepMoves', container);
  if (!overview || !buttons || !moves) return;
  if (inRail && overview.parentElement !== buttons) buttons.prepend(overview);
  if (!inRail && overview.parentElement !== moves) moves.prepend(overview);
}

// The list follows the window when it is made narrower or wider.
let watching = null;
export function watchWidth(redraw) {
  if (watching) watching.onchange = null;
  watching = matchMedia(WIDE);
  watching.onchange = redraw;
}

// After a step draws itself, its own things (ui/stepThings.js) follow what
// it opened, such as the code it chose when none was chosen yet.
export function markRailThings(container, ws) {
  const row = $(`.routeStep[data-step="${ws.routeNav.current}"]`, container)?.parentElement;
  if (row?.querySelector('.railThings')) markThings(container, ws, row);
}
