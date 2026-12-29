// Time today (plan 10, third round, 25 Dec 2026): in the title's row, how
// long one reading of the answers takes, and a choice of how much time there
// is today, which says where to stop. A goal within reach today keeps people
// going where a distant total does not (Bandura and Schunk 1981). The step's
// whole count stays on the line below, and nothing is chosen beforehand.
// The choice is kept only while the page is open: it is not in the project,
// the audit trail or an export. Laptop only, like that line.
import { $ } from './dom.js';
import { plural } from './plural.js';
import { WIDE } from './wide.js';
import { isCoding, codingStepCount, familiarisationProgress, sampleOf } from './stepProgress.js';
import { whatIsLeft } from './whatIsLeft.js';
import { isEnough } from './passedSteps.js';
import { readingMinutes, codingPace, plansFor, planFor, aboutWords, timeWords, CODING_SHARE, PACE_FROM } from '../core/timeToday.js';

const unreadOf = (ws) => {
  const read = ws.project.readIds();
  return (sampleOf(ws) ?? ws.answers).filter((a) => !read.has(a.id));
};

// "about 4 hours to read the rest once". Once: some sources ask for more
// than one reading (stepRule says which).
function readingWords(ws) {
  const { done } = familiarisationProgress(ws);
  const about = aboutWords(readingMinutes(unreadOf(ws)));
  return about && `${about} to read ${done > 1 ? 'the rest' : 'them all'} once`;
}

// What is left on a step, for the overview, with the time where it is known.
export function leftWithTime(ws, step) {
  const left = whatIsLeft(ws, step);
  if (!left || step.tool !== 'familiarisation') return left;
  return [left, aboutWords(readingMinutes(unreadOf(ws)))].filter(Boolean).join(', ');
}

// The work on this step: what is done, what is left, and minutes to plan for
// each (null: not known yet); null where the step has no count.
function workOn(ws, step) {
  if (isEnough(ws, step)) return null; // nothing to plan for
  if (step.tool === 'familiarisation') {
    const { done, of, unit } = familiarisationProgress(ws);
    const left = of - done;
    return { done, left, unit, reading: true, each: left ? readingMinutes(unreadOf(ws)) / left : 0 };
  }
  if (!isCoding(step.tool)) return null;
  const { done, of, open } = codingStepCount(ws, step);
  if (open) return null;
  return { done, left: of - done, unit: 'answer', reading: false, each: codingMinutes(ws) };
}

const codingMinutes = (ws) => {
  const pace = codingPace(ws.project.codingTimes.toJSON());
  return pace && pace / CODING_SHARE;
};

const today = () => new Date().toDateString();

// The plan made on this step today, or null. Going on past its end ends it:
// the person has decided, and is not told again. One made before there was a
// pace gets its number when there is one, from the time it has left.
function planOn(ws, step, work) {
  const plan = ws.timeToday;
  if (!plan || plan.tool !== step.tool || plan.day !== today()) return null;
  if (plan.until === null && work.each !== null) {
    const left = plan.minutes - (Date.now() - plan.since) / 60_000;
    plan.until = work.done + Math.min(work.left, Math.max(0, planFor(left, work.each)));
  }
  return plan.until !== null && work.done > plan.until ? null : plan;
}

// The step counts an answer as it is opened, so the last one is still to do.
const LAST_ONE = 'Last one in today’s plan. Your place is kept.';
const NO_NUMBER_YET = `An estimate appears after about ${PACE_FROM} coded answers`;

function planWords(plan, { done, unit }) {
  if (plan.until === null) return NO_NUMBER_YET;
  const more = plan.until - done;
  return more ? `Today’s plan: about ${plural(more, `more ${unit}`)}` : LAST_ONE;
}

const upper = (text) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

export function markTimeToday(container, ws, step) {
  const title = $('#stepHead .stepTitle', container);
  let place = $('#timeToday', container);
  const work = title && step.number && ws.answers && matchMedia(WIDE).matches ? workOn(ws, step) : null;
  const plans = work ? plansFor(work) : [];
  const plan = work && planOn(ws, step, work);
  if (!plans.length && !plan) { place?.remove(); fitTimeToday(container); return; }
  if (!place) {
    title.insertAdjacentHTML('afterend', '<div class="timeToday" id="timeToday"><p class="small" id="timeTodayWords"></p><select class="field" id="timeTodayChoice" data-focus="timeTodayChoice" aria-label="Time you have today" aria-describedby="timeTodayWords"></select></div>');
    place = $('#timeToday', container);
  }
  fillChoice($('#timeTodayChoice', place), plans, plan, work.unit);
  $('#timeTodayChoice', place).onchange = (event) => choose(container, ws, step, Number(event.target.value));
  const words = $('#timeTodayWords', place);
  const says = plan ? planWords(plan, work) : work.reading ? upper(readingWords(ws)) : '';
  if (plan && says === LAST_ONE && words.textContent !== LAST_ONE) sayAfter(container, LAST_ONE);
  words.textContent = says;
  fitTimeToday(container);
}

// The title's row is one row. With a long step name, Next shows less of the
// next step's name, which the list of steps shows whole. Where that is not
// enough, the choice gives way.
const NEXT_AT_LEAST = 110;
const GAP = 16;
export function fitTimeToday(container) {
  const place = $('#timeToday', container);
  const next = $('#nextStep', container);
  if (!next) return;
  next.style.maxWidth = '';
  next.classList.remove('clipped');
  if (!place) return;
  place.hidden = false;
  const widthOf = (selector) => $(selector, container)?.offsetWidth ?? 0;
  const room = widthOf('#stepHead') - ($('#stepName', container)?.scrollWidth ?? 0) - place.offsetWidth - widthOf('#stepHelpBtn') - 3 * GAP;
  if (room >= next.offsetWidth) return;
  if (room < NEXT_AT_LEAST) place.hidden = true;
  else { next.style.maxWidth = `${room}px`; next.classList.add('clipped'); }
}

// Each time says how far it goes before it is chosen. The chosen one is said
// in the words beside, so in the closed field it is the time alone.
function fillChoice(select, plans, plan, unit) {
  const reach = ({ count }) => (count === null ? '' : `, about ${plural(count, unit)}`);
  const offered = plan && !plans.some((p) => p.minutes === plan.minutes) ? [...plans, { minutes: plan.minutes, count: null }] : plans;
  const options = offered.map((p) => `<option value="${p.minutes}">${timeWords(p.minutes)}${plan?.minutes === p.minutes ? ' today' : reach(p)}</option>`).join('');
  const html = `<option value="">${plan ? 'No plan for today' : 'Time you have today'}</option>${options}`;
  if (select.dataset.html !== html) { select.innerHTML = html; select.dataset.html = html; }
  select.value = plan ? String(plan.minutes) : '';
}

function choose(container, ws, step, minutes) {
  const work = workOn(ws, step);
  const chosen = plansFor(work).find((p) => p.minutes === minutes);
  ws.timeToday = chosen ? { tool: step.tool, day: today(), minutes, since: Date.now(), until: chosen.count === null ? null : work.done + chosen.count } : null;
  markTimeToday(container, ws, step);
  if (chosen) sayAfter(container, `${planWords(ws.timeToday, work)}.`);
}

// After what the press itself says to a screen reader, as noteFinished does.
function sayAfter(container, text) {
  setTimeout(() => {
    const said = $('#announce', container);
    if (said) said.textContent = `${said.textContent.trim()} ${text}`.trim();
  }, 0);
}
