// Round 21 (14 Dec 2026; fresh eyes, trust 2, 2, 3: "the order is
// decoration, nothing reacts when I skip"). Ane chose "Warn once, never
// block" (card, 14 Dec): the first press of Next on a step whose own count
// is under half way says how far it is and what the method expects, with
// "Stay on this step" as the default; one more press goes on. Nothing is gated
// (Ane, 7 Dec). Once per step for the visit: a second press is not asked.
import { $, esc } from './dom.js';

// Under half of the step's own count is "far from met".
export const FAR = 0.5;

// Round 21 re-read (fresh eyes 3 of 3): a step with no count says nothing
// when left with nothing done (an empty codebook, no reliability run). It
// now says that, plainly. tool: the step's tool; worked: stepProgress's.
export function emptyWords(tool) {
  return tool === 'codeCards' ? 'No codes in the codebook yet.' : 'Nothing done on this step yet.';
}

// The sentence, or '' when the step is near enough or has no count.
// count: stepCount's answer; rule: stepRule's answer for it.
export function warnWords(count, rule) {
  if (!count || !count.of || count.done / count.of >= FAR) return '';
  const verb = count.end.includes('read') ? 'read' : 'coded';
  const unit = `${count.unit}${count.of === 1 ? '' : 's'}`;
  const said = `${count.done.toLocaleString('en-GB')} of ${count.of.toLocaleString('en-GB')} ${unit} ${verb} so far.`;
  return rule ? `${said} ${rule[0].toUpperCase()}${rule.slice(1)}.` : said;
}

const warned = new WeakMap(); // Next button (one per screen drawn) -> step indexes asked about

// true when the press was taken by the warning (it is shown now);
// false when Next goes on.
export function warnBeforeNext(container, next, current, go) {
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
  // press on Go on anyway or on Next again.
  box.innerHTML = `<p>${esc(words)}</p><div class="nav"><button class="btn small" id="nextWarnStay" data-focus="nextWarnStay">Stay on this step</button><button class="btn small" id="nextWarnGo" data-focus="nextWarnGo">Go on anyway</button></div>`;
  closeWarn(container);
  next.closest('.stepMoves')?.append(box);
  $('#nextWarnGo', box).onclick = () => { closeWarn(container); go(); };
  $('#nextWarnStay', box).onclick = () => { closeWarn(container); next.focus(); };
  box.onkeydown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); closeWarn(container); next.focus(); } };
  $('#nextWarnStay', box).focus();
  return true;
}

export function closeWarn(container) {
  $('#nextWarn', container)?.remove();
}
