// "Welcome back": one card per project kept in this browser, at the top of
// the start page, with the step it was left on and a button that opens it
// there (design round 3, 6 December 2026, option B; 17 of 19 simulated
// users chose it). The made-up test files always open, since they come
// from the app's website; a person's own file opens from the copy kept in
// this browser, or else they choose it again and land on the same step.
import { $$, esc } from './dom.js';
import { plural } from './plural.js';
import { loadSession } from '../core/session.js';
import { routeOf, startStep, builtCount } from '../core/route.js';
import { methodLabel } from './methodScreen.js';

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function progressOf(s) {
  if (!s.coding) return `${plural(s.themes, 'theme')}, ${plural(s.read, 'paragraph')} read`;
  const themes = s.themes ? `, ${plural(s.themes, 'theme')}` : '';
  return `${plural(s.codes, 'code')}, ${plural(s.answersRead, 'answer')} read${themes}`;
}

// Where the project was left: { method, step } in words, and the step's
// number for the button (null before a method is chosen).
export function placeOf(key) {
  const { project } = loadSession(key);
  if (!project.chosen) return { method: 'No method chosen yet', step: '', number: null };
  const steps = routeOf(project);
  const at = steps[startStep(steps, project.step)];
  const method = project.method ? methodLabel(project.method.id, project.method.kind) : 'Started before methods were added';
  if (!at?.number) return { method, step: '', number: null };
  return { method, step: `step ${at.number} of ${builtCount(steps)}, ${at.label}`, number: at.number };
}

const carryLabel = (number) => (number ? `Carry on at step ${number}` : 'Carry on');

function confirmHtml(s) {
  return `<p>Remove everything kept for <b>${esc(s.fileName)}</b>: your work, the copy of the file and the remembered similar answers and map? This cannot be undone. Your file on your computer is not changed.</p>
    <div class="nav"><button class="btn away" data-remove="${esc(s.key)}" data-focus="remove">Remove</button><button class="btn" data-keep="${esc(s.key)}" data-focus="keep">Keep it</button></div>`;
}

export function cardHtml(s, confirming) {
  const place = placeOf(s.key);
  const where = [esc(place.method), esc(place.step)].filter(Boolean).join(' · ');
  const actions = confirming ? confirmHtml(s) : `<div class="nav">
      <button class="btn go" data-carry="${esc(s.key)}" data-number="${place.number ?? ''}">${carryLabel(place.number)}</button>
      <button class="btn small away" data-ask="${esc(s.key)}">Remove from this browser</button></div>
    <p class="small" data-no-copy="${esc(s.key)}" hidden>No copy of this file is kept in this browser, so choose the same file from your computer. It opens on the same step.</p>`;
  return `<li class="carryCard${confirming ? ' confirm' : ''}">
    <h2>${esc(s.fileName)}</h2>
    <p>${where}</p>
    <p class="small">${progressOf(s)}, last opened ${when(s.savedAt)}</p>
    ${actions}</li>`;
}

export const carryOnHtml = (saved, confirming) => `<ul class="carryOn" aria-label="Your projects">${saved.map((s) => cardHtml(s, s.key === confirming)).join('')}</ul>`;

// open(key): opens the project from a kept copy or the app's website;
// resolves false when neither has the file. choose(key): asks for the file.
// hasCopy(key): resolves true when it can open without asking.
export function wireCarryOn(container, { open, choose, hasCopy }) {
  for (const button of $$('[data-carry]', container)) {
    const { carry: key } = button.dataset;
    button.onclick = async () => { if (!(await open(key))) choose(key); };
    hasCopy(key).then((can) => {
      if (can || !button.isConnected) return;
      button.textContent = 'Choose the file to carry on';
      container.querySelector(`[data-no-copy="${CSS.escape(key)}"]`).hidden = false;
    });
  }
}
