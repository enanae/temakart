// Round 21 (14 Dec 2026; fresh eyes, trust 2, 2, 3: "the order is
// decoration, nothing reacts when I skip"). Ane chose "Warn once, never
// block" (card, 14 Dec): the first press of Next on a step whose own count
// is under half way says how far it is and what the method expects, with
// "Go on anyway" focused, so one more press goes on. Nothing is gated
// (Ane, 7 Dec). Once per step for the visit: a second press is not asked.
import { $, esc } from './dom.js';

// Under half of the step's own count is "far from met".
export const FAR = 0.5;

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
  box.innerHTML = `<p>${esc(words)}</p><div class="nav"><button class="btn small go" id="nextWarnGo" data-focus="nextWarnGo">Go on anyway</button><button class="btn small" id="nextWarnStay" data-focus="nextWarnStay">Stay on this step</button></div>`;
  closeWarn(container);
  next.closest('.stepMoves')?.append(box);
  $('#nextWarnGo', box).onclick = () => { closeWarn(container); go(); };
  $('#nextWarnStay', box).onclick = () => { closeWarn(container); next.focus(); };
  box.onkeydown = (event) => { if (event.key === 'Escape') { event.stopPropagation(); closeWarn(container); next.focus(); } };
  $('#nextWarnGo', box).focus();
  return true;
}

export function closeWarn(container) {
  $('#nextWarn', container)?.remove();
}
