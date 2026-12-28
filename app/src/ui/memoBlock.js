// One memo block, the same wherever a memo can be written: on a code card,
// a category, an answer, and in the project's Memos panel (epic A3).
// Memos are listed newest first under "Write a memo"; the button stays in
// place when the writing box opens under it.
import { $, $$, esc } from './dom.js';
import { byLine } from '../core/memos.js';

export const memoWhen = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// about: { kind, ref }. A key names the block in data attributes.
export const memoKey = ({ kind, ref = null }) => `${kind}|${ref ?? ''}`;
export const aboutOf = (key) => {
  const cut = key.indexOf('|');
  return { kind: key.slice(0, cut), ref: key.slice(cut + 1) || null };
};

function memoList(memos) {
  if (!memos.length) return '';
  return `<ul class="memoList">${memos.map((m) => `<li><span class="small">${esc(memoWhen(m.at))}${esc(byLine(m))}${m.discussed ? ' · discussed with a colleague' : ''}${m.reflexive ? ' · reflexive journal' : ''}</span><p data-own>${esc(m.text)}</p></li>`).join('')}</ul>`;
}

// memos: newest first. writing: { key, draft } or null.
export function memoBlockHtml(about, memos, writing, { heading = 'Memos' } = {}) {
  const key = memoKey(about);
  const open = writing?.key === key;
  const form = open ? `<form class="memoForm" data-memo-form="${esc(key)}">
      <textarea class="field" data-memo-text="${esc(key)}" data-focus="memoText" rows="3" aria-label="New memo" placeholder="What are you thinking? The memo is kept with today's date.">${esc(writing.draft)}</textarea>
      <label class="tickRow small"><input type="checkbox" data-memo-discussed data-focus="memoDiscussed"${writing.discussed ? ' checked' : ''}> Discussed with a colleague</label>
      <p class="formError" role="alert"></p>
      <div class="nav"><button class="btn small make" type="submit" data-focus="memoSave">Save memo</button><button class="btn small" type="button" data-memo-cancel="${esc(key)}">Cancel</button></div>
    </form>` : '';
  return `<div class="memos">
    <div class="memoHead"><b>${esc(heading)}</b><button class="btn small make" data-memo-open="${esc(key)}" data-focus="memo-${esc(key)}" aria-expanded="${open}" aria-keyshortcuts="W">Write a memo <kbd class="keyHint" aria-hidden="true">W</kbd></button></div>
    ${form}${memoList(memos)}
  </div>`;
}

// Plan 6, week 4 (teacher of Charmaz's grounded theory; option B of the
// design walk): a memo field in plain view beside what it is about, for the
// methods where memos are written on every category throughout. Nothing has
// to be opened first (signifiers, Norman 2013).
export function memoInViewHtml(about, memos, draft, { heading, prompt }) {
  const key = esc(memoKey(about));
  return `<form class="memos memoInView" data-memo-in-view="${key}">
    <div class="memoHead"><label for="memoOn-${key}"><b>${esc(heading)}</b></label><button class="btn small make" type="submit" data-focus="memoSave-${key}"${draft?.trim() ? '' : ' disabled'}>Save memo</button></div>
    <textarea class="field" id="memoOn-${key}" data-memo-draft="${key}" data-focus="memo-${key}" rows="4" placeholder="${esc(prompt)}">${esc(draft)}</textarea>
    <p class="formError" role="alert"></p>
    ${memoList(memos)}
  </form>`;
}

// handlers: { keep(key, text), save(key, text) -> error or null }. Save memo
// waits until there is something to save. What is
// written is also saved when the person goes on to another part of the
// screen, such as the next step.
export function wireMemosInView(root, handlers) {
  for (const form of $$('[data-memo-in-view]', root)) {
    const area = $('textarea', form);
    const save = () => handlers.save(area.dataset.memoDraft, area.value);
    const button = $('[type="submit"]', form);
    area.oninput = () => { button.disabled = !area.value.trim(); handlers.keep(area.dataset.memoDraft, area.value); };
    area.onblur = (event) => { if (area.value.trim() && event.relatedTarget && !root.contains(event.relatedTarget)) save(); };
    form.onsubmit = (event) => {
      event.preventDefault();
      const error = save();
      if (error) { $('.formError', form).textContent = error; area.focus(); }
    };
  }
}

// handlers: { open(key), close(key) for Esc where that is not cancel, cancel(key), draft(key, text), save(key, text, { discussed }) -> error or null }
export function wireMemoBlocks(root, handlers) {
  for (const button of $$('[data-memo-open]', root)) button.onclick = () => handlers.open(button.dataset.memoOpen);
  for (const button of $$('[data-memo-cancel]', root)) button.onclick = () => handlers.cancel(button.dataset.memoCancel);
  for (const area of $$('[data-memo-text]', root)) {
    area.oninput = () => handlers.draft(area.dataset.memoText, area.value);
    const tick = $('[data-memo-discussed]', area.closest('form'));
    if (tick) tick.onchange = () => handlers.draft(area.dataset.memoText, area.value, tick.checked);
    area.onfocus = () => keepWritingAtEnd(area);
    area.onkeydown = (event) => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); (handlers.close ?? handlers.cancel)(area.dataset.memoText); }
    };
  }
  for (const form of $$('[data-memo-form]', root)) {
    form.onsubmit = (event) => {
      event.preventDefault();
      const error = handlers.save(form.dataset.memoForm, $('textarea', form).value, { discussed: Boolean($('[data-memo-discussed]', form)?.checked) });
      if (error) { $('.formError', form).textContent = error; $('textarea', form).focus(); }
    };
  }
}

// A memo that opens with a start text (what it is about) is continued after it, not before it.
function keepWritingAtEnd(area) {
  if (area.selectionStart === 0 && area.selectionEnd === 0 && area.value) {
    area.setSelectionRange(area.value.length, area.value.length);
  }
}
