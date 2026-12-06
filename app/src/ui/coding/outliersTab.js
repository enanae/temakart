// Outliers on the coding screen (one model for themes, 6 Dec 2026; it was a
// tab of the reading screen): answers with a paragraph that has no close
// neighbour in anyone else's answers. Read on purpose, one by one; pressing
// one opens it for coding. Unread first, ten at a time; read ones fold.
import { readyLineHtml } from './readyLine.js';
import { $, $$, esc } from '../dom.js';
import { closenessLabel } from '../../core/closeness.js';
import { markedHtml } from './parts.js';

const PAGE = 10;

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

function card(ws, { i, best }, seen) {
  const answer = ws.answers[i];
  const surprising = ws.project.theories?.surprisedBy(answer.id) ?? [];
  const surprise = surprising.length ? ` · <b>Surprising for ${esc(surprising.map((t) => t.name).join(', '))}</b>` : '';
  const question = answer.question ? ` · ${esc(ws.corpus.questionName(answer.question))}` : '';
  return `<button class="card${seen ? ' isRead' : ''}" data-go="${i}" data-focus="quote"><span class="num" aria-hidden="true">${seen ? '✓' : ''}</span><span><span class="t">${markedHtml(ws, answer)}</span>
    <small><b>${seen ? 'Read' : 'Not read yet'}</b>${surprise} · ${esc(ws.studentName(i))}${question} · closest other answer is only ${closenessLabel(best).toLowerCase()}</small></span></button>`;
}

export function renderOutliersTab(body, ws) {
  if (!ws.hasMeaning) {
    body.innerHTML = `<div class="unusual">${readyLineHtml(ws, 'Outliers are answers with no close neighbour in anyone else\'s answers. The computer is still finding the similar answers.', { waiting: true })}</div>`;
    return;
  }
  const all = outlierAnswers(ws);
  const isRead = ({ i }) => ws.project.readAnswers.has(ws.answers[i].id);
  const unread = all.filter((o) => !isRead(o));
  const read = all.filter(isRead);
  ws.outliersShown ??= PAGE;
  const shown = unread.slice(0, ws.outliersShown);
  const more = Math.min(PAGE, unread.length - shown.length);
  body.innerHTML = `<div class="unusual">
    <p class="unusualCount" role="status"><b>${read.length} of ${all.length} read</b>${unread.length ? '' : ' · every outlier is read'}</p>
    <p data-help="">Very short answers are left out, because they are lonely only because they say little. So are answers that repeat a sentence from someone else's answer. Press one to read and code it.</p>
    <div class="cards">${shown.map((o) => card(ws, o, false)).join('')}</div>
    ${more > 0 ? `<button class="btn" id="moreOutliers" data-focus="moreOutliers">Show ${more} more</button>` : ''}
    ${read.length ? `<details class="readOutliers"${ws.outliersReadOpen ? ' open' : ''}><summary class="btn small show">Read (${read.length})</summary><div class="cards">${read.map((o) => card(ws, o, true)).join('')}</div></details>` : ''}
  </div>`;
  for (const button of $$('[data-go]', body)) button.onclick = () => { ws.go(Number(button.dataset.go)); ws.focusNext('quote'); ws.openStepWithTab('code'); };
  const moreButton = $('#moreOutliers', body);
  if (moreButton) moreButton.onclick = () => { ws.outliersShown += PAGE; ws.focusNext('moreOutliers'); ws.render(); };
  const readList = $('.readOutliers', body);
  if (readList) readList.ontoggle = () => { ws.outliersReadOpen = readList.open; };
}
