// Design round 30, part 2: one answer at a time. Everything the computer
// flags after coding is decided on one screen, with three tabs in the
// field's terms: Suggestions (close in meaning to a code, but not coded),
// Negative cases (coded, but unlike the rest of the code) and Outliers
// (no close neighbour in anyone else's answers). Theme suggestions,
// Negative cases, Outliers and "Find answers close to this code" each open
// it on their own tab; tabs the method leaves out are hidden.
//
// The flagged answer is shown beside the answer it is compared with, so
// the evidence is big enough to judge (Bansal et al. 2021): the coded
// answer it resembles, the most typical answer of the code, or the closest
// other answer. The computer points, the person decides. Keys: Y and N
// decide; J skips, since J moves on in every step (round 4, R10) and S
// already opens the next similar answer.
import { readyLineHtml } from './readyLine.js';
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { closenessLabel } from '../../core/closeness.js';
import { typicalOrder } from '../../core/groupRuns.js';
import { toolOn } from '../../core/route.js';
import { markedHtml } from './parts.js';

export const FLAG_KINDS = Object.freeze({ SUGGESTIONS: 'suggestions', NEGATIVE: 'negative', OUTLIERS: 'outliers' });

const TAB_NAMES = {
  [FLAG_KINDS.SUGGESTIONS]: 'Suggestions',
  [FLAG_KINDS.NEGATIVE]: 'Negative cases',
  [FLAG_KINDS.OUTLIERS]: 'Outliers',
};

// The tab a step opens on.
const KIND_OF_TOOL = { growTheme: FLAG_KINDS.SUGGESTIONS, negativeCases: FLAG_KINDS.NEGATIVE, outliers: FLAG_KINDS.OUTLIERS };

const HELP = 'The computer points, you decide. It reads meaning, not opinion, and may miss irony or dialect. Suggestions are answers close in meaning to the ones you coded, but without the code. Negative cases are coded answers unlike the rest of their code. Outliers are answers with no close neighbour in anyone else\'s answers; very short answers and answers that repeat someone else\'s sentence are left out. Skip moves an answer to the end of the list for now.';

// [{ i, best }] per answer (index in ws.answers), the loneliest paragraph's
// best closeness, in the order the paragraphs were found.
export function outlierAnswers(ws) {
  const seen = new Map();
  for (const { i, best } of ws.corpus.unusual) {
    const answer = ws.indexById.get(ws.corpus.unit(i).answerId);
    if (answer === undefined) continue;
    if (!seen.has(answer) || best < seen.get(answer)) seen.set(answer, best);
  }
  return [...seen].map(([i, best]) => ({ i, best }));
}

// The tabs this method shows, and the one open now.
function tabsOf(ws) {
  const tool = ws.routeNav.step?.tool;
  const fallback = ws.tab === 'outliers' ? FLAG_KINDS.OUTLIERS : (KIND_OF_TOOL[tool] ?? FLAG_KINDS.NEGATIVE);
  const choice = ws.flagChoice?.tab === ws.tab && ws.flagChoice?.tool === tool ? ws.flagChoice.kind : null;
  const open = choice ?? fallback;
  const on = (t) => toolOn(ws.project, t);
  const codesOn = on('growTheme') || on('negativeCases');
  const shown = [
    codesOn || open === FLAG_KINDS.SUGGESTIONS ? FLAG_KINDS.SUGGESTIONS : null,
    codesOn || open === FLAG_KINDS.NEGATIVE ? FLAG_KINDS.NEGATIVE : null,
    on('outliers') || open === FLAG_KINDS.OUTLIERS ? FLAG_KINDS.OUTLIERS : null,
  ].filter(Boolean);
  return { shown, open };
}

// Design round 30: where the method guards against being steered (Nelson's
// Pattern confirmation, blind coding), the computer's reason stays hidden
// until the person has decided (Buçinca et al. 2021).
const hiddenFirst = (ws) => ws.routeNav.step?.label === 'Pattern confirmation' || toolOn(ws.project, 'groupsHidden');

const HIDDEN_SIDE = `<div class="flagSide hiddenSide">
    <h3 class="small">Suggestion hidden until you decide</h3>
    <p class="small">What the computer compared it with shows after you decide, so your own reading comes first.</p>
  </div>`;

