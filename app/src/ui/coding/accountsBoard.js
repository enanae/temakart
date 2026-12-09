// Design round 57 (one model; phenomenography P1, P5, P6): where the kind
// judges whole students (Åkerlind), the step "Test categories against the
// answers" places whole accounts. The Reviewing columns (round 2a) hold students, not
// answers: one column per category in outcome-space order, least inclusive
// on the left, and first a column of the accounts not placed yet. A
// student's account is all their answers, read whole. Drag a card to a
// column, or press the column's number on it; 0 takes it out again. Each
// student sits in one category: the most inclusive level their account
// reaches (Åkerlind 2005). The category the student's own
// codes point to is shown on the card, never placed without a press.
import { hlName, hlStyle } from '../highlight.js';
import { rulerHtml } from '../ruler.js';
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { readyLineHtml, wireReadyLine } from './readyLine.js';
import { groupWords } from '../../core/methods.js';
import { fromCodes } from '../../core/accounts.js';
import { placedBeforeRewrite, stalePlacements } from '../../core/lookAgain.js';
import { rulesFor } from '../../core/kindRules.js';
import { partnerPlacement } from '../../core/teamFile.js';
import { memoBlockHtml } from '../memoBlock.js';

const SHOWN = 4;
const OUT = 'out';
const num = (n) => n.toLocaleString('en-GB');

// The students with an answer read or coded, in reading order, each with
// their answer ids in the file's order.
export function accountsOf(ws) {
  const { project } = ws;
  const people = new Map();
  // Design round 59: an account holds the answers to the questions chosen for it.
  const inAccount = (answer) => !project.accountQuestions || project.accountQuestions.includes(String(answer.question));
  for (const i of ws.order) {
    const answer = ws.answers[i];
    if (!inAccount(answer)) continue;
    if (!project.readAnswers.has(answer.id) && !project.codes.codesOf(answer.id).length) continue;
    if (!people.has(answer.personId)) people.set(answer.personId, []);
  }
  for (let i = 0; i < ws.answers.length; i += 1) {
    const answer = ws.answers[i];
    if (people.has(answer.personId) && inAccount(answer)) people.get(answer.personId).push(i);
  }
  return [...people].map(([personId, indexes]) => ({ personId: String(personId), indexes }));
}

// Where an account sits: a category that still exists, or null.
const placedIn = (ws, personId) => ws.project.categories.byId(ws.project.placementOf(personId) ?? '') ?? null;

// The columns: not placed yet, then the top categories, least inclusive first.
function columnsOf(ws) {
  return ws.project.categories.outcomeOrder();
}

// Story B1: a thing per rewritten category, for its accounts placed against
// the old description; its id is AGAIN and the category's id.
export const AGAIN = 'again:';

// The step list's things: accounts to look at again, how many accounts are
// placed, then each category.
export function accountThings(ws) {
  const accounts = accountsOf(ws);
  const placed = accounts.filter((a) => placedIn(ws, a.personId)).length;
  const required = rulesFor(ws.project).goingBack === 'required';
  const again = stalePlacements(ws.project).map(({ category, students }) => ({ id: `${AGAIN}${category.id}`, nameHtml: `Since ${hlName(category)} was rewritten`, count: required ? `${students.length} to look at` : '', share: null, colour: null, left: students.length, current: false }));
  // Round 16 cause A: the ring shows how far placing is (placed of all);
  // a category's number is its size in students, the board's unit, and
  // has no ring, since a category is never "done".
  return [...again, { id: OUT, nameHtml: 'Not placed yet', count: num(accounts.length - placed), spoken: `students, ${placed} of ${accounts.length} placed`, share: [placed, accounts.length], colour: null, left: accounts.length - placed, current: false },
    ...columnsOf(ws).map((c) => {
      const n = accounts.filter((a) => placedIn(ws, a.personId) === c).length;
      return { id: c.id, nameHtml: hlName(c), count: num(n), spoken: 'students', share: null, colour: c.colour, left: 0, current: false };
    })];
}

