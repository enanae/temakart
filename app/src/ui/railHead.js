// The top of the list of steps, and the mark on the steps that are not the
// method's own (plan 5, week 4; option B of the design walk, 8 of 18 users
// and 15 of 18 read it right): temakart's logo after the step's name, as
// software marks who put a thing there (source badges on App Store and
// Marketplace items), with one key line under the method's name (map
// legends, Bertin 1967). The step's own page says it in words.
import { esc } from './dom.js';
import { methodById, kindOf } from '../core/methods.js';

const LOGO = '<img class="addedMark" src="icons/mark-small.svg" alt="" width="14" height="14">';

// After a step's name: the logo, and the same in words for a screen reader.
export const addedMarkHtml = (step) => (step.added ? ` ${LOGO}<span class="srOnly">, added by temakart</span>` : '');

// Under the step's heading, on every screen size.
export const addedWords = (step) => (step.added ? `temakart adds this step to your method, ${step.added}.` : '');

export function railHeadHtml(project, steps = []) {
  const method = project.method && methodById(project.method.id);
  if (!method) return '';
  // Round 79: while the way waits until step 2, no kind is named.
  const kind = project.method.pending ? null : kindOf(method, project.method.kind);
  const key = steps.some((step) => step.added) ? `<span class="small addedKey">${LOGO} added by temakart</span>` : '';
  return `<p class="railMethod"><b>${esc(method.name)}</b>${kind?.cite ? `<span class="small">${esc(kind.cite)}</span>` : ''}${key}</p>`;
}
