// Design round 23 (6 Dec 2026): a screen shows what you act on. Every
// explanation (what a step is for, how the method describes it, what the
// computer can and cannot see, timings) sits behind one Help button beside
// the screen's title, in the same place on every screen.
//
// A screen marks an explanation with data-help (data-help="Clustering"
// names the part it belongs to). It is not drawn in place; the Help panel
// shows a copy, so a part that draws itself again keeps working.
// Once opened, Help stays open on the next screens until it is closed, so
// a first-time user opens it once (walk of round 23).
//
// Design round 29, part 3: on a laptop (861 px and wider) Help opens in the
// same side sheet as Memos, Method and Audit trail, one sheet at a time.
// It stays open on the next screens only where the sheet sits beside the
// work (1720 px and wider, ui/sheets.js); under that it would cover each
// new screen.
import { esc } from './dom.js';
import { sheetOpened, sheetClosed, sheetsAtSide, sheetBeside, sheetBar } from './sheets.js';
import { COMPUTER_DID, MISLEADS, misleadLine } from '../core/computerHelp.js';

const KEY = 'temakart.helpOpen';

const remembered = () => {
  try { return sessionStorage.getItem(KEY) === '1'; } catch { return false; }
};
const remember = (open) => {
  try { sessionStorage.setItem(KEY, open ? '1' : '0'); } catch { /* private mode: not kept */ }
};

export function helpButtonHtml(id) {
  return `<button type="button" class="btn small show helpBtn" id="${id}Btn" aria-expanded="false" aria-controls="${id}" data-focus="${id}Btn" hidden>Help</button>`;
}

// The title of a screen outside the steps, with its Help button beside it.
export function titleWithHelpHtml(titleHtml, id = 'screenHelp') {
  return `<div class="titleRow">${titleHtml}${helpButtonHtml(id)}</div>${helpPanelHtml(id)}`;
}

export function helpPanelHtml(id) {
  return `<div class="helpPanel" id="${id}" role="region" aria-label="Help" hidden></div>`;
}

// Design round 51 (8 Dec 2026, Help panels judged by the job they do):
// a step's Help has the same parts in the same order on every step, so a
// person knows what it holds before opening it (Carroll's minimal manual:
// anchor in the task; Nielsen's heuristic 10: focused on the task):
//   1 "This step in <method>": what the step is for, with its source;
//   2 "Computer help here": what the computer did on this screen and where
//     it can mislead, only for the outputs the screen shows (data-computer),
//     or "None on this step";
//   3 the screen's own reference parts (data-help), each once;
//   4 "In your methods section draft": the draft's sentences about this step.
// How to operate a screen and what its marks mean are on the screen, not
// here (Norman: knowledge in the world).
// step: { method: heading words, draft(): the draft's sentences about this
// step, asked for only when Help opens }, for route steps only.
export function helpPartsHtml(scope, lead = '', step = null) {
  const parts = [];
  const drawn = step?.inOut?.() ?? '';
  if (lead || drawn) parts.push(step?.method ? `<h3>${step.added ? 'This step' : `This step in ${esc(step.method)}`}</h3>${drawn}${lead ? `<div>${esc(lead)}</div>` : ''}` : `${drawn}<div>${esc(lead)}</div>`);
  if (step) {
    const ids = [...new Set([...(scope?.querySelectorAll('[data-computer]') ?? [])].flatMap((el) => el.dataset.computer.split(/\s+/)).filter((id) => COMPUTER_DID[id]))];
    const rows = ids.map((id) => `<li><b>${esc(COMPUTER_DID[id][0])}.</b> ${esc(COMPUTER_DID[id][1])}${MISLEADS[id] ? ` <span class="helpMislead">${esc(misleadLine(id))}</span>` : ''}</li>`).join('');
    parts.push(`<h3>Computer help here</h3>${rows ? `<ul class="helpComputer">${rows}</ul>` : '<div>None on this step.</div>'}`);
  }
  let part = null;
  const seen = new Set();
  for (const el of scope?.querySelectorAll('[data-help]') ?? []) {
    const name = el.dataset.help;
    // A part drawn once per thing (a category's properties) is read once.
    const key = `${name || part}\n${el.innerHTML}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (name && name !== part) parts.push(`<h3>${esc(name)}</h3>`);
    part = name || part;
    parts.push(`<div>${el.innerHTML}</div>`);
  }
  return parts;
}

// Fills the panel from the lead text and the scope's marked explanations,
// shows the button only when there is something to read, and wires it.
export function fillHelp(panel, button, scope, lead = '', step = null) {
  if (!panel || !button) return;
  const parts = helpPartsHtml(scope, lead, step);
  panel.innerHTML = parts.join('');
  delete panel.dataset.drafted; // the same panel serves the next step
  // Buttons and fields stay where they work; Help is text to read.
  for (const control of panel.querySelectorAll('button, input, select, textarea')) control.remove();
  for (const el of panel.querySelectorAll('[id]')) el.removeAttribute('id');
  panel.insertAdjacentHTML('afterbegin', `${CLOSE}<h2 class="sheetTitle">Help</h2>`);
  sheetBar(panel);
  const has = parts.length > 0;
  button.hidden = !has;
  const show = (open, { focus = false } = {}) => {
    if (open && step?.draft && !panel.dataset.drafted) {
      panel.dataset.drafted = '1';
      let draft = [];
      try { draft = step.draft(); } catch { /* the draft needs data the screen lacks */ }
      if (draft.length) panel.insertAdjacentHTML('beforeend', `<h3>In your methods section draft</h3>${draft.map((t) => `<p class="helpDraft">${esc(t)}</p>`).join('')}`);
    }
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) sheetOpened(close, panel);
    else sheetClosed(close, panel);
    if (focus) button.focus();
  };
  const close = () => show(false);
  // Only a Help that can be seen opens again by itself (round 14: the
  // Method panel's Help, filled while its panel was hidden, took the side
  // sheet, so the page kept room for a sheet no one could see).
  const seen = button.getClientRects().length > 0;
  show(has && seen && remembered() && (sheetBeside() || !sheetsAtSide()));
  button.onclick = () => {
    const now = panel.hidden;
    show(now);
    remember(now);
  };
  panel.querySelector('[data-close-help]').onclick = () => { show(false, { focus: true }); remember(false); };
  // Escape closes Help from inside it or from its button (round 14: the
  // Close button shows Esc, but focus stays on Help after pressing it).
  const onEscape = (event) => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.stopPropagation();
    show(false, { focus: true });
    remember(false);
  };
  panel.onkeydown = onEscape;
  button.onkeydown = onEscape;
}

const CLOSE = '<button class="btn small sheetClose" type="button" data-close-help>Close <kbd aria-hidden="true">Esc</kbd></button>';
