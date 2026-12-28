// The Memos step (round 1 design, option A): write a memo about one or more
// codes or categories, or the whole project, and find memos again by what
// they are about. Codes with no memo yet are listed, and each can be
// picked to write about. Charmaz: memos are about codes and categories and
// how they relate; Timmermans and Tavory: memos keep surprises and hunches.
import { $, $$, esc } from './dom.js';
import { memoWhen } from './memoBlock.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { subjectsOf, byLine } from '../core/memos.js';
import { sameName } from '../core/names.js';

// What is being written, kept while the step is drawn again: { picked:
// [{ kind, ref }], draft }.
const writing = new WeakMap();
const stateOf = (project) => {
  if (!writing.has(project)) writing.set(project, { picked: [], draft: '' });
  return writing.get(project);
};

const keyOf = ({ kind, ref }) => `${kind}|${ref ?? ''}`;
const sameSubject = (a, b) => a.kind === b.kind && (a.kind === 'code' ? sameName(a.ref ?? '', b.ref ?? '') : a.ref === b.ref);

function nameOf(project, { kind, ref }) {
  if (kind === 'code') return project.words`the code “${ref}”`;
  if (kind === 'category') return project.words`the category “${project.categories.byId(ref)?.name ?? 'since removed'}”`;
  if (kind === 'answer') return 'an answer';
  if (kind === 'interview') return 'a student’s answers';
  return 'the whole project';
}

// target(about) -> { label, open? }: how the screen names an answer and
// opens it. Falls back to plain names.
// steps: the route's numbered steps ({ label, number }), for "Next time,
// start at" on a memo about the whole project (design round 41).
export function renderMemosStep(body, { project, memoTarget = null, onChange, steps = [] }) {
  const label = (about) => (memoTarget && ['answer', 'interview'].includes(about.kind) ? memoTarget(about).label : nameOf(project, about));
  const state = stateOf(project);
  const numbered = steps.filter((s) => s.number);
  body.innerHTML = `<div class="memoStep">${writeHtml(project, state, label, numbered)}${listHtml(project, label, memoTarget)}</div>`;
  wire(body, { project, state, label, memoTarget, onChange, steps: numbered });
}

// The Memos page (design round 13, 4A): the Memos step's screen, with a
// heading of its own and a way back when the method has no Memos step.
export function renderMemosPage(body, ws, ownPage) {
  renderMemosStep(body, { project: ws.project, memoTarget: ws.memoTarget ? (about) => ws.memoTarget(about) : null, onChange: () => ws.changedAs('Memo saved'), steps: ws.routeNav?.steps ?? [] });
  if (!ownPage) return;
  const step = ws.routeNav.steps[ws.routeNav.current]; // the step the person came from
  const head = document.createElement('div');
  head.className = 'pageHead';
  head.innerHTML = `${titleWithHelpHtml('<h2 class="homeTitle" id="memosTitle" tabindex="-1" data-focus="memosTitle">Memos</h2>', 'memosHelp')}
    ${step ? `<button class="btn small back" id="memosBack" data-focus="memosBack">Back to ${esc(step.number ? `step ${step.number}, ${step.label}` : step.label)}</button>` : ''}`;
  body.prepend(head);
  fillHelp($('#memosHelp', body), $('#memosHelpBtn', body), body);
  $('#memosBack', body)?.addEventListener('click', () => ws.routeNav.open(ws.routeNav.current, ws));
}

