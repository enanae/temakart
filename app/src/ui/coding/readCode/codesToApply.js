// The codes of the open answer under each answer the computer found, for
// the person to press the ones that fit (design round of 27 Dec 2026,
// "Prevent wrong codes on similar answers"). One button offered the code
// applied last, whichever part of the open answer was alike: with two or
// three codes on the open answer it fitted 38 similar answers in 100, and
// one of its codes fitted 79. Which one is the person's to judge, so none
// is put forward. The same row shows the codes an answer has already, so a
// new one is seen to stand beside them (Norman: gulf of evaluation).
import { codeTint, codeTintWords } from '../../highlight.js';
import { $$, esc } from '../../dom.js';

const MOST_SHOWN = 4; // line-by-line coding can leave ten codes on one answer

// centre: the answer whose codes they are, the open one or the one picked on
// the map.
export const codesToApply = (ws, centre = ws.current) => ws.project.codes.codesOf(ws.answer(centre).id);

// Applied from such a row and not opened since, or typed on the map just now
// (codeOnMap): pressing it again removes it.
const canRemove = (ws, id, code) => ws.project.suggested.unseen(id, code) || Boolean(ws.codedOnMap?.(id, code));

function pressHtml(ws, j, code, focus) {
  const { id } = ws.answer(j);
  const on = ws.project.codes.hasCode(id, code);
  const fixed = on && !canRemove(ws, id, code);
  const label = fixed ? `Coded “${code}”` : ws.project.words`Apply code “${code}”`;
  const press = on && !fixed ? `Remove “${code}”` : label; // the tooltip says what a press does
  return `<button type="button" class="code applyOne"${codeTint(ws.project.categories, code)} data-apply="${j}" data-code="${esc(code)}" data-focus="${esc(focus)}" aria-pressed="${on}" aria-label="${esc(label)}" title="${esc(press)}"${fixed ? ' disabled' : ''}><span aria-hidden="true">${on ? '✓' : '+'}</span> ${esc(code)}</button>`;
}

const hasHtml = (ws, code) => `<span class="code"${codeTint(ws.project.categories, code)}>${esc(code)}${codeTintWords(ws.project.categories, code)}</span>`;

// The codes answer j has, except those in `but`, as they stand on it.
function codesOn(ws, j, but = []) {
  const codes = ws.project.codes.codesOf(ws.answer(j).id).filter((code) => !but.includes(code));
  return codes.length ? `<span class="srOnly">${ws.project.words('Codes')}: </span>${codes.map((code) => hasHtml(ws, code)).join('')}` : '';
}

export function codesOnHtml(ws, j) {
  const on = codesOn(ws, j);
  return on ? `<div class="applyCodes">${on}</div>` : '';
}

// The row under answer j: the codes it has, then the open answer's. '' while
// the open answer has no code: another answer's codes would steer the first
// one (anchoring). key: tells this list's buttons from another's, for focus.
export function codesToApplyHtml(ws, j, key, centre = ws.current) {
  const codes = codesToApply(ws, centre);
  if (!codes.length) return '';
  const shown = ws.allCodesFor === centre || codes.length <= MOST_SHOWN + 1 ? codes : codes.slice(0, MOST_SHOWN);
  const left = codes.length - shown.length;
  const more = left ? `<button type="button" class="btn small" data-more-codes data-focus="${key}-more">${left} more</button>` : '';
  return `<div class="applyCodes" role="group" aria-label="${ws.project.words('Codes')}">${codesOn(ws, j, codes)}${shown.map((code, n) => pressHtml(ws, j, code, `${key}-${n}`)).join('')}${more}</div>`;
}

// foundAs(j): what the audit trail calls the answer. The button pressed
// keeps the focus and its place, so a slip is put right where it was made.
// change(work): does the work, keeping the place of the list it is in.
// redraw(focus): draws a list that draws itself, instead of the whole screen.
export function wireCodesToApply(body, ws, foundAs, { centre = ws.current, change = (work) => work(), redraw = null } = {}) {
  for (const button of $$('[data-apply]', body)) {
    const j = Number(button.dataset.apply);
    const { code, focus } = button.dataset;
    button.onclick = () => change(() => {
      if (button.getAttribute('aria-pressed') === 'true') ws.removeFound(j, code, focus, foundAs(j), redraw);
      else ws.applyCode(j, code, focus, foundAs(j), redraw);
    });
  }
  for (const button of $$('[data-more-codes]', body)) {
    button.onclick = () => {
      ws.allCodesFor = centre;
      const next = button.dataset.focus.replace('more', String(MOST_SHOWN));
      if (redraw) { redraw(next); return; }
      ws.focusNext(next);
      change(() => ws.render());
    };
  }
}