// Skipped answers go to the end of their list, for this visit only.
function skippedSet(ws, kind, code) {
  ws.flagSkipped ??= new Map();
  const key = `${kind}\n${code ?? ''}`;
  if (!ws.flagSkipped.has(key)) ws.flagSkipped.set(key, new Set());
  return ws.flagSkipped.get(key);
}

function skippedLast(list, skipped, indexOf) {
  return [...list.filter((x) => !skipped.has(indexOf(x))), ...list.filter((x) => skipped.has(indexOf(x)))];
}

// Every list, for the counts on the tabs and the answer shown.
function listsOf(ws, code) {
  const lists = { [FLAG_KINDS.SUGGESTIONS]: [], [FLAG_KINDS.NEGATIVE]: [], [FLAG_KINDS.OUTLIERS]: [], codedCount: 0, together: [] };
  if (code) {
    const { close, unlike, codedCount, together } = ws.challenge(code);
    lists[FLAG_KINDS.SUGGESTIONS] = skippedLast(close, skippedSet(ws, FLAG_KINDS.SUGGESTIONS, code), (x) => x.index);
    lists[FLAG_KINDS.NEGATIVE] = skippedLast(unlike, skippedSet(ws, FLAG_KINDS.NEGATIVE, code), (x) => x.index);
    Object.assign(lists, { codedCount, together });
  }
  const unread = outlierAnswers(ws).filter(({ i }) => !ws.isRead(i));
  lists[FLAG_KINDS.OUTLIERS] = skippedLast(unread, skippedSet(ws, FLAG_KINDS.OUTLIERS, null), (x) => x.i);
  return lists;
}

function tabsHtml(shown, open, lists) {
  if (shown.length < 2) return '';
  return `<div class="seg flagTabs" role="group" data-arrows aria-label="What the computer flagged">${shown.map((kind) => `<button class="${kind === open ? 'on' : ''}" aria-pressed="${kind === open}" data-flag-kind="${kind}" data-focus="flag-${kind}">${TAB_NAMES[kind]} <span class="count">${lists[kind].length}</span></button>`).join('')}</div>`;
}

function codePicker(ws, codes, code) {
  return `<label class="pick challengePick"><span><b>Code to check</b></span>
    <select class="field" id="challengeCode" data-focus="challengeCode">${codes.map((c) => `<option value="${esc(c.code)}" ${c.code === code ? 'selected' : ''}>${esc(c.code)} (${plural(c.students, 'student')})</option>`).join('')}</select></label>`;
}

function whyField() {
  return `<label class="whyNote"><span class="small">Why (optional, kept in the audit trail)</span>
    <input class="field" id="flagWhy" data-focus="flagWhy" autocomplete="off"></label>`;
}

function shared(ws, i, j) {
  const words = ws.sharedWords.between(i, j);
  return words.length ? ` · words in common: ${words.map((w) => `<span class="shared">${esc(w)}</span>`).join(', ')}` : '';
}

// "3 students wrote this" when answers with the same words are one decision.
function sameNote(ws, item) {
  if (item.same.length < 2) return esc(ws.studentName(item.index));
  const students = new Set(item.same.map((i) => ws.answer(i).personId)).size;
  return students > 1 ? `${students} students wrote this` : `${item.same.length} answers say this`;
}

function side(heading, ws, index, code, note) {
  return `<div class="flagSide">
    <h3 class="small">${heading}</h3>
    <p>${markedHtml(ws, ws.answer(index), code)}</p>
    <small class="small">${note}</small>
  </div>`;
}

// keys: [[label, id, key]], the two decisions and Skip.
function decisionsHtml(keys) {
  return `<div class="yesNo">${keys.map(([label, id, key]) => `<button class="btn small ${id === 'flagSkip' ? '' : 'decide'}" id="${id}" data-focus="${id}" aria-keyshortcuts="${key}">${esc(label)} <kbd>${key}</kbd></button>`).join('')}</div>`;
}

const left = (n) => (n > 1 ? `<p class="small">${plural(n - 1, 'more answer')} after this one.</p>` : '');