function writeHtml(project, state, label, steps = []) {
  const codes = project.codes.names().filter((c) => !state.picked.some((p) => p.kind === 'code' && sameName(p.ref, c)));
  const categories = project.categories.categories.filter((c) => !state.picked.some((p) => p.kind === 'category' && p.ref === c.id));
  const picked = state.picked.length
    ? state.picked.map((p, k) => `<button class="chip" data-unpick="${k}" data-focus="unpick-${k}" aria-label="Remove ${esc(label(p))} from this memo">${esc(label(p))} <span aria-hidden="true">×</span></button>`).join('')
    : '<span class="small">the whole project</span>';
  const options = (codes.length ? `<optgroup label="${project.words('Codes')}">${codes.map((c) => `<option value="code|${esc(c)}">${esc(c)}</option>`).join('')}</optgroup>` : '')
    + (categories.length ? `<optgroup label="${project.words('Categories')}">${categories.map((c) => `<option value="category|${esc(c.id)}">${esc(c.name)}</option>`).join('')}</optgroup>` : '');
  const two = state.picked.length > 1;
  return `<section class="box memoWrite" aria-labelledby="memoWriteTitle"><h3 id="memoWriteTitle">Write a memo</h3>
    <div class="memoAbout"><span class="small"><b>About:</b></span>${picked}</div>
    ${options ? project.words`<label class="memoAdd"><span class="small">Add a code or category</span>
      <select class="field" id="memoAdd" data-focus="memoAdd"><option value="">Choose one</option>${options}</select></label>` : ''}
    <form id="memoForm" class="memoFormStep">
      <label class="srOnly" for="memoText">Memo</label>
      <textarea class="field" id="memoText" data-focus="memoText" rows="4" placeholder="${two ? 'How do they relate? Where do they differ?' : 'What are you thinking? The memo is kept with today’s date.'}">${esc(state.draft)}</textarea>
      ${!state.picked.length && steps.length ? `<label class="memoNext"><span class="small">Next time, start at</span>
        <select class="field" id="memoNext" data-focus="memoNext"><option value="">Where I stopped</option>${steps.map((st) => `<option value="${esc(st.label)}"${state.next === st.label ? ' selected' : ''}>Step ${st.number}, ${esc(st.label)}</option>`).join('')}</select></label>` : ''}
      <label class="tickRow small"><input type="checkbox" id="memoReflexive" data-focus="memoReflexive"> Reflexive journal entry: about my own position and how it shapes the analysis</label>
      <p class="formError" id="memoError" role="alert"></p>
      <div class="nav"><button class="btn make" type="submit" data-focus="memoSave">Save memo</button></div>
    </form></section>`;
}

// Memos grouped by what they are about: codes, categories, answers, the
// whole project. A memo about two codes shows under both.
function listHtml(project, label, memoTarget) {
  const groups = new Map();
  for (const memo of project.memos.newestFirst()) {
    for (const subject of subjectsOf(memo)) {
      const key = ['answer', 'interview'].includes(subject.kind) ? `${subject.kind}|` : subject.kind === 'code' ? `code|${(project.findCode(subject.ref) ?? subject.ref).toLowerCase()}` : keyOf(subject);
      if (!groups.has(key)) groups.set(key, { subject, memos: [] });
      groups.get(key).memos.push(memo);
    }
  }
  const order = { code: 0, category: 1, interview: 2, answer: 3, project: 4 };
  const sorted = [...groups.values()].sort((a, b) => order[a.subject.kind] - order[b.subject.kind] || label(a.subject).localeCompare(label(b.subject), 'nb'));
  const heading = (subject) => (subject.kind === 'answer' ? 'Answers' : subject.kind === 'interview' ? 'Students (familiarisation)' : label(subject).replace(/^the /, (t) => t.charAt(0).toUpperCase() + t.slice(1)));
  const blocks = sorted.map(({ subject, memos }) => `<section class="memoGroup"><h4>${esc(heading(subject))}</h4><ul class="memoList">${memos.map((m) => memoItem(project, m, subject, label, memoTarget)).join('')}</ul></section>`).join('');
  const without = project.codes.names().filter((code) => !project.memos.about('code', code).length);
  const missing = without.length
    ? project.words`<div class="memoMissing"><p class="small"><b>Codes without a memo:</b></p><div class="nav" data-arrows role="group" aria-label="Codes without a memo">${without.map((code, k) => `<button class="btn small" data-write="${esc(code)}" data-focus="write-${k}">${esc(code)}</button>`).join('')}</div>
</div>`
    : '';
  return project.words`<section class="box memoAll" aria-labelledby="memoAllTitle"><h3 id="memoAllTitle">Your memos</h3>
    <p data-help="">Every memo in the project, by what it is about, newest first. Memos on an answer, a code or a category are written there and listed here too. Press a code without a memo to write one.</p>
    <p class="small">Kept in this browser with your codes; nothing in them is sent anywhere.</p>
    ${blocks || '<p class="small">No memos yet.</p>'}${missing}</section>`;
}

