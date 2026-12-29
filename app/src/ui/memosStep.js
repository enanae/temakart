// Where memos are written and found again: the Memos sheet beside the work on
// a laptop (projectBar.js), the Memos page on a phone, and the Memos step of
// the methods that have one. A memo starts about what is open in the work and
// can be about several things. Charmaz: memos are about codes and categories
// and how they relate; Timmermans and Tavory: memos keep surprises and hunches.
import { $, $$, esc } from './dom.js';
import { memoWhen, aboutOf, memoKey, wholeMemoHtml } from './memoBlock.js';
import { memoDraftOf, sameSubject } from './memoDraft.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { subjectsOf, wholeMemos } from '../core/memos.js';

const EARLIER_SHOWN = 2; // memos on the thing itself, over the field
const NOTHING_OPEN = { about: [], beside: [] };
const ofAnswers = (kind) => ['answer', 'interview'].includes(kind);

// A thing by its name, where the screen has no name of its own for it.
export function nameOf(project, { kind, ref }) {
  if (kind === 'code') return project.words`the code “${ref}”`;
  if (kind === 'category') return project.words`the category “${project.categories.byId(ref)?.name ?? 'since removed'}”`;
  if (kind === 'answer') return 'an answer';
  if (kind === 'interview') return 'a student’s answers';
  return 'the whole project';
}

// project; memoTarget(about) -> { label, open?, html? }: how the screen names
// an answer, opens it and shows its words.
// thingOpen() -> { about, beside } or null: what the work shows now.
// alsoAbout(subjects) -> [{ label, items: [{ kind, ref, name }] }]: what else a memo about them may be about, nearest first.
// steps: the route's steps, for "Next time, start at" (design round 41).
// onSaved(), onCancel(): what follows; without onCancel there is no Cancel.
// Returns { follow() }: call it when something else is open in the work.
export function renderMemosStep(body, screen) {
  const place = new MemoPlace(body, { memoTarget: null, thingOpen: () => null, alsoAbout: () => [], steps: [], onCancel: null, ...screen });
  place.draw();
  return place;
}

