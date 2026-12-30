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
// pressed or the idea was left out, so a code, new or one the person has, is
// typed there too (29 Dec 2026).
import { codeTint, codeTintWords } from '../../highlight.js';
import { $, $$, esc } from '../../dom.js';
import { codingWords } from '../../../core/methods.js';
import { sameName } from '../../../core/names.js';
import { bringIntoList } from '../intoList.js';
import { typedOn } from './typedCode.js';
import { wireOwnCode } from './ownCode.js';

const MOST_SHOWN = 4; // line-by-line coding can leave ten codes on one answer
const MOST_TYPED = 3; // a long list, as on the map, can bring many

// centre: the answer whose codes they are, the open one or the one picked on
// the map; or { code }, where a list is about one code (answersWithout.js).
export const codesToApply = (ws, centre = ws.current) => (centre.code ? [centre.code] : ws.project.codes.codesOf(ws.answer(centre).id));

// Applied from such a row and not opened since, or typed on the map just now
// (codeOnMap): pressing it again removes it.
const canRemove = (ws, id, code) => ws.project.suggested.unseen(id, code) || Boolean(ws.codedOnMap?.(id, code));

export function pressHtml(ws, j, code, focus) {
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
function codesOn(ws, j) {
  const codes = ws.project.codes.codesOf(ws.answer(j).id);
  return codes.length ? `<span class="srOnly">${ws.project.words('Codes')}: </span>${codes.map((code) => hasHtml(ws, code)).join('')}` : '';
}

export function codesOnHtml(ws, j) {
  const on = codesOn(ws, j);
  return on ? `<div class="applyCodes">${on}</div>` : '';
}

// The answer in use is coded like the open one (29 Dec 2026, design round
// "Help people keep their own codes"): its field first, then its codes and the
// ones to press. With a row of codes under every answer, the nearest one ended
// the question of what the answer says (satisficing: Simon 1956), and all 30
// ideas that three simulated users missed stood on answers that had a code. So
// one answer is in use at a time, the others show their text and their codes,
// and the field stays open after a code, since one code is seldom all.
// What is typed and not applied waits on its answer (typedCode.js).
const inUse = (ws, j) => ws.codingHere === j || Boolean(typedOn(ws, ws.answer(j).id).trim());

function fieldHtml(ws, j, key) {
  return ws.project.words`<form class="newTheme codeHere" data-code-here-for="${j}" data-key="${key}">
      <input class="field" data-focus="${key}-own" placeholder="${esc(codingWords(ws.project.method, ws.routeNav?.step?.tool).field)}" aria-label="Code for ${esc(ws.studentName(j).toLowerCase())}" aria-describedby="${key}-error" autocomplete="off" enterkeyhint="done">
      <button class="btn small make" type="submit">Apply code</button>
      <p class="formError" id="${key}-error" role="alert"></p>
    </form>`;
}

const startHtml = (ws, j, key) => `<button type="button" class="btn small codeThis" data-code-here="${j}" data-focus="${key}-start" aria-label="Code this answer: ${esc(ws.studentName(j).toLowerCase())}">Code this answer</button>`;

// Which of the two shows depends on what stands after it (wireAnswerInUse).
const nextHtml = (key) => `<p class="small" data-last-in-list hidden>This is the last answer in the list.</p><button type="button" class="btn small nextInList" data-next-in-list data-focus="${key}-next" aria-keyshortcuts="Shift+Enter">Next in the list <kbd class="keyHint fromField" aria-hidden="true">⇧↵</kbd></button>`;

// The codes typed under answers of this list, newest last: the next one may
// say the same (backlog 28.3).
// The lists of answers without a code are gone through one after another, so
// they share them.
const listOf = (centre) => (centre.code ? 'without a code' : centre);
const typedInList = (ws, centre) => (ws.typedInList?.of === listOf(centre) ? ws.typedInList.codes.filter((code) => ws.project.findCode(code)) : []);

function rememberTyped(ws, centre, code) {
  const before = typedInList(ws, centre).filter((other) => !sameName(other, code));
  ws.typedInList = { of: listOf(centre), codes: [...before, code] };
}

// The row for answer j: the codes it has, then the centre's, those typed in
// this list and those just applied to it.
function pressRowHtml(ws, j, key, centre) {
  const codes = codesToApply(ws, centre);
  const typed = j === centre ? [] : typedInList(ws, centre).filter((code) => !codes.some((other) => sameName(other, code)));
  const all = ws.allCodesFor === centre;
  const shown = all || codes.length <= MOST_SHOWN + 1 ? codes : codes.slice(0, MOST_SHOWN);
  const lastTyped = all || typed.length <= MOST_TYPED + 1 ? typed : typed.slice(-MOST_TYPED);
  const left = codes.length + typed.length - shown.length - lastTyped.length;
  const more = left ? `<button type="button" class="btn small" data-more-codes data-focus="${key}-more">${left} more</button>` : '';
  const { id } = ws.answer(j);
  const others = othersOn(ws, j, [...codes, ...lastTyped]);
  const press = (code, n) => pressHtml(ws, j, code, `${key}-${n}`);
  const own = others.filter((code) => !canRemove(ws, id, code)).map((code, n) => press(code, `own${n}`)).join('');
  const added = [...lastTyped, ...others.filter((code) => canRemove(ws, id, code))].map((code, n) => press(code, codes.length + n)).join('');
  return `<div class="applyCodes" role="group" aria-label="${ws.project.words('Codes')}">${own}${shown.map(press).join('')}${more}${added}</div>`;
}

// What stands under answer j. '' while the open answer has no code: another
// answer's codes would steer the first one (anchoring). key: tells this
// list's buttons from another's, for focus.
export function codesToApplyHtml(ws, j, key, centre = ws.current) {
  if (!codesToApply(ws, centre).length) return '';
  if (j === centre) return pressRowHtml(ws, j, key, centre); // the picked answer has its own field
  // Where the codes stood before the field came, they stay (a code typed twice
  // because the answer's own were out of sight: simulated user, 29 Dec 2026).
  const parts = centre.code ? [pressRowHtml(ws, j, key, centre), fieldHtml(ws, j, key)] : [fieldHtml(ws, j, key), pressRowHtml(ws, j, key, centre)];
  if (inUse(ws, j)) return `<div class="answerInUse">${parts.join('')}${nextHtml(key)}</div>`;
  if (centre.code) return `<div class="applyCodes">${othersOn(ws, j, [centre.code]).map((code) => hasHtml(ws, code)).join('')}${pressHtml(ws, j, centre.code, `${key}-0`)}${startHtml(ws, j, key)}</div>`; // one code to judge, so it is pressed at once
  return `<div class="applyCodes">${codesOn(ws, j)}${startHtml(ws, j, key)}</div>`;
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
  wireAnswerInUse(body, ws, { foundAs, centre, change, redraw, draw });
  for (const button of $$('[data-apply]', body)) {
    const j = Number(button.dataset.apply);
    const { code, focus } = button.dataset;
    button.onclick = (event) => change(() => {
      if (button.getAttribute('aria-pressed') === 'true') ws.removeFound(j, code, codesToApply(ws, centre).includes(code) ? focus : ownField(button) ?? focus, foundAs(j), redraw);
      else ws.applyCode(j, code, backInField(event, button) ?? focus, foundAs(j), redraw);
    });
  }
  for (const button of $$('[data-more-codes]', body)) {
    button.onclick = () => {
      ws.allCodesFor = centre;
      draw(button.dataset.focus.replace('more', String(MOST_SHOWN)));
    };
  }
}

// After a code pressed with the mouse, the cursor is where the next one is
// typed; with the keyboard it stays on the button. On touch no keyboard opens.
function backInField(event, button) {
  if (!event.detail || matchMedia('(pointer: coarse)').matches) return null;
  return ownField(button);
}

// The field of the answer the button is for. A code made here and removed is
// gone, and its button with it, so the cursor goes there too.
const ownField = (button) => button.closest('.answerInUse')?.querySelector('.field').dataset.focus ?? null;

function wireAnswerInUse(body, ws, { foundAs, centre, change, redraw, draw }) {
  // unread: the answer is new to the person, so it shows from its first line.
  const use = (j, key, { unread = false } = {}) => {
    ws.codingHere = j;
    ws.nearInFull.add(j); // it is judged whole
    draw(`${key}-own`);
    // Room for the list of codes below the field: above it, it would lie
    // over the answer being judged.
    const own = () => ws.container.querySelector(`[data-focus="${key}-own"]`);
    if (centre.code) { // a list that scrolls by itself
      bringIntoList(() => own()?.closest(unread ? 'li' : '.answerInUse'), { below: unread ? 0 : null });
      return;
    }
    const field = own();
    field?.closest('.nearCard, li')?.scrollIntoView?.({ block: 'nearest' });
    field?.scrollIntoView?.({ block: 'nearest' });
  };
  const answers = $$('[data-code-here], [data-code-here-for]', body);
  const keyOf = (place) => place.dataset.key ?? place.dataset.focus.replace(/-start$/, '');
  const indexOf = (place) => Number(place.dataset.codeHere ?? place.dataset.codeHereFor);
  for (const [at, place] of answers.entries()) {
    if (place.dataset.codeHere) { place.onclick = () => use(indexOf(place), keyOf(place)); continue; }
    const next = answers[at + 1];
    const goOn = next && (() => use(indexOf(next), keyOf(next), { unread: true }));
    const button = $('[data-next-in-list]', place.closest('.answerInUse'));
    button.hidden = !next;
    $('[data-last-in-list]', place.closest('.answerInUse')).hidden = Boolean(next);
    if (next) button.onclick = goOn;
    wireField(place, ws, { foundAs, centre, change, redraw, draw, goOn });
  }
}

const CODES_ABOVE = 70; // px: a row or two of the answer's codes stay in view over its field

function wireField(form, ws, { foundAs, centre, change, redraw, draw, goOn }) {
  const j = Number(form.dataset.codeHereFor);
  const { key } = form.dataset;
  const field = $('.field', form);
  wireOwnCode(ws, {
    form,
    field,
    error: $('.formError', form),
    index: j,
    apply: (name) => (ws.project.codes.hasCode(ws.answers[j].id, name) ? null : ws.codeFound(j, name, foundAs(j))),
    done: (code) => {
      rememberTyped(ws, centre, code);
      ws.codingHere = j;
      change(() => ws.changedAt(`${key}-own`, redraw));
      ws.say(`Coded “${code}”.`);
    },
    goOn,
  });
  // Room for the list of codes below the field, not over the answer.
  if (centre.code) field.addEventListener('input', () => bringIntoList(() => form, { below: CODES_ABOVE }), { once: true });
  field.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || field.value.trim()) return;
    event.preventDefault();
    ws.codingHere = null;
    draw(`${key}-start`);
  });
}