export function renderAccountsBoard(body, ws) {
  const { project } = ws;
  const g = groupWords(project.method);
  const columns = columnsOf(ws);
  const accounts = accountsOf(ws);
  if (!columns.length || !accounts.length) {
    body.innerHTML = `<h2 class="toolHead">Place each account</h2>${readyLineHtml(ws, !columns.length ? `Each student’s account is placed in one of your ${g.many}. You have no ${g.many} yet.` : 'Each student’s account is placed in one category. Read some answers first.')}`;
    wireReadyLine(body, ws);
    return;
  }
  ws.accountsShown ??= {};
  const memoOn = project.categories.byId(ws.reviewTheme) ?? columns[0];
  ws.reviewTheme = memoOn.id;
  const levels = project.categories.levels();
  // Round 16 walk, cause 4: a level only once the person has ordered the
  // outcome space; before that the columns' order means nothing.
  const levelOf = (c) => (project.categories.order.includes(c.id) ? levels.find((l) => l.categories.includes(c))?.level : null);
  const groups = new Map([[OUT, []], ...columns.map((c) => [c.id, []])]);
  for (const a of accounts) groups.get(placedIn(ws, a.personId)?.id ?? OUT).push(a);
  const placed = accounts.length - groups.get(OUT).length;
  body.innerHTML = `<div class="focusedStep reviewStep accountsStep">
    <h2 class="toolHead">Place each account</h2>
    <p class="small"><span>${placed} of ${plural(accounts.length, 'student')} placed</span>${rulerHtml(placed, accounts.length)}</p>
    <p data-help="">Åkerlind (2005): a category of description is a way of seeing, expressed by a whole account. Read each student’s answers together and place the account in the most inclusive ${g.one} it reaches. Your codes stay as working notes; the line on each card says where they point. Students are counted by where their accounts are placed.</p>
    ${accountQuestionsHtml(ws)}
    <p class="keyLine small">Keys on an account: 1 to ${Math.min(9, columns.length)} places it in that column, 0 takes it out.</p>
    ${batchHtml(ws, columns)}
    <div class="reviewBoard" role="list" style="--cols:${columns.length + 1}">
      ${columnHtml(ws, null, groups.get(OUT), accounts.length, null)}
      ${columns.map((c, n) => columnHtml(ws, c, groups.get(c.id), accounts.length, n, levelOf(c))).join('')}
    </div>
    <section class="box reviewMemo" aria-labelledby="reviewMemoTitle">
      <h3 id="reviewMemoTitle" class="srOnly">Memo on ${esc(memoOn.name)}</h3>
      ${memoBlockHtml({ kind: 'category', ref: memoOn.id }, ws.memosAbout({ kind: 'category', ref: memoOn.id }), ws.memoWriting, { heading: `Memo: do the accounts in “${memoOn.name}” share one way of seeing?` })}
    </section>
  </div>`;
  wire(body, ws, columns);
}

// Design round 59 (Åkerlind 2005): which questions form one account, so
// questions about another phenomenon stay out of it. Every question by default.
function accountQuestionsHtml(ws) {
  const questions = [...new Set(ws.answers.map((a) => a.question))].filter((q) => q !== undefined && q !== null && q !== '');
  if (questions.length < 2) return '';
  const chosen = ws.project.accountQuestions;
  const button = (q) => {
    const on = !chosen || chosen.includes(String(q));
    return `<label class="toggle small" title="${esc(ws.corpus.questionName(q))}"><input type="checkbox" data-account-q="${esc(String(q))}" data-focus="accountQ-${esc(String(q))}"${on ? ' checked' : ''}> ${esc(ws.corpus.questionShort(q))}</label>`;
  };
  return `<fieldset class="accountQuestions small"><legend>An account is the answers to</legend><div class="tickRow">${questions.map(button).join('')}</div></fieldset>`;
}

function columnHtml(ws, category, list, total, n, level = null) {
  const id = category?.id ?? OUT;
  const shown = ws.accountsShown[id] ?? SHOWN;
  const head = category
    ? `<h3 id="col-${id}"><kbd class="keysOnly" aria-hidden="true">${n < 9 ? n + 1 : ''}</kbd>${hlName(category)}</h3>
      <p class="small"><span>${level ? `Level ${level} · ` : ''}${plural(list.length, 'student')}</span>${rulerHtml(list.length, total || 1, category.colour)}</p>
      <button class="btn small reviewMemoBtn" data-memo-theme="${id}" data-focus="memoFor-${id}" aria-pressed="${ws.reviewTheme === id}">Memo</button>`
    : `<h3 id="col-${id}"><kbd class="keysOnly" aria-hidden="true">0</kbd>Not placed yet</h3>
      <p class="small"><span>${plural(list.length, 'student')}</span>${rulerHtml(list.length, total || 1)}</p>`;
  return `<section class="reviewCol${category ? '' : ' outCol'}" role="listitem" data-col="${id}"${category ? ` style="${hlStyle(category.colour)}"` : ''} aria-labelledby="col-${id}"${ws.reviewTheme === id ? ' data-memo' : ''}>
    <header class="reviewColHead">${head}</header>
    ${list.length ? `<ol class="reviewList">${list.slice(0, shown).map((a, k) => cardHtml(ws, id, a, k)).join('')}</ol>
      ${list.length > shown ? `<button class="btn small reviewMore" data-more="${id}" data-focus="more-${id}">Show ${Math.min(SHOWN, list.length - shown)} more of ${list.length}</button>` : ''}`
      : `<p class="small reviewDone">${category ? 'No account placed here yet.' : 'Every account you read is placed.'}</p>`}
  </section>`;
}

