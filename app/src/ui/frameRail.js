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
import { plural } from './plural.js';
import { stepStatus, codedWords } from './stepStatus.js';
import { passedSteps, passedWithNothingDone, NOT_STARTED } from './passedSteps.js';
import { deidCount, stepProgress, ringSvg, progressWords, isFull, isStarted, isView, sampleOf, stepCount, stepRule, unitOf } from './stepProgress.js';
import { markThings, fitRailThings } from './stepThings.js';
import { mark } from './motion.js';
import { setForward, loopStartOf } from './routeBar.js';
import { warnWords, emptyWords, methodSays, FAR } from './nextWarn.js';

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
    const text = i === current && !things ? factsBesideHeader(ws, step) : '';
    // Each fact on a line of its own ("12 of 200 answers coded" / "5 codes"),
    // so the line count never changes as a number grows or shrinks and the
    // steps under it stay still (CI, 8 Dec: "0 codes" to "1 code" unwrapped).
    measure.innerHTML = text.split(', ').map((part) => `<span>${esc(part)}</span>`).join('');
    measure.hidden = !text;
  }
  markLeft(container, ws);
  markCountLine(container, ws);
  markWayPending(container, ws);
  markBracket(container, ws); // before Next: the round's marks reach the bracket's foot
  placeNotStarted(container); // after the bracket, which makes its rows narrower
  markNext(container, ws);
  placeProjectButtons(container);
  fitRailThings(container);
  fitLeftLines(container);
  refitOnResize(container);
}

// A window that changes height is fitted at once. Left to the next draw, the
// list moved a row when the next code was added (full route check, 22 Dec).
const refitted = new WeakSet();
function refitOnResize(container) {
  if (refitted.has(container)) return;
  refitted.add(container);
  window.addEventListener('resize', () => fitLeftLines(container));
}