function memoItem(project, memo, under, label, memoTarget) {
  const others = subjectsOf(memo).filter((s) => !(s.kind === under.kind && (['answer', 'interview'].includes(s.kind) || sameSubject(s, under))));
  const answer = subjectsOf(memo).find((s) => s.kind === 'answer' || s.kind === 'interview');
  const go = answer && memoTarget?.(answer).open ? `<button class="btn small" data-memo-go="${esc(memo.id)}">Go to ${esc(label(answer))}</button>` : '';
  return `<li><span class="small">${esc(memoWhen(memo.at))}${esc(byLine(memo))}${memo.reflexive ? ' · reflexive journal' : ''}${['answer', 'interview'].includes(under.kind) ? ` · ${esc(label(subjectsOf(memo).find((s) => s.kind === under.kind)))}` : ''}</span><p>${esc(memo.text)}</p>
    ${others.length ? `<p class="small">Also about ${others.map((s) => esc(label(s))).join(' and ')}</p>` : ''}${go}</li>`;
}

function wire(body, { project, state, label, memoTarget, onChange, steps = [] }) {
  const redraw = (focusKey) => {
    renderMemosStep(body, { project, memoTarget, onChange, steps });
    if (focusKey) $(`[data-focus="${CSS.escape(focusKey)}"]`, body)?.focus();
  };
  const text = $('#memoText', body);
  text.oninput = () => { state.draft = text.value; $('#memoError', body).textContent = ''; };
  const next = $('#memoNext', body);
  if (next) next.onchange = () => { state.next = next.value; };
  const pick = (subject) => {
    if (!state.picked.some((p) => sameSubject(p, subject))) state.picked.push(subject);
  };
  const add = $('#memoAdd', body);
  if (add) add.onchange = () => {
    if (!add.value) return;
    const cut = add.value.indexOf('|');
    pick({ kind: add.value.slice(0, cut), ref: add.value.slice(cut + 1) });
    redraw('memoAdd');
  };
  for (const button of $$('[data-unpick]', body)) button.onclick = () => {
    state.picked.splice(Number(button.dataset.unpick), 1);
    redraw(state.picked.length ? 'unpick-0' : 'memoText');
  };
  for (const button of $$('[data-write]', body)) button.onclick = () => {
    pick({ kind: 'code', ref: button.dataset.write });
    redraw('memoText');
  };
  for (const button of $$('[data-memo-go]', body)) button.onclick = () => {
    const memo = project.memos.memos.find((m) => m.id === button.dataset.memoGo);
    memoTarget(subjectsOf(memo).find((s) => s.kind === 'answer' || s.kind === 'interview')).open();
  };
  $('#memoForm', body).onsubmit = (event) => {
    event.preventDefault();
    const [first = { kind: 'project', ref: null }, ...also] = state.picked;
    const words = state.picked.length ? state.picked.map(label).join(' and ') : 'the project';
    const plan = state.picked.length ? null : (next?.value || null);
    try { project.writeMemo(first, text.value, words, also, { next: plan, reflexive: Boolean($('#memoReflexive', body)?.checked) }); } catch (error) {
      $('#memoError', body).textContent = error.message;
      text.focus();
      return;
    }
    state.picked = [];
    state.draft = '';
    state.next = '';
    onChange();
    $('#announce')?.replaceChildren(document.createTextNode('Memo saved.'));
  };
}