function suggestionHtml(ws, code, list, hidden) {
  if (!list.length) return `<p class="small" tabindex="-1" data-focus="closeEnd">No answer without “${esc(code)}” is close in meaning to the coded ones.</p>`;
  const [first] = list;
  return `<div class="flagPair">
      ${side('Not coded', ws, first.index, code, hidden ? sameNote(ws, first) : `${closenessLabel(first.similarity)}${shared(ws, first.index, first.nearest)} · ${sameNote(ws, first)}`)}
      ${hidden ? HIDDEN_SIDE : side(`Coded “${esc(code)}”`, ws, first.nearest, code, esc(ws.studentName(first.nearest)))}
    </div>
    ${whyField()}
    ${decisionsHtml([['Add the code', 'addCode', 'Y'], ['Not this', 'notThis', 'N'], ['Skip', 'flagSkip', 'J']])}
    ${left(list.length)}`;
}

function negativeHtml(ws, code, list, codedCount, hidden) {
  if (codedCount < 3) return '<p class="small" tabindex="-1" data-focus="unlikeEnd">Needs at least three coded answers to compare.</p>';
  if (!list.length) return `<p class="small" tabindex="-1" data-focus="unlikeEnd">No coded answer stands further from the rest than the others do.</p><p data-help="">That does not mean the answers are alike: in a mixed code, the answers can all be far apart. Very short answers are never flagged, since a few words carry little meaning.</p>`;
  const [first] = list;
  const others = ws.indexesWith(code).filter((i) => i !== first.index);
  const [typical] = typicalOrder(others, { vectors: ws.vectors });
  const maybe = ws.maybeOtherCode(first.index, code);
  return `<div class="flagPair">
      ${side(`Coded “${esc(code)}”`, ws, first.index, code, hidden ? esc(ws.studentName(first.index)) : `Furthest from the rest of this code${maybe ? ` · maybe “${esc(maybe)}”?` : ''} · ${esc(ws.studentName(first.index))}`)}
      ${hidden ? HIDDEN_SIDE : typical === undefined ? '' : side(`Most typical of “${esc(code)}”`, ws, typical, code, esc(ws.studentName(typical)))}
    </div>
    ${whyField()}
    ${decisionsHtml([['Keep the code', 'keepCode', 'Y'], [`Remove “${code}”`, 'removeCode', 'N'], ['Skip', 'flagSkip', 'J']])}
    ${left(list.length)}`;
}

function outlierHtml(ws, list) {
  if (!list.length) return '<p class="small" tabindex="-1" data-focus="outliersEnd">Every outlier is read.</p>';
  const [{ i, best }] = list;
  const answer = ws.answers[i];
  const surprising = ws.project.theories?.surprisedBy(answer.id) ?? [];
  const surprise = surprising.length ? ` · <b>Surprising for ${esc(surprising.map((t) => t.name).join(', '))}</b>` : '';
  const question = answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : '';
  const [closest] = ws.similarTo(i);
  return `<div class="flagPair">
      ${side('Outlier', ws, i, null, `${esc(ws.studentName(i))}${question}${surprise}`)}
      ${closest ? side('Closest other answer', ws, closest[0], null, `only ${closenessLabel(best).toLowerCase()} · ${esc(ws.studentName(closest[0]))}`) : ''}
    </div>
    ${decisionsHtml([[`Open in ${ws.routeNav.nameOf(['readCode'], 'the coding step')}`, 'outlierOpen', 'Y'], ['Mark as read', 'outlierRead', 'N'], ['Skip', 'flagSkip', 'J']])}
    ${left(list.length)}`;
}