// On a long route the counts under rows left partly done could push the
// list past the window (ta/reliability, 10 steps, at 1366 x 768). Then
// they give way, first one first; the ring's arc still shows how far.
const FRAME_WORDS = 106; // a margin under the route check's 120, which counts a little more (the frame around the list)
function fitLeftLines(container) {
  const route = $('.route', container);
  if (!route?.offsetParent) return;
  // Too tall for the window, or more words than the frame may hold (the
  // route check's frame limit, 120 words in the first view with the top
  // bar; laptopSurvey ta/codebook reached 130 with the counts).
  // The person's own names (the things under the current step, data-own)
  // are left out, as the route check leaves them out (week 3: a Report
  // listing its themes hid "Not started" though the list fitted).
  const count = (text) => text.split(/\s+/).filter(Boolean).length;
  const words = (el) => (el ? count(el.innerText ?? '') - $$('[data-own]', el).reduce((n, own) => n + count(own.innerText ?? ''), 0) : 0);
  const tooTall = () => Math.max(...[...route.children].filter((el) => el.offsetParent).map((el) => el.getBoundingClientRect().bottom)) > window.innerHeight;
  // The words are counted on arrival at a step only: a code more on the open
  // step must not take a line away above it (stillness).
  const arrival = leftOn.get(container);
  const gaveWay = arrival.gaveWay;
  const overflows = () => tooTall() || (!gaveWay && words(document.querySelector('header.top')) + words(route) > FRAME_WORDS);
  const lines = $$('.routeStep.left', container).map((b) => b.parentElement.querySelector('.stepMeasure')).filter((m) => m && !m.hidden);
  const stepOf = (line) => line.parentElement.querySelector('.routeStep').dataset.step;
  for (const line of lines) line.hidden = Boolean(gaveWay?.has(stepOf(line))) || overflows();
  arrival.gaveWay = new Set([...(gaveWay ?? []), ...lines.filter((line) => line.hidden).map(stepOf)]);
  // Then the words "Not started", only where it pushes a long step name onto a
  // second line past a short window (ta/codebook at 1280 x 650); the heavier
  // ring stays, and a screen reader still hears the word. Round 23: in a
  // report's list the few words were traded away for the frame's count.
  const notStarted = $$('.notStartedWord', container);
  for (const word of notStarted) word.classList.remove('srOnly');
  for (const word of notStarted) {
    if (!tooTall()) break;
    word.classList.add('srOnly');
  }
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

// The sample's answers are counted by the coding step's own line ("First
// sample: 3 of 119 answers"), so the label names its students only.
export function bracketLabel(bracket, project) {
  const sample = project.activeSample;
  const students = sample ? `${sample.students.length} of ${sample.of} students` : '';
  if (!bracket.loop) return `Random first sample · ${students}`;
  const after = !sample && project.firstSample?.done && project.round === 2 ? ' · the remaining answers' : '';
  return `Round ${project.round}${sample ? ` · random first sample, ${students}` : after}`;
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
  label.textContent = bracketLabel(bracket, ws.project);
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

// Plan 4 week 3 re-measure (teachers: a filled Next at 0 of 1,101 cells
// charted, and at 0 of 10 categories saturated): a step that only shows
// earlier work is ready when its own count, if it has one, is full, else
// once the step it is built on has any work.
function viewReady(ws, step) {
  try {
    const own = stepCount(ws, step);
    if (own) return own.done >= own.of;
    const input = thinInput(ws);
    return input < 0 || isStarted(stepProgress(ws, ws.routeNav.steps[input]));
  } catch { return true; }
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
  const ready = !matchMedia(WIDE).matches || (isView(step.tool) ? viewReady(ws, step) : progress.share !== undefined ? isFull(progress) : progress.worked); // laptop first (Ane, 7 Dec): phones keep their look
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
  markRoundRow(container, ws, round);
  markStepRule(container, ws, step, input);
  markWarn(next, ws, step);
}

// Round 21, Ane's "Warn once, never block" (ui/nextWarn.js): what the first
// press of Next says, from the step's own count only. Laptop first.
function markWarn(next, ws, step) {
  let words = '';
  try {
    if (matchMedia(WIDE).matches) {
      const count = stepCount(ws, step);
      words = count ? warnWords(count, stepRule(ws.project.method, count)) : untouched(ws, step);
    }
  } catch { /* counts not ready yet */ }
  if (words) next.dataset.warn = words; else delete next.dataset.warn;
  const { says, go } = words ? methodSays(ws.project.method, situationOf(step, words)) : {};
  if (says) { next.dataset.says = says; next.dataset.goOn = go; } else { delete next.dataset.says; delete next.dataset.goOn; }
}

// Which of the method's answers fits the step being left (week 4).
function situationOf(step, words) {
  if (step.tool === 'familiarisation') return 'read';
  if (step.tool === 'deidentify') return 'deidentify';
  if (step.tool === 'hypotheses') return 'hypotheses';
  if (step.tool === 'readCode' || step.tool === 'preliminaryCoding') return 'code';
  if (words === NO_CRITERION) return 'criterion';
  return 'other';
}

// A step with no count of its own, left with nothing done. Views (reading
// is their work) and De-identify (a file with no names is done untouched,
// see thinInput) are never asked about.
const NO_CRITERION = 'No selection criterion written yet.';

function untouched(ws, step) {
  if (step.tool === 'deidentify') return uncheckedWords(ws);
  if (isView(step.tool) || !step.number) return '';
  // Mayring 2014: before inductive category formation the step's work is
  // the selection criterion, not codes (re-read, 14 Dec: "No codes in the
  // codebook yet" named the next step's work).
  if (step.tool === 'codeCards' && ws.project.method?.kind === 'mayringInductive' && beforeCoding(ws, step)) {
    return ws.project.selection?.criterion?.trim() ? '' : NO_CRITERION;
  }
  const progress = stepProgress(ws, step);
  return progress.share === undefined && !progress.worked ? emptyWords(step.tool) : '';
}

// Week 4 (fresh eyes, about 11 of 18 reads): De-identify was left at 0 of
// 15 found words with nothing said, and a name showed up two steps later.
// It asks like any step far from done; a file with no names found is done
// untouched and never asks.
function uncheckedWords(ws) {
  const count = deidCount(ws);
  if (!count?.of || count.done / count.of >= FAR) return '';
  const left = count.of - count.done;
  return `${left.toLocaleString('en-GB')} found word${left === 1 ? '' : 's'} not checked yet.`;
}

function beforeCoding(ws, step) {
  const { steps } = ws.routeNav;
  const coding = steps.findIndex((s) => s.tool === 'readCode');
  return coding >= 0 && steps.indexOf(step) < coding;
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


// Plan 5, week 2: coding goes through every answer, and not every answer
// gets a code, so the line says both and the bar has a shade for each.
// A later step built on coding says the same two numbers: with the coded
// answers alone, the ones no code fits looked like work left over (method
// experts, 22 Dec). With no code at all, coding has not begun.
const asInput = (count) => (count?.coded === 0 ? { ...count, done: 0, verb: 'coded' } : count);
const saysCoded = (count) => count.coded !== undefined && count.verb !== 'coded';

// Design round "Show when a step is done enough" (14 Dec 2026; round 20
// fresh eyes, trust 3, 2, 3; walk of five prototypes: all three readers
// chose this one, trust 4, 4, 5). One line under the step's title says how
// far the step is and what the method expects before the next one, in the
// source's words: "3 of 119 · Mayring 2014: code the first sample, then
// revise the categories". It replaced the ruler beside Next (backlog 1.8),
// whose end words ("then revise") readers could not place, and the "Back
// to step N" link (moving on early), which could name a step that was not
// this one's input. On a step built on a thin one with a count, the line
// gives that step's count and rule ("3 of 119 coded in step 3"). Nothing
// is gated (Ane, 7 Dec). Laptop only.
function markStepRule(container, ws, step, input = -1) {
  const head = $('#stepHead', container);
  let line = $('#stepRule', container);
  let count = null;
  let from = null;
  try {
    if (matchMedia(WIDE).matches) {
      count = stepCount(ws, step);
      if (!count && input >= 0) {
        from = ws.routeNav.steps[input];
        count = asInput(stepCount(ws, from));
      }
    }
  } catch { /* counts not ready yet */ }
  let rule = stepRule(ws.project.method, count);
  if (!count || !rule || !head) { line?.remove(); return; }
  // On a later step the line gives the earlier step's count only: its rule
  // is on that step, and the step list shows it left behind (plan 4 week 2
  // walk: a rule about step 6 on the Report read as the Report's own).
  if (from) rule = '';
  if (!line) {
    line = document.createElement('p');
    line.id = 'stepRule';
    line.className = 'stepRule small';
    $('.stepMoves', head).append(line);
  }
  const share = Math.min(1, count.done / count.of);
  const full = share >= 1;
  // Under "First sample" the verb would repeat what the rule beside it says.
  const ofSample = !from && count.coded !== undefined && Boolean(sampleOf(ws));
  const unit = ` ${unitOf(count)}${count.verb && !from && !(ofSample && saysCoded(count)) ? ` ${count.verb}` : ''}`;
  const withCode = saysCoded(count) ? `<span>, ${codedWords(count.coded)}</span>` : '';
  const sample = ofSample ? 'First sample: ' : '';
  const where = from ? ` ${count.verb ?? (count.end.includes('read') ? 'read' : 'coded')} in step ${from.number}` : '';
  line.innerHTML = `<span class="srBar" aria-hidden="true"><span style="width:${(share * 100).toFixed(1)}%"></span>${saysCoded(count) ? `<span class="srCoded" style="width:${((count.coded / count.of) * 100).toFixed(1)}%"></span>` : ''}</span>`
    + `<b>${sample}${count.done.toLocaleString('en-GB')} of ${count.of.toLocaleString('en-GB')}${esc(unit + where)}</b>${withCode}`
    + `${full ? '<span class="srTick" aria-hidden="true">✓</span>' : ''}${rule ? `<span> · ${esc(rule[0].toUpperCase() + rule.slice(1))}</span>` : ''}`;
  line.classList.toggle('full', full);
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
// Under a bracket that names the first sample, a step's count does not
// name it again (round 20: words in view).
function measureOf(ws, step) {
  if (!ws.answers) return '';
  const bracket = matchMedia(WIDE).matches && bracketOf(ws.routeNav.steps, ws.project.activeSample);
  const at = ws.routeNav.steps.indexOf(step);
  const under = Boolean(bracket) && at >= bracket.from && at <= bracket.to;
  try { return stepStatus(ws, step, { underBracket: under }); } catch { return ''; }
}

// The line under the step's title (markStepRule) gives the step's count with
// its rule. The list does not say the same count a second time, only what
// else the step knows ("5 codes"). (Frame word limit, laptopSurvey
// hyb/fereday: "1 of 62 answers" stood twice on one screen.)
export function factsBesideHeader(ws, step) {
  const facts = measureOf(ws, step);
  if (!matchMedia(WIDE).matches) return facts;
  let count = null;
  try { count = stepCount(ws, step); } catch { /* counts not ready yet */ }
  if (!count || !stepRule(ws.project.method, count)) return facts;
  const said = `${count.done.toLocaleString('en-GB')} of ${count.of.toLocaleString('en-GB')} `;
  return facts.split(', ').filter((fact) => !fact.startsWith(said) && fact !== codedWords(count.coded ?? 0)).join(', ');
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

// Plan 4, week 2 (19 users, week 1: a skipped step showed only as a missing
// tick, 11 of 19; teachers asked for skipped steps flagged). A step before
// the open one or the last with work, whose own measure is not at its end,
// is "left behind" (ui/passedSteps.js): its ring is drawn heavier and its count
// stays under it on every step, so coming back shows what was left
// without a word of warning (ecological interface design, Vicente and
// Rasmussen 1992: show the state against the method's own end). Nothing
// is gated. Laptop only (the list is laptop only).
//
// Two states, so recursive methods are not told off for going back and
// forth (Braun and Clarke 2021; Charmaz 2014): a step with nothing done is
// said as "Not started" with a heavier ring; a step with some work keeps its
// count in view, in the list's own grey.
// Round 23 (4 of 6 panel readers): "Go on, come back later" and then
// "Skipped" read as a telling-off. De-identify says what is left instead, in
// the Overview's words, so both places say the same. Plan 5, week 1: the
// others say "Not started", as the Overview and the report do.
const notStartedWords = (ws, step) => (step.tool === 'deidentify' && ws.wordsLeft ? `${ws.wordsLeft} to check` : NOT_STARTED);
const leftOn = new WeakMap(); // container -> { current, steps, left, untouched }
const NOT_STARTED_MEANS = 'No work here yet, and you have gone on to a later step';
function markLeft(container, ws) {
  const { steps, current } = ws.routeNav;
  const wide = matchMedia(WIDE).matches;
  // Worked out on arrival at a step, not on every press, so a row's line
  // never appears under the pointer while coding (stillness, round 72). The
  // first answer opened while coding counts as read in Familiarisation too.
  const was = leftOn.get(container);
  const now = was && was.current === current && was.steps === steps ? was
    : { current, steps, left: new Set(wide ? passedSteps(ws) : []), untouched: new Set(wide ? passedWithNothingDone(ws) : []) };
  const { left, untouched } = now;
  leftOn.set(container, now);
  for (const button of $$('.routeStep', container)) {
    const i = Number(button.dataset.step);
    const untouchedHere = untouched.has(i); // design walk: from option B, said in words
    button.classList.toggle('left', left.has(i));
    button.classList.toggle('notStarted', untouchedHere);
    $('.leftWords', button)?.remove();
    // "Not started" sits on the step's own row, after its name, so the list
    // grows no taller (a 10-step route ran past a laptop window).
    // Week 3 (handoff 2): what counts as started is work, not visits; the
    // pointer shows it on the word (knowledge in the world, not in Help).
    button.classList.remove('wordBelow');
    if (untouchedHere) button.insertAdjacentHTML('beforeend', `<span class="leftWords notStartedWord" title="${NOT_STARTED_MEANS}"><span class="srOnly">, </span>${notStartedWords(ws, steps[i])}</span>`);
    else if (left.has(i)) button.insertAdjacentHTML('beforeend', '<span class="srOnly leftWords">, partly done</span>');
    const measure = button.parentElement.querySelector('.stepMeasure');
    if (!measure || i === current) continue;
    if (!left.has(i)) continue;
    if (untouchedHere) continue; // its count is on the step itself
    let text = '';
    try { text = leftLine(ws, steps[i]); } catch { /* counts not ready yet */ }
    measure.innerHTML = `<span>${esc(text)}</span>`;
    measure.hidden = !text;
  }
}

// Beside a long step name the words would squeeze it into three lines or
// more (Mayring's "Category definition and level of abstraction"); then they
// go under it.
function placeNotStarted(container) {
  for (const word of $$('.notStartedWord', container)) {
    const button = word.closest('.routeStep');
    button.classList.toggle('wordBelow', linesOf($('.railName', button)) > 2);
  }
}
const linesOf = (el) => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight));

// What a row left partly done says: its own count, where it has one.
function leftLine(ws, step) {
  const count = stepCount(ws, step);
  // Numbers and unit only: the step's name says what was done (frame word
  // limit, laptopSurvey ta/codebook: 130 words in the first view).
  // Coding says what is left: "896 of 1,195 answers" beside a report that
  // says "649 of 1,195 answers coded" would be two numbers for one thing.
  if (count?.coded !== undefined) return `${plural(count.of - count.done, 'answer')} left`;
  if (count) return `${count.done.toLocaleString('en-GB')} of ${count.of.toLocaleString('en-GB')} ${unitOf(count)}`;
  return stepStatus(ws, step).split(', ')[0];
}