// The Memos page (design round 13, 4A): the Memos step's screen, with a
// heading of its own and a way back when the method has no Memos step.
export function renderMemosPage(body, ws, ownPage) {
  const from = ws.memoFrom ?? null; // the thing whose button opened the page
  renderMemosStep(body, {
    ...memoScreenOf(ws),
    thingOpen: () => null, // nothing else is open beside the page
    onSaved: () => { if (from) ws.backFromMemos(); ws.memoWritten(from ? null : 'memoText'); },
    onCancel: from && (() => ws.backFromMemos()),
  });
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

// What a workspace tells the memo place about itself.
export const memoScreenOf = (ws) => ({
  project: ws.project,
  steps: ws.routeNav?.steps ?? [],
  ...(ws.memoTarget && { memoTarget: (about) => ws.memoTarget(about) }),
  ...(ws.thingOpen && { thingOpen: () => ws.thingOpen() }),
  ...(ws.alsoAbout && { alsoAbout: (subjects) => ws.alsoAbout(subjects) }),
});

class MemoPlace {
  constructor(body, screen) {
    this.body = body;
    this.screen = screen;
    this.drawn = new Map(); // part of the place -> its HTML as drawn last
  }

  get project() { return this.screen.project; }

  get draft() { return memoDraftOf(this.project); }

  label(about) {
    const { memoTarget } = this.screen;
    return memoTarget && ofAnswers(about.kind) ? memoTarget(about).label : nameOf(this.project, about);
  }

  draw() {
    this.goAlong();
    this.body.innerHTML = `<div class="memoStep">${this.formHtml()}<section class="box memoAll" id="memoAll" aria-labelledby="memoAllTitle"></section></div>`;
    this.drawn.clear();
    this.wireForm();
    this.drawParts();
  }

  thingOpen() { return this.screen.thingOpen() ?? NOTHING_OPEN; }

  // The words being written, and the cursor in them, stay as they are.
  follow() {
    this.goAlong();
    this.drawParts();
  }

  // On the Memos page nothing is open beside it, and what the memo is about stays.
  goAlong() {
    const open = this.screen.thingOpen();
    if (!open || !this.draft.follow(open.about)) return;
    this.showsAllEarlier = false;
    this.body.closest('.projectHistory')?.scrollTo?.(0, 0); // its memos are at the top
  }

  drawParts() {
    this.drawPart('#memoAbout', this.aboutHtml(), (part) => this.wireAbout(part));
    this.drawPart('#memoEarlier', this.earlierHtml(), (part) => this.wireEarlier(part));
    this.drawPart('#memoMore', this.moreHtml(), (part) => this.wireMore(part));
    this.drawPart('#memoAll', this.listHtml(), (part) => this.wireList(part));
    this.text.placeholder = this.draft.about.length > 1 ? 'How do they relate? Where do they differ?' : 'What are you thinking? The memo is kept with today’s date.';
  }

  drawPart(selector, html, wire) {
    if (this.drawn.get(selector) === html) return;
    this.drawn.set(selector, html);
    const part = $(selector, this.body);
    part.innerHTML = html;
    wire(part);
  }

  get text() { return $('#memoText', this.body); }

  // ---- what the memo is about ----
  aboutHtml() {
    const { about } = this.draft;
    const chips = about.map((one, k) => `<button type="button" class="chip" data-unpick="${k}" data-focus="unpick-${k}" aria-label="Remove ${esc(this.label(one))} from this memo">${esc(this.label(one))} <span aria-hidden="true">×</span></button>`).join('');
    const near = this.nearby().map((one) => `<button type="button" class="btn small" data-also="${esc(memoKey(one))}" data-focus="also-${esc(memoKey(one))}">+ Also about ${esc(this.label(one))}</button>`).join('');
    return `<div class="memoAbout"><span class="small"><b>About:</b></span>${chips || '<span class="small">the whole project</span>'}</div>${near ? `<div class="nav">${near}</div>` : ''}${this.outOfSightHtml()}`;
  }

  // What is open now, or was just before, and may belong to the same thought.
  nearby() {
    const { about, beside } = this.thingOpen();
    return [...(this.draft.begun ? about : []), ...beside].filter((one) => one.kind !== 'project' && !this.draft.holds(one));
  }

  // The answer's words, once the work shows something else: the memo sheet
  // lost sight of what it was about in the 19-user walk (28 Dec 2026).
  outOfSightHtml() {
    const inSight = this.thingOpen().about;
    const away = this.draft.about.filter((one) => one.kind === 'answer' && !inSight.some((other) => sameSubject(one, other)));
    return away.map((one) => this.screen.memoTarget?.(one).html).filter(Boolean).map((html) => `<blockquote class="memoWords" tabindex="0" data-own>${html}</blockquote>`).join('');
  }

  wireAbout(part) {
    for (const button of $$('[data-unpick]', part)) button.onclick = () => this.change(() => this.draft.remove(Number(button.dataset.unpick)));
    for (const button of $$('[data-also]', part)) button.onclick = () => this.change(() => this.draft.add(aboutOf(button.dataset.also)));
  }

  change(how) {
    how();
    this.drawParts();
    this.text.focus();
  }

  // ---- writing ----
  formHtml() {
    const { draft } = this;
    return `<section class="box memoWrite" aria-labelledby="memoWriteTitle"><h3 id="memoWriteTitle">${draft.continues ? 'Continue the memo' : 'Write a memo'}</h3>
      <form id="memoForm" class="memoFormStep">
        <div id="memoAbout" class="memoAboutPart"></div>
        <div id="memoEarlier" class="memoAboutPart"></div>
        <label class="srOnly" for="memoText">Memo</label>
        <textarea class="field" id="memoText" data-focus="memoText" rows="4">${esc(draft.text)}</textarea>
        <p class="formError" id="memoError" role="alert"></p>
        <div class="nav"><button class="btn make" type="submit" data-focus="memoSave">Save memo</button>${this.screen.onCancel ? '<button class="btn" type="button" id="memoCancel" data-focus="memoCancel">Cancel</button>' : ''}</div>
        <label class="tickRow small"><input type="checkbox" id="memoDiscussed" data-focus="memoDiscussed"${draft.discussed ? ' checked' : ''}> Discussed with a colleague</label>
        <label class="tickRow small"><input type="checkbox" id="memoReflexive" data-focus="memoReflexive"${draft.reflexive ? ' checked' : ''}> Reflexive journal entry: about my own position and how it shapes the analysis</label>
        <div id="memoMore" class="memoMore"></div>
      </form></section>`;
  }

  wireForm() {
    const { body, draft, text } = this;
    text.oninput = () => {
      const before = draft.begun;
      draft.text = text.value;
      $('#memoError', body).textContent = '';
      if (before !== draft.begun) this.follow();
    };
    $('#memoDiscussed', body).onchange = (event) => { draft.discussed = event.target.checked; };
    $('#memoReflexive', body).onchange = (event) => { draft.reflexive = event.target.checked; };
    $('#memoCancel', body)?.addEventListener('click', () => { draft.clear(); this.screen.onCancel(); });
    $('#memoForm', body).onsubmit = (event) => { event.preventDefault(); this.save(); };
  }

  save() {
    try { this.draft.writeTo(this.project, (one) => this.label(one)); } catch (error) {
      $('#memoError', this.body).textContent = error.message;
      this.text.focus();
      return;
    }
    this.screen.onSaved();
  }

  // Other things the memo may be about, and for a memo on the whole project
  // where to start next time.
  moreHtml() {
    const { project, draft } = this;
    const groups = [...this.screen.alsoAbout(draft.about),
      { label: project.words('Codes'), items: project.codes.names().map((code) => ({ kind: 'code', ref: code, name: code })) },
      { label: project.words('Categories'), items: project.categories.categories.map(({ id, name }) => ({ kind: 'category', ref: id, name })) }];
    const options = groups.map(({ label, items }) => [label, items.filter((item) => !draft.holds(item))]).filter(([, items]) => items.length)
      .map(([label, items]) => `<optgroup label="${esc(label)}">${items.map((item) => `<option value="${esc(memoKey(item))}">${esc(item.name)}</option>`).join('')}</optgroup>`).join('');
    const steps = this.screen.steps.filter((s) => s.number);
    return `${options ? `<label class="memoAdd"><span class="small">${draft.about.length ? 'Also about' : project.words('Add a code or category')}</span>
        <select class="field" id="memoAdd" data-focus="memoAdd"><option value="">Choose one</option>${options}</select></label>` : ''}
      ${!draft.about.length && steps.length ? `<label class="memoNext"><span class="small">Next time, start at</span>
        <select class="field" id="memoNext" data-focus="memoNext"><option value="">Where I stopped</option>${steps.map((st) => `<option value="${esc(st.label)}"${draft.next === st.label ? ' selected' : ''}>Step ${st.number}, ${esc(st.label)}</option>`).join('')}</select></label>` : ''}`;
  }

  wireMore(part) {
    $('#memoAdd', part)?.addEventListener('change', ({ target }) => { if (target.value) this.change(() => this.draft.add(aboutOf(target.value))); });
    $('#memoNext', part)?.addEventListener('change', ({ target }) => { this.draft.next = target.value; });
  }

  // ---- the memos written ----
  // On what the memo is about: over the field, where a person who opens
  // "1 memo" reads it at once. Under the form it was below the window's edge.
  onThese() {
    const { draft, project } = this;
    if (draft.continues) return project.memos.newestFirst().filter(({ id, continues }) => [id, continues].includes(draft.continues));
    return draft.about.length ? project.memos.newestFirst().filter((memo) => subjectsOf(memo).some((one) => draft.holds(one))) : [];
  }

  earlierHtml() {
    const memos = wholeMemos(this.onThese());
    if (!memos.length) return '';
    const shown = this.showsAllEarlier ? memos : memos.slice(0, EARLIER_SHOWN);
    return `<ul class="memoList" aria-label="Memos on ${esc(this.draft.about.map((one) => this.label(one)).join(' and '))}">${shown.map((memo) => this.itemHtml(memo, this.draft.about)).join('')}</ul>
      ${memos.length > EARLIER_SHOWN ? `<button type="button" class="btn small show" id="memoEarlierAll" data-focus="memoEarlierAll" aria-expanded="${Boolean(this.showsAllEarlier)}">${this.showsAllEarlier ? 'Show fewer' : `Show all ${memos.length}`}</button>` : ''}`;
  }

  wireEarlier(part) {
    this.wireGo(part);
    $('#memoEarlierAll', part)?.addEventListener('click', () => {
      this.showsAllEarlier = !this.showsAllEarlier;
      this.drawParts();
      $('#memoEarlierAll', part).focus();
    });
  }

  // The other memos, by what they are about.
  listHtml() {
    const { project } = this;
    const here = this.onThese();
    const others = project.memos.newestFirst().filter((memo) => !here.includes(memo));
    const without = project.codes.names().filter((code) => !project.memos.about('code', code).length);
    const missing = without.length ? project.words`<div class="memoMissing"><p class="small"><b>Codes without a memo:</b></p><div class="nav" data-arrows role="group" aria-label="Codes without a memo">${without.map((code, k) => `<button class="btn small" data-write="${esc(code)}" data-focus="write-${k}">${esc(code)}</button>`).join('')}</div></div>` : '';
    return project.words`<h3 id="memoAllTitle">${here.length ? 'Other memos' : 'Your memos'}</h3>
      <p data-help="">Every memo in the project, by what it is about, newest first. Press a code without a memo to write one.</p>
      <p class="small">Kept in this browser with your codes; nothing in them is sent anywhere.</p>
      ${this.groupsHtml(others) || `<p class="small">${here.length ? 'No other memos yet.' : 'No memos yet.'}</p>`}${missing}`;
  }

  // A memo about two codes stands once, under both names. Printed under each,
  // it made the list long to look through.
  groupsHtml(memos) {
    const { project } = this;
    const groups = new Map();
    const codeName = (one) => (one.kind === 'code' ? { kind: 'code', ref: (project.findCode(one.ref) ?? one.ref).toLowerCase() } : one);
    for (const memo of memos) {
      const subjects = subjectsOf(memo);
      const { kind } = subjects[0];
      const key = ofAnswers(kind) ? kind : subjects.map((one) => memoKey(codeName(one))).sort().join('\n');
      if (!groups.has(key)) groups.set(key, { subjects, memos: [] });
      groups.get(key).memos.push(memo);
    }
    const order = { code: 0, category: 1, interview: 2, answer: 3, project: 4 };
    const named = (subjects) => subjects.map((one) => this.label(one)).join(' and ');
    const sorted = [...groups.values()].sort(({ subjects: a }, { subjects: b }) => order[a[0].kind] - order[b[0].kind] || named(a).localeCompare(named(b), 'nb'));
    const heading = (subjects) => ({ answer: 'Answers', interview: 'Students (familiarisation)' }[subjects[0].kind] ?? named(subjects).replace(/^the /, (t) => t.charAt(0).toUpperCase() + t.slice(1)));
    return sorted.map(({ subjects, memos: own }) => `<section class="memoGroup"><h4>${esc(heading(subjects))}</h4><ul class="memoList">${wholeMemos(own).map((memo) => this.itemHtml(memo, ofAnswers(subjects[0].kind) ? [] : subjects)).join('')}</ul></section>`).join('');
  }

  // under: what the memo stands under, which it need not name again.
  itemHtml(whole, under) {
    const others = subjectsOf(whole.parts[0]).filter((one) => !under.some((other) => sameSubject(one, other)));
    const names = others.map((one) => esc(this.label(one))).join(' and ');
    const answer = others.find((one) => ofAnswers(one.kind));
    const go = answer && this.screen.memoTarget?.(answer).open ? `<button type="button" class="btn small" data-memo-go="${esc(memoKey(answer))}">Go to ${esc(this.label(answer))}</button>` : '';
    const words = this.draft.continues === whole.id ? whole.parts.map((part) => `<span class="small">${esc(memoWhen(part.at))}</span><p data-own>${esc(part.text)}</p>`).join('') : wholeMemoHtml(whole);
    return `<li>${words}
      ${names && !(go && others.length === 1) ? `<p class="small">${under.length ? 'Also about' : 'About'} ${names}</p>` : ''}${go}</li>`;
  }

  wireGo(part) {
    for (const button of $$('[data-memo-go]', part)) button.onclick = () => this.screen.memoTarget(aboutOf(button.dataset.memoGo)).open();
  }

  wireList(part) {
    this.wireGo(part);
    const { draft } = this;
    for (const button of $$('[data-write]', part)) button.onclick = () => this.change(() => {
      const code = { kind: 'code', ref: button.dataset.write };
      if (draft.begun) draft.add(code); else draft.startOn([code]);
    });
  }
}