// Round 16 cause C (layouts sized for real data): placing 200 accounts one
// at a time is heavy. The person ticks the accounts they have read that
// share a way of seeing, then places them together. Each is still placed
// on its own (placeAccount: one judgement and one audit trail line per
// account), so the judgement stays the person's, account by account. The
// line is always there, so ticking moves nothing on the screen.
function batchHtml(ws, columns) {
  const ticked = ws.accountsTicked ??= new Set();
  const n = ticked.size;
  const options = columns.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
  return `<div class="accountBatch small" role="group" aria-label="Place the ticked accounts">
    <span aria-live="polite">${n ? `${plural(n, 'account')} ticked.` : 'Tick accounts to place them together.'}</span>
    <label>Place in <select class="field inline" id="batchTo" data-focus="batchTo">${options}<option value="${OUT}">Not placed yet</option></select></label>
    <button class="btn small decide" id="batchPlace" data-focus="batchPlace"${n ? '' : ' disabled'}>Place ${n ? plural(n, 'account') : 'the ticked accounts'}</button>
  </div>`;
}

function cardHtml(ws, col, { personId, indexes }, k) {
  const name = ws.personName(personId);
  const category = ws.project.categories.byId(col);
  const again = category && placedBeforeRewrite(ws.project, category).includes(personId)
    ? `<p class="small accountAgain">Placed before the description was rewritten. <button class="btn small decide" data-keep-account data-focus="keep-${col}-${k}">Still fits</button></p>` : '';
  const codes = fromCodes(ws.project, indexes.map((i) => ws.answers[i].id));
  const answers = indexes.map((i) => {
    const a = ws.answers[i];
    const q = a.question ? ws.corpus?.questionName?.(a.question) : '';
    return `<p class="quote accountAnswer">${q ? `<span class="small accountQ">${esc(q)}</span> ` : ''}${markedHtml(ws, a)}</p>`;
  }).join('');
  // Story B3 (design round 60, side by side, no score): where the second
  // coder placed the same account, by name; dotted when it differs.
  const partner = ws.project.coders.partner;
  const theirs = partner && !partner.self ? partnerPlacement(partner, personId) : null;
  const side = theirs ? `<p class="small accountTheirs">${esc(partner.name || 'Second coder')} placed it in <span class="sbsCode${category && theirs.toLowerCase() === category.name.toLowerCase() ? '' : ' only'}">${esc(theirs)}</span></p>` : '';
  const hint = codes && col !== codes.id ? `<p class="small accountHint">Your codes point to <span class="hl" style="${hlStyle(codes.colour)}">${esc(codes.name)}</span></p>` : '';
  return `<li class="reviewCard accountCard" tabindex="0" draggable="true" data-person="${esc(personId)}" data-from="${col}" data-focus="acct-${col}-${k}"${again ? ' data-again' : ''} aria-label="${esc(`Account of ${name}${again ? ', placed before the description was rewritten' : ''}`)}">
    <p class="small accountTop"><label class="accountTick"><input type="checkbox" data-tick-account="${esc(personId)}" data-focus="tick-${esc(personId)}"${ws.accountsTicked?.has(personId) ? ' checked' : ''}> <b>${esc(name)}</b></label> · ${plural(indexes.length, 'answer')}</p>
    ${again}${side}${answers}${hint}
    <div class="reviewCardFoot"><button class="btn small" data-open-answer="${indexes[0]}" data-focus="openAcct-${col}-${k}">Open the answer</button></div></li>`;
}

