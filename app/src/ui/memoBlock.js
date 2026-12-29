// One memo block, the same wherever a memo can be written: on a code card,
// a category, an answer (epic A3). Memos are written in one place, the Memos
// sheet (memosStep.js); the button here opens it about this thing.
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { byLine, wholeMemos } from '../core/memos.js';

export const memoWhen = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

// about: { kind, ref }. A key names the block in data attributes.
export const memoKey = ({ kind, ref = null }) => `${kind}|${ref ?? ''}`;
export const aboutOf = (key) => {
  const cut = key.indexOf('|');
  return { kind: key.slice(0, cut), ref: key.slice(cut + 1) || null };
};

export const continueMemoHtml = ({ id, parts }) => `<button type="button" class="btn small" data-memo-continue="${esc(id)}" data-focus="memoContinue-${esc(id)}" aria-label="Continue the memo of ${esc(memoDay(parts[0].at))}">Continue</button>`;

// One memo with its dates, and the way to continue it.
export function wholeMemoHtml(memo) {
  const partHtml = (part) => `<span class="small">${esc(memoWhen(part.at))}${esc(byLine(part))}${part.discussed ? ' · discussed with a colleague' : ''}${part.reflexive ? ' · reflexive journal' : ''}</span><p data-own>${esc(part.text)}</p>`;
  return `${memo.parts.map(partHtml).join('')}${continueMemoHtml(memo)}`;
}

function memoList(memos) {
  if (!memos.length) return '';
  return `<ul class="memoList">${wholeMemos(memos).map((memo) => `<li>${wholeMemoHtml(memo)}</li>`).join('')}</ul>`;
}

// What a button, or a part of the screen, is about: one key per line, since a
// memo can be about two codes compared.
const keysOf = (subjects) => esc(subjects.map(memoKey).join('\n'));
export const subjectsOfKeys = (keys) => (keys ? keys.split('\n').map(aboutOf) : []);

const memoFocus = (subjects) => `memo-${esc(subjects.map(memoKey).join('+'))}`;

// Marks the part of the screen that is open now, for the Memos sheet to
// follow. beside: what was open just before and may belong to the same thought.
export const openThingAttrs = (subjects, beside = []) => ` data-memo-here="${keysOf(subjects)}"${beside.length ? ` data-memo-beside="${keysOf(beside)}"` : ''}`;

// { about, beside }: what the screen has open, or null where it does not say.
export function openThingIn(root) {
  const here = $('[data-memo-here]', root);
  return here && { about: subjectsOfKeys(here.dataset.memoHere), beside: subjectsOfKeys(here.dataset.memoBeside) };
}

const thisYear = (time) => new Date(time).getFullYear() === new Date().getFullYear();
const memoDay = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(thisYear(time) ? {} : { year: 'numeric' }) });

const written = (memos) => {
  const { length } = wholeMemos(memos);
  return length === 1 && memos.length === 1 ? `1 memo, ${memoDay(memos[0].at)}` : `${plural(length, 'memo')}, last ${memoDay(memos[0].at)}`;
};

// The way to the Memos sheet from the thing itself. Once it has memos the
// button says so, as a mark in the margin would (19-user walk, 28 Dec 2026).
// open: it is the thing the screen shows, so W writes about it.
// start: words the memo opens with.
export function memoButtonHtml(subjects, memos, { open = true, beside = [], start = '', saysHowMany = true } = {}) {
  const keys = keysOf(subjects);
  const known = saysHowMany && memos.length > 0;
  const letter = open ? ' <kbd class="keyHint" aria-hidden="true">W</kbd>' : '';
  return `<button type="button" class="btn small ${known ? 'show' : 'make'} memoOpen" data-memo-open="${keys}" data-focus="${memoFocus(subjects)}"${open ? `${openThingAttrs(subjects, beside)} aria-keyshortcuts="W"` : ''}${start ? ` data-memo-start="${esc(start)}"` : ''}>${known ? written(memos) : `Write a memo${letter}`}</button>`;
}

// The memos on one thing, listed where there is room for them, under the way
// to write one. memos: newest first.
export function memoBlockHtml(about, memos, { heading = 'Memos', open = true, start = '' } = {}) {
  return `<div class="memos">
    <div class="memoHead"><b>${esc(heading)}</b>${memoButtonHtml([about], memos, { open, start, saysHowMany: false })}</div>
    ${memoList(memos)}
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
