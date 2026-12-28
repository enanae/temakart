// Reviewing themes against the whole dataset, Braun and Clarke's level two
// (plan 5, week 4; option R2 of the design walk, 3 of 5 method experts):
// the themes on the left, each with where it is found and room for why it
// stands or changes, and on the right the answers in no theme, ten at a
// time. It was a line and ten answers at the foot of the first level, where
// two teachers did not find it. What is compared stands side by side
// (Tufte: adjacent in space).
import { $, $$, esc } from '../dom.js';
import { hlName, hlStyle } from '../highlight.js';
import { plural } from '../plural.js';
import { groupWords } from '../../core/methods.js';
import { isReadForCoding } from '../../core/readForCoding.js';
import { ITEM, partProgress } from '../../core/parts.js';
import { THEME_REVIEW, THEME_REVIEW_NAMES, decidesOnThemes, reviewOf } from '../../core/themeReviews.js';
import { partStripHtml, partFootHtml, wireParts, openPartOf, setOpenPart } from '../partStrip.js';
import { markedHtml } from './parts.js';

const PARTS = 'review:outside';

function answersInNone(ws) {
  const { project } = ws;
  return ws.answersByNumber.map((a) => a.id).filter((id) => isReadForCoding(project, id) && !project.codes.codesOf(id).some((code) => project.categories.categoryOf(code)));
}

function viewOf(ws, ids) {
  const states = ids.map(() => ITEM.LEFT);
  return { unit: 'answer', verb: '', states, at: openPartOf(ws, PARTS, states, () => 0) };
}

function choicesHtml(theme, chosen) {
  return `<div class="seg" role="group" data-arrows aria-label="${esc(`“${theme.name}” against the whole dataset`)}">${Object.entries(THEME_REVIEW_NAMES).map(([choice, label]) => `<button class="${choice === chosen ? 'on' : ''}" data-theme-review="${choice}" data-theme-id="${theme.id}" data-focus="review-${theme.id}-${choice}" aria-pressed="${choice === chosen}">${label}</button>`).join('')}</div>`;
}

// Splitting, combining and discarding are done where themes are made.
const madeIn = (ws) => ws.routeNav.steps.findIndex((step) => step.tool === 'categories' && step.number);

function themeHtml(ws, theme) {
  const { choice, why } = reviewOf(ws.project, theme);
  const where = ws.categoryQuestions(theme);
  const students = ws.project.countsShown() ? ws.ofStudents(ws.categoryStudents(theme).size) : '';
  const at = madeIn(ws);
  const changes = choice && choice !== THEME_REVIEW.KEEP && at >= 0;
  return `<li class="wholeTheme" style="${hlStyle(theme.colour)}"><b>${hlName(theme)}</b>
    ${where || students ? `<span class="small">${[where, students].filter(Boolean).join(' · ')}</span>` : ''}
    ${decidesOnThemes(ws.project.method) ? `<label class="small" for="why-${theme.id}">Does it hold across the whole dataset? Why?</label>
      <textarea class="field" id="why-${theme.id}" rows="1" data-theme-why="${theme.id}" data-focus="why-${theme.id}">${esc(why)}</textarea>
      <div class="nav">${choicesHtml(theme, choice)}${changes ? `<button class="btn small go" data-make-change data-focus="change-${theme.id}">Open step ${ws.routeNav.steps[at].number}</button>` : ''}</div>` : ''}</li>`;
}

function outsideHtml(ws, ids, g) {
  if (!ids.length) return `<p class="small">Every answer opened for coding is in a ${g.one}.</p>`;
  const view = viewOf(ws, ids);
  const { from, to } = partProgress(view.states, view.at);
  const item = (id) => {
    const i = ws.indexById.get(id);
    const codes = ws.project.codes.codesOf(id);
    return `<li class="reviewItem"><p class="small">${esc(ws.answerSource(i))} · ${codes.length ? `coded ${codes.map((code) => `“${esc(code)}”`).join(', ')}` : 'no code'}</p><p class="quote" data-own>${markedHtml(ws, ws.answers[i])}</p>
      <div class="nav"><button class="btn small go" data-open-answer="${i}" data-focus="open-${esc(id)}">Open the answer</button></div></li>`;
  };
  return `${partStripHtml(view)}<ol class="reviewList">${ids.slice(from, to).map(item).join('')}</ol>${partFootHtml(view)}`;
}

export function wholeDatasetHtml(ws) {
  const g = groupWords(ws.project.method);
  const ids = answersInNone(ws);
  return `<div class="wholeDataset">
    <section class="wholeSide" aria-labelledby="wholeThemes"><h3 id="wholeThemes">Your ${g.many}</h3>
      <p class="small">Do they fit the answers as a whole? Read the answers in no ${g.one} beside them: is something missing?</p>
      <ul class="wholeThemes">${ws.project.categories.top.map((theme) => themeHtml(ws, theme)).join('')}</ul></section>
    <section aria-labelledby="wholeOutside"><h3 id="wholeOutside">${plural(ids.length, 'answer')} in no ${g.one}</h3>${outsideHtml(ws, ids, g)}</section></div>
    ${decidesOnThemes(ws.project.method) ? '<p data-help="Against the whole dataset">Braun and Clarke (2006) hold the themes against the whole dataset once each holds together. Some turn out not to be themes, some belong together, and some need to be split. Write why, and choose what you will do. You make the change in the step where you made the themes. You can leave the choice open; nothing is counted. What you choose is in the audit trail and the methods section draft.</p>' : ''}`;
}

export function wireWholeDataset(body, ws) {
  const { project } = ws;
  const themeById = (id) => project.categories.byId(id);
  for (const area of $$('[data-theme-why]', body)) {
    area.oninput = () => { project.draftThemeReview(themeById(area.dataset.themeWhy), area.value); ws.save(); };
    area.onchange = () => { project.noteThemeReview(themeById(area.dataset.themeWhy)); ws.save(); };
  }
  for (const button of $$('[data-theme-review]', body)) button.onclick = () => {
    const theme = themeById(button.dataset.themeId);
    project.reviewTheme(theme, button.dataset.themeReview);
    ws.focusNext(button.dataset.focus);
    ws.changed();
  };
  for (const button of $$('[data-make-change]', body)) button.onclick = () => ws.routeNav.open(madeIn(ws), ws);
  for (const button of $$('[data-open-answer]', body)) button.onclick = () => ws.go(Number(button.dataset.openAnswer));
  const ids = answersInNone(ws);
  wireParts(body, viewOf(ws, ids), (at) => {
    setOpenPart(ws, PARTS, at);
    ws.focusNext(`open-${ids[partProgress(ids.map(() => ITEM.LEFT), at).from]}`);
    ws.render();
  });
  $('.wholeDataset', body)?.querySelectorAll('textarea').forEach((area) => { area.style.height = `${Math.max(36, area.scrollHeight + 2)}px`; });
}