export function renderFlaggedTab(body, ws) {
  const { shown, open } = tabsOf(ws);
  const help = `<p data-help="">${esc(HELP)}</p>`;
  if (!ws.hasMeaning) {
    body.innerHTML = `${help}${readyLineHtml(ws, 'The computer compares each answer with the answers closest to it. It is still finding the similar answers.', { waiting: true })}`;
    return;
  }
  const codes = ws.project.codes.countsByStudent((id) => ws.studentOf(id));
  if (ws.challengeCode && !codes.some((c) => c.code === ws.challengeCode)) ws.challengeCode = null;
  const code = ws.challengeCode ?? codes[0]?.code ?? null;
  ws.challengeCode = code;
  const lists = listsOf(ws, code);
  const tabs = tabsHtml(shown, open, lists);
  let panel;
  if (open === FLAG_KINDS.OUTLIERS) {
    panel = outlierHtml(ws, lists[FLAG_KINDS.OUTLIERS]);
  } else if (!code) {
    const step = ws.routeNav.nameOf(['readCode'], 'the coding step');
    panel = `<div class="empty"><p>No codes yet. Code some answers in ${step} first.</p><button class="btn go" id="toRead">Go to ${step}</button></div>`;
  } else {
    const whole = lists.together.length
      ? `<p data-help="">${plural(lists.together.length, 'student')} got this code from the file's codes column, which codes the whole student. For each, the computer uses the one answer closest to the code's other answers.</p>`
      : '';
    panel = codePicker(ws, codes, code) + whole + (open === FLAG_KINDS.SUGGESTIONS
      ? suggestionHtml(ws, code, lists[FLAG_KINDS.SUGGESTIONS], hiddenFirst(ws))
      : negativeHtml(ws, code, lists[FLAG_KINDS.NEGATIVE], lists.codedCount, hiddenFirst(ws)));
  }
  body.innerHTML = `${help}${tabs}<div class="flagPanel" role="region" aria-label="${TAB_NAMES[open]}">${panel}</div>`;
  wire(body, ws, open, code, lists);
}

function wire(body, ws, open, code, lists) {
  const tool = ws.routeNav.step?.tool;
  for (const button of $$('[data-flag-kind]', body)) {
    button.onclick = () => {
      ws.flagChoice = { tab: ws.tab, tool, kind: button.dataset.flagKind };
      ws.focusNext(`flag-${button.dataset.flagKind}`);
      ws.render();
    };
  }
  $('#toRead', body)?.addEventListener('click', () => ws.showTab('code'));
  const picker = $('#challengeCode', body);
  if (picker) picker.onchange = () => { ws.challengeCode = picker.value; ws.focusNext('challengeCode'); ws.render(); };
  const why = () => $('#flagWhy', body)?.value ?? '';
  const first = lists[open][0];
  const skip = () => {
    if (!first) return;
    skippedSet(ws, open, open === FLAG_KINDS.OUTLIERS ? null : code).add(first.index ?? first.i);
    ws.focusNext('flagSkip');
    ws.render();
  };
  // Once decided, a hidden reason is said, so the person can compare.
  const reveal = () => {
    if (!hiddenFirst(ws) || !first) return;
    if (open === FLAG_KINDS.SUGGESTIONS) ws.say(`Decided. The computer found it ${closenessLabel(first.similarity).toLowerCase()} to the coded answer from ${ws.studentName(first.nearest).toLowerCase()}.`);
    else ws.say(`Decided. The computer found it the furthest from the rest of “${code}”.`);
  };
  const actions = {
    addCode: () => { ws.decideClose(true, why(), first); reveal(); },
    notThis: () => { ws.decideClose(false, why(), first); reveal(); },
    keepCode: () => { ws.decideUnlike(true, why(), first); reveal(); },
    removeCode: () => { ws.decideUnlike(false, why(), first); reveal(); },
    outlierOpen: () => { ws.go(first.i); ws.focusNext('quote'); ws.openStepWithTab('code'); },
    outlierRead: () => { ws.markRead(first.i); ws.save(); ws.focusNext('outlierRead'); ws.render(); ws.say('Marked as read.'); },
    flagSkip: skip,
  };
  for (const [id, act] of Object.entries(actions)) {
    const button = $(`#${id}`, body);
    if (button) button.onclick = act;
  }
  const field = $('#flagWhy', body);
  if (field) field.onkeydown = (event) => { if (event.key === 'Escape') field.blur(); };
  const keys = { y: ['addCode', 'keepCode', 'outlierOpen'], n: ['notThis', 'removeCode', 'outlierRead'], j: ['flagSkip'] };
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const ids = keys[event.key.toLowerCase()];
    const button = ids?.map((id) => $(`#${id}`, body)).find(Boolean);
    if (!button) return;
    event.preventDefault();
    button.click();
  };
}
