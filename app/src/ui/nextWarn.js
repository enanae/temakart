// Round 21 (14 Dec 2026; fresh eyes, trust 2, 2, 3: "the order is
// decoration, nothing reacts when I skip"). Ane chose "Warn once, never
// block" (card, 14 Dec): the first press of Next on a step whose own count
// is under half way says how far it is and what the method expects, with
// "Stay on this step" as the default; one more press goes on. Week 4: it
// also says what the method's source says about going on (methodSays). Nothing is gated
// (Ane, 7 Dec). Once per step for the visit: a second press is not asked.
import { $, esc } from './dom.js';
import { codebookName } from '../core/methods.js';
import { askToLeaveOut } from './leaveOutStep.js';

// Under half of the step's own count is "far from met".
export const FAR = 0.5;

// Round 21 re-read (fresh eyes 3 of 3): a step with no count says nothing
// when left with nothing done (an empty codebook, no reliability run). It
// now says that, plainly. tool: the step's tool.
export function emptyWords(tool, project) {
  if (tool === 'codeCards') return project.words`No codes in the ${codebookName(project.method)} yet.`;
  // Reading answers here leaves no trace, so "nothing done" would be untrue.
  if (tool === 'reviewThemes') return 'No central idea or memo written on this step yet.';
  return 'Nothing done on this step yet.';
}

// The sentence, or '' when the step is near enough or has no count.
// count: stepCount's answer; rule: stepRule's answer for it.
export function warnWords(count, rule) {
  if (!count || !count.of || count.done / count.of >= FAR) return '';
  // Answers opened with no code on any of them: coding has not begun.
  if (count.coded === 0) return `No answers coded yet.${rule ? ` ${rule[0].toUpperCase()}${rule.slice(1)}.` : ''}`;
  const verb = count.verb ?? (count.end.includes('read') ? 'read' : 'coded');
  const unit = count.of === 1 ? count.unit : count.units ?? `${count.unit}s`;
  const said = `${count.done.toLocaleString('en-GB')} of ${count.of.toLocaleString('en-GB')} ${unit} ${verb} so far.`;
  return rule ? `${said} ${rule[0].toUpperCase()}${rule.slice(1)}.` : said;
}

// Six-week plan, week 4 (14 Dec 2026): a hold, the method's own answer and
// a reason for the audit trail were met by six fresh readers, 19 users and
// two method teachers. The hold lifted no one's sense of whether moving on
// is all right (2.5 against 2.8 today) and annoyed 9 of 18 users; the
// method's answer was picked by 11 of 18. So the warning says what the
// method's source says about going on now, and what going on costs where
// the source names a cost. Sources checked by the teachers; a method with
// none says only what the app does: steps can be revisited.
const REVISIT = 'Steps can be revisited: you can come back to this step.';
export const LATER = 'Go on, come back later';
const SAYS = {
  read: {
    ta: 'Braun and Clarke 2021: the phases are recursive, so you can come back to reading.',
    'qca/graneheim': 'Graneheim, Lindgren and Lundman 2017: the analysis moves back and forth between the whole and its parts.',
    fw: 'Gale et al. 2013: with much data, familiarisation can be on a selection of it.',
  },
  hypotheses: {
    quant: ['Neuendorf 2017: hypotheses or research questions come before the codebook. Written after coding, they can only be explored, not tested.', 'Go on without them'],
  },
  code: {
    gt: 'Charmaz 2014: you can move back and forth between initial and focused coding.',
  },
  deidentify: {
    any: 'Words left unchecked show as placeholders in the report and in the files you save from it.',
  },
};

// What the method says about going on now, and the words of the button
// that goes on. method: { id, kind }; situation: read, criterion,
// hypotheses, code, deidentify or other.
export function methodSays(method, situation) {
  const table = SAYS[situation] ?? {};
  const found = (method && (table[`${method.id}/${method.kind}`] ?? table[method.id])) ?? table.any;
  if (!found) return { says: REVISIT, go: LATER };
  return Array.isArray(found) ? { says: found[0], go: found[1] } : { says: found, go: LATER };
}

const warned = new WeakMap(); // Next button (one per screen drawn) -> step indexes asked about

// true when the press was taken by the warning (it is shown now);
// false when Next goes on.
// leaveOut(at, reason): the person leaves the step out (ui/leaveOutStep.js).
export function warnBeforeNext(container, next, current, go, leaveOut = null) {
  const words = next.dataset.warn ?? '';
  const asked = warned.get(next) ?? new Set();
  warned.set(next, asked);
  if (!words || asked.has(current)) { closeWarn(container); return false; }
  asked.add(current);
  const box = document.createElement('div');
  box.id = 'nextWarn';
  box.className = 'nextWarn';
  box.setAttribute('role', 'alert');
  // Re-read (14 Dec): a coloured, focused "Go on anyway" read as the app
  // pushing on. Neither choice is coloured; staying is the focused default
  // (Apple HIG alerts: the safe choice is the default); going on is one
  // press on the go-on button or on Next again.
  const fix = next.dataset.fix ? JSON.parse(next.dataset.fix) : null;
  const says = next.dataset.says ? `<p>${esc(next.dataset.says)}</p>` : '';
  box.innerHTML = `<p>${esc(words)}</p>${says}<div class="nav">${fix ? `<button class="btn small go" id="nextWarnFix" data-focus="nextWarnFix">${esc(fix.label)}</button>` : ''}<button class="btn small" id="nextWarnStay" data-focus="nextWarnStay">Stay on this step</button><button class="btn small" id="nextWarnGo" data-focus="nextWarnGo">${esc(next.dataset.goOn || LATER)}</button>${leaveOut && next.dataset.leaveOut ? '<button class="btn small" id="nextWarnLeaveOut" data-focus="nextWarnLeaveOut">Leave this step out</button>' : ''}</div>`;
  closeWarn(container);
  next.closest('.stepMoves')?.append(box);
  $('#nextWarnGo', box).onclick = (event) => { closeWarn(container); go(event); };
  if (fix) $('#nextWarnFix', box).onclick = (event) => {
    closeWarn(container);
    if (fix.at !== current) go(event, fix.at);
    if (fix.press) { $(`#${fix.press}`, container)?.click(); return; }
    $(`#${fix.focus}`, container)?.focus();
  };
  const stay = () => { closeWarn(container); next.focus(); };
  $('#nextWarnStay', box).onclick = stay;
  $('#nextWarnLeaveOut', box)?.addEventListener('click', () => askToLeaveOut(box, $('#stepName', container).textContent, {
    leaveOut: (reason, event) => { leaveOut(current, reason); closeWarn(container); go(event); },
    cancel: stay,
  }));
  box.onkeydown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); stay(); } };
  $(fix ? '#nextWarnFix' : '#nextWarnStay', box).focus();
  return true;
}

export function closeWarn(container) {
  $('#nextWarn', container)?.remove();
}