function wire(body, ws, columns) {
  for (const button of body.querySelectorAll('[data-account-q]')) {
    button.onchange = () => {
      const all = [...new Set(ws.answers.map((a) => a.question))].filter((q) => q !== undefined && q !== null && q !== '').map(String);
      const now = new Set(ws.project.accountQuestions ?? all);
      if (button.checked) now.add(button.dataset.accountQ); else now.delete(button.dataset.accountQ);
      if (!now.size) { button.checked = true; ws.say('An account holds the answers to one question at least.'); return; }
      ws.project.setAccountQuestions([...now], all);
      ws.focusNext(button.dataset.focus);
      ws.changed();
    };
  }
  const { project } = ws;
  const book = project.categories;
  const place = (card, category) => {
    const personId = card.dataset.person;
    const name = ws.personName(personId);
    if (!project.placeAccount(personId, category, name)) return;
    ws.focusNext(card.dataset.focus);
    ws.changed();
    ws.say(category ? `Placed the account of ${name} in “${category.name}”.` : `Took the account of ${name} out.`);
  };
  for (const box of $$('[data-tick-account]', body)) box.onchange = () => {
    if (box.checked) ws.accountsTicked.add(box.dataset.tickAccount); else ws.accountsTicked.delete(box.dataset.tickAccount);
    ws.focusNext(box.dataset.focus);
    ws.render();
  };
  const batch = $('#batchPlace', body);
  if (batch) batch.onclick = () => {
    const to = $('#batchTo', body).value;
    const category = to === OUT ? null : book.byId(to);
    let moved = 0;
    for (const personId of ws.accountsTicked) if (project.placeAccount(personId, category, ws.personName(personId))) moved += 1;
    ws.accountsTicked.clear();
    ws.focusNext('batchPlace');
    ws.changed();
    ws.say(category ? `Placed ${plural(moved, 'account')} in “${category.name}”.` : `Took ${plural(moved, 'account')} out.`);
  };
  for (const button of $$('[data-more]', body)) button.onclick = () => {
    ws.accountsShown[button.dataset.more] = (ws.accountsShown[button.dataset.more] ?? SHOWN) + SHOWN;
    ws.focusNext(button.dataset.focus);
    ws.render();
  };
  for (const button of $$('[data-memo-theme]', body)) button.onclick = () => {
    ws.reviewTheme = button.dataset.memoTheme;
    ws.focusNext(`memo-category|${ws.reviewTheme}`);
    ws.render();
    $('.reviewMemo', body)?.scrollIntoView({ block: 'nearest' });
  };
  for (const button of $$('[data-open-answer]', body)) button.onclick = () => ws.go(Number(button.dataset.openAnswer));
  for (const button of $$('[data-keep-account]', body)) button.onclick = () => {
    const card = button.closest('.accountCard');
    place(card, book.byId(card.dataset.from));
  };
  for (const card of $$('.accountCard', body)) {
    card.onkeydown = (event) => {
      if (event.target !== card || event.metaKey || event.ctrlKey || event.altKey) return;
      const n = Number(event.key);
      if (event.key === '0') { event.preventDefault(); place(card, null); return; }
      if (n >= 1 && n <= Math.min(9, columns.length)) { event.preventDefault(); place(card, columns[n - 1]); }
    };
    card.ondragstart = (event) => {
      event.dataTransfer.setData('text/plain', card.dataset.person);
      event.dataTransfer.effectAllowed = 'move';
      body.dataset.dragFrom = card.dataset.from;
      body.dataset.dragPerson = card.dataset.person;
      card.classList.add('dragging');
    };
    card.ondragend = () => { card.classList.remove('dragging'); for (const col of $$('.reviewCol.dropHere', body)) col.classList.remove('dropHere'); };
  }
  for (const col of $$('.reviewCol', body)) {
    col.ondragover = (event) => {
      if (!body.dataset.dragPerson || body.dataset.dragFrom === col.dataset.col) return;
      event.preventDefault();
      col.classList.add('dropHere');
    };
    col.ondragleave = (event) => { if (!col.contains(event.relatedTarget)) col.classList.remove('dropHere'); };
    col.ondrop = (event) => {
      event.preventDefault();
      col.classList.remove('dropHere');
      const card = body.querySelector(`.accountCard[data-person="${CSS.escape(body.dataset.dragPerson ?? '')}"]`);
      delete body.dataset.dragFrom;
      delete body.dataset.dragPerson;
      if (card) place(card, col.dataset.col === OUT ? null : book.byId(col.dataset.col));
    };
  }
}
