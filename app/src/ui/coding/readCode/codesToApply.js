// The codes of the open answer under each answer the computer found, for
// the person to press the ones that fit (design round of 27 Dec 2026,
// "Prevent wrong codes on similar answers"). One button offered the code
// applied last, whichever part of the open answer was alike: with two or
// three codes on the open answer it fitted 38 similar answers in 100, and
// one of its codes fitted 79. Which one is the person's to judge, so none
// is put forward. The same row shows the codes an answer has already, so a
// new one is seen to stand beside them (Norman: gulf of evaluation).
//
// Of the similar answers in the made-up files, 3 in 4 hold an idea that none of
// the open answer's codes names. With only those to press, the nearest one was
// pressed or the idea was left out, so another code, new or one the person
// has, is typed in the same row (29 Dec 2026).
import { codeTint, codeTintWords } from '../../highlight.js';
import { $, $$, esc } from '../../dom.js';
import { codingWords } from '../../../core/methods.js';
import { typedOn } from './typedCode.js';
import { wireOwnCode } from './ownCode.js';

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

const othersOn = (ws, j, but) => ws.project.codes.codesOf(ws.answer(j).id).filter((code) => !but.includes(code));

// The codes answer j has, as they stand on it.
function codesOn(ws, j, codes = othersOn(ws, j, [])) {
  return codes.length ? `<span class="srOnly">${ws.project.words('Codes')}: </span>${codes.map((code) => hasHtml(ws, code)).join('')}` : '';
}

export function codesOnHtml(ws, j) {
  const on = codesOn(ws, j);
  return on ? `<div class="applyCodes">${on}</div>` : '';
}

// A code that is none of these. Typed and not applied, it is still there when
// the list is drawn again (typedCode.js).
function anotherHtml(ws, j, key) {
  const isOpen = ws.anotherFor === j || Boolean(typedOn(ws, ws.answer(j).id).trim());
  if (!isOpen) return `<button type="button" class="code applyOne" data-another="${j}" data-focus="${key}-another" aria-expanded="false"><span aria-hidden="true">+</span> ${ws.project.words('Another code')}</button>`;
  return ws.project.words`<form class="newTheme anotherCode" data-another-for="${j}" data-key="${key}">
      <input class="field" data-focus="${key}-own" placeholder="${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).field)}" aria-label="Another code for ${esc(ws.studentName(j).toLowerCase())}" aria-describedby="${key}-error" autocomplete="off" enterkeyhint="done">
      <button class="btn small make" type="submit">Apply code</button>
      <p class="formError" id="${key}-error" role="alert"></p>
    </form>`;
}

// The row under answer j: the codes it has, then the open answer's, those
// just applied to it and another one. '' while
// the open answer has no code: another answer's codes would steer the first
// one (anchoring). key: tells this list's buttons from another's, for focus.
export function codesToApplyHtml(ws, j, key, centre = ws.current) {
  const codes = codesToApply(ws, centre);
  if (!codes.length) return '';
  const shown = ws.allCodesFor === centre || codes.length <= MOST_SHOWN + 1 ? codes : codes.slice(0, MOST_SHOWN);
  const left = codes.length - shown.length;
  const more = left ? `<button type="button" class="btn small" data-more-codes data-focus="${key}-more">${left} more</button>` : '';
  const { id } = ws.answer(j);
  const others = othersOn(ws, j, codes);
  const press = (code, n) => pressHtml(ws, j, code, `${key}-${n}`);
  const justApplied = others.filter((code) => canRemove(ws, id, code)).map((code, n) => press(code, codes.length + n)).join('');
  const another = j === centre ? '' : anotherHtml(ws, j, key); // the picked answer has its own field
  return `<div class="applyCodes" role="group" aria-label="${ws.project.words('Codes')}">${codesOn(ws, j, others.filter((code) => !canRemove(ws, id, code)))}${shown.map(press).join('')}${more}${justApplied}${another}</div>`;
}

// foundAs(j): what the audit trail calls the answer. The button pressed
// keeps the focus and its place, so a slip is put right where it was made.
// change(work): does the work, keeping the place of the list it is in.
// redraw(focus): draws a list that draws itself, instead of the whole screen.
export function wireCodesToApply(body, ws, foundAs, { centre = ws.current, change = (work) => work(), redraw = null } = {}) {
  const draw = (focus) => {
    if (redraw) { redraw(focus); return; }
    ws.focusNext(focus);
    change(() => ws.render());
  };
  wireAnother(body, ws, foundAs, { change, redraw, draw });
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
      draw(button.dataset.focus.replace('more', String(MOST_SHOWN)));
    };
  }
}

function wireAnother(body, ws, foundAs, { change, redraw, draw }) {
  for (const button of $$('[data-another]', body)) {
    button.onclick = () => {
      ws.anotherFor = Number(button.dataset.another);
      const own = button.dataset.focus.replace('another', 'own');
      draw(own);
      // Room for the list of codes below the field: above it, it would lie
      // over the answer being judged.
      ws.container.querySelector(`[data-focus="${own}"]`)?.scrollIntoView?.({ block: 'nearest' });
    };
  }
  for (const form of $$('[data-another-for]', body)) wireAnotherForm(form, ws, foundAs, { change, redraw, draw });
}

function wireAnotherForm(form, ws, foundAs, { change, redraw, draw }) {
  const j = Number(form.dataset.anotherFor);
  const { key } = form.dataset;
  const field = $('.field', form);
  wireOwnCode(ws, {
    form,
    field,
    error: $('.formError', form),
    index: j,
    apply: (name) => (ws.project.codes.hasCode(ws.answers[j].id, name) ? null : ws.codeFound(j, name, foundAs(j))),
    done: (code) => {
      ws.anotherFor = null;
      change(() => ws.changedAt(`${key}-another`, redraw));
      ws.say(`Coded “${code}”.`);
    },
  });
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || field.value.trim()) return;
    event.preventDefault();
    ws.anotherFor = null;
    draw(`${key}-another`);
  });
}
