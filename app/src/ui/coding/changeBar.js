// Design round 58 (8 Dec 2026, going back after a change). A change to a
// code puts an item in the list of steps, under the coding step: "Since
// “X” was made" or "Since “X” changed". Pressing it reads the answers
// that change reopened, in the usual coding screen, one at a time. On each
// one the person decides: code it as usual, or press Still fits or Not
// this. Where the kind requires going back, the item says how many are
// left; where it is the analyst's judgement, it shows no count.
import { $, $$, esc } from '../dom.js';
import { CHANGE, DECISION, changeName } from '../../core/changes.js';

export const CHANGE_SCOPE = 'change:';

export const changeOf = (ws, id) => ws.project.openChanges().find((c) => c.id === id) ?? null;

// The change being read, or null.
export function readingChange(ws) {
  const scope = ws.project.codingPattern;
  return typeof scope === 'string' && scope.startsWith(CHANGE_SCOPE) ? changeOf(ws, scope.slice(CHANGE_SCOPE.length)) : null;
}

export function changeThings(ws) {
  const reading = readingChange(ws);
  return ws.project.openChanges().map((c) => ({
    id: c.id,
    nameHtml: esc(changeName(c)),
    count: c.required ? `${c.ids.length} to look at` : '',
    share: c.required ? [c.all - c.ids.length, c.all] : null,
    colour: null,
    left: c.ids.length,
    current: reading?.id === c.id,
  }));
}

export function pickChange(ws, id) {
  const change = changeOf(ws, id);
  if (change) ws.readChange(change);
}

// The bar on an answer that a change reopened, while that change is read.
export function changeHtml(ws, answerId) {
  const change = readingChange(ws);
  if (!change || !change.ids.includes(answerId)) return '';
  const left = change.required ? ` · ${change.ids.length} to look at` : '';
  const coded = ws.project.codes.codesOf(answerId).length > 0;
  const ask = {
    [CHANGE.NEW]: `Read before “${esc(change.label)}” was made: code it, or`,
    [CHANGE.DEFINITION]: `Coded “${esc(change.label)}” before its definition or rule changed:`,
    [CHANGE.THEORY]: `Surprising before you added “${esc(change.label)}”. Read it through that theory, mark it above if it surprises that one too, then`,
    [CHANGE.TRIAL]: `${coded ? 'Coded' : 'Opened'} before the revision: ${coded ? ws.project.words('change its codes') : 'code it'}, or`,
    [CHANGE.TERM]: 'Its uses were coded before the search term’s words changed: change its codes, or',
    [CHANGE.PATTERN]: `Joined or left “${esc(change.label)}” in the new run. Read it, code it if it changes the pattern, then`,
  }[change.what];
  // A new code: Not this leaves the answer as it is. A changed definition:
  // Not this takes the code off, so it looks like a removal.
  const fits = change.what === CHANGE.DEFINITION ? `<button class="btn small decide" data-change-decide="${DECISION.FITS}" data-focus="changeFits">Still fits</button>` : '';
  const not = change.what === CHANGE.THEORY || change.what === CHANGE.PATTERN ? `<button class="btn small decide" data-change-decide="${DECISION.READ}" data-focus="changeNot">Read again</button>`
    : change.what === CHANGE.TRIAL || change.what === CHANGE.TERM ? `<button class="btn small decide" data-change-decide="${DECISION.FITS}" data-focus="changeNot">${ws.project.words(coded ? 'Codes stand' : 'Still no code')}</button>`
      : `<button class="btn small${change.what === CHANGE.DEFINITION ? ' away' : ''}" data-change-decide="${DECISION.NOT}" data-focus="changeNot">Not this</button>`;
  // The revision names itself and its count in the list of steps and beside
  // Read, so its bar is only the question: answer, codes and question fit
  // one laptop window.
  const heading = change.what === CHANGE.TRIAL ? '' : `<p class="small" id="changeAsk"><b>${esc(changeName(change))}</b>${left}</p>`;
  const leaving = ws.leavingChange === change.id
    ? `<form class="changeLeave" id="changeLeave"><label class="small" for="changeReason">Why leave the rest? (goes in the audit trail)</label><input class="field small" id="changeReason" data-focus="changeReason" autocomplete="off"><div class="nav"><button class="btn small" type="submit" data-focus="changeReason">Leave the rest</button><button class="btn small" type="button" data-change-cancel data-focus="changeLeave">Cancel</button></div></form>`
    : '';
  return `<div class="changeBar" role="group" aria-labelledby="changeAsk">${heading}
    <div class="changeActs"><span class="small"${heading ? '' : ' id="changeAsk"'}>${ask}</span>${fits}${not}<button class="btn small" data-change-leave data-focus="changeLeave" aria-expanded="${!!leaving}">Leave the rest…</button></div>${leaving}</div>`;
}

export function wireChange(body, ws) {
  const change = readingChange(ws);
  if (!change) return;
  for (const button of $$('[data-change-decide]', body)) button.onclick = () => {
    const answerId = ws.answer(ws.current).id;
    ws.project.decideChange(change, answerId, button.dataset.changeDecide, ws.studentName(ws.current).toLowerCase());
    ws.nextInChange(change);
  };
  const leave = $('[data-change-leave]', body);
  if (leave) leave.onclick = () => {
    ws.leavingChange = ws.leavingChange === change.id ? null : change.id;
    ws.focusNext(ws.leavingChange ? 'changeReason' : 'changeLeave');
    ws.render();
  };
  const cancel = $('[data-change-cancel]', body);
  if (cancel) cancel.onclick = () => { ws.leavingChange = null; ws.focusNext('changeLeave'); ws.render(); };
  const form = $('#changeLeave', body);
  if (form) form.onsubmit = (event) => {
    event.preventDefault();
    ws.project.leaveChange(change, $('#changeReason', form).value);
    ws.leavingChange = null;
    ws.project.codingPattern = null;
    ws.focusNext('codeField');
    ws.say('Left the rest of the list.');
    ws.changed();
  };
}
