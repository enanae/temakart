// The codes on the grouping board, and the buttons that move a pressed code
// to another category.
import { esc } from '../dom.js';
import { plural } from '../plural.js';
import { rulesFor } from '../../core/kindRules.js';
import { codeTint } from '../highlight.js';
import { openedClass, openedForReaders } from './codeOrder.js';

export function codeCount(ws, code) {
  return new Set(ws.project.codes.answersWith(code).map((id) => ws.studentOf(id))).size;
}

// Design round 9 Dec ("act on the thing, not a form", 12 of 18): once codes
// are pressed, each theme says "Move here" itself, instead of a menu that
// names the themes beside it (direct manipulation with a path that needs no
// dragging: Hutchins, Hollan and Norman 1985). A code in one theme pressed
// on its own also gets "Also here" where the kind lets a code sit in more
// than one place. "Move here" takes it out of every theme it was in.
// Plan 10: the button takes the place of the category's count, so nothing
// grows and the pressed code stays where it was pressed; "Also here" stands on
// an open category, where its codes and their answers are in view.
function moving(ws) {
  const picked = ws.pickedCodes();
  if (picked.length) return { codes: picked, holders: [] };
  if (!ws.chosenCode) return null;
  return { codes: [ws.chosenCode], holders: ws.project.categories.categoriesOf(ws.chosenCode) };
}

const holds = (m, targetId) => (targetId === 'loose' ? !m.holders.length : m.holders.some((c) => c.id === targetId));

export function moveHereHtml(ws, targetId) {
  const m = moving(ws);
  if (!m || holds(m, targetId)) return '';
  const many = m.codes.length > 1;
  const what = many ? `${m.codes.length} ${ws.project.codeNoun[1]}` : `“${esc(m.codes[0])}”`;
  return `<button class="btn small moveHere" data-move-here="${targetId}" data-focus="moveHere-${targetId}">Move ${many ? `${m.codes.length} ` : ''}here<span class="srOnly">: ${what}</span></button>`;
}

export function alsoHereHtml(ws, targetId) {
  const m = moving(ws);
  if (!m?.holders.length || holds(m, targetId) || rulesFor(ws.project).parents !== 'many') return '';
  return `<button class="btn small moveHere" data-also-here="${targetId}" data-focus="alsoHere-${targetId}">Also here<span class="srOnly">: “${esc(m.codes[0])}”</span></button>`;
}

// holder: the category the code is drawn in, or null among the loose codes.
// A code that sits in several categories shows in each, so all but the first
// get a focus key of their own.
export function codeItem(ws, code, holder = null) {
  const chosen = ws.chosenCode === code || ws.pickedCodes().includes(code);
  const first = !holder || ws.project.categories.categoriesOf(code)[0]?.id === holder.id;
  const focus = first ? `code-${code}` : `code-${code}-${holder.id}`;
  return `<button class="code${chosen ? ' chosen' : ''}${holder ? '' : openedClass(ws, code)}"${codeTint(ws.project.categories, code)} draggable="true" data-drag="${esc(code)}" data-focus="${esc(focus)}" aria-pressed="${chosen}">${esc(code)}${holder ? '' : openedForReaders(ws, code)}${ws.project.countsShown() ? ` <span class="count students" aria-label="${plural(codeCount(ws, code), 'student')}">${codeCount(ws, code)}</span>` : ''}</button>`;
}
