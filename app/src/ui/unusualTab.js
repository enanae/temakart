// Outliers (internally "unusual"): paragraphs with no close neighbour from anyone else.
// They are easy to miss when you follow similar answers.
import { $$, esc } from './dom.js';
import { closenessLabel } from '../core/closeness.js';
import { metaLine } from './readTab.js';
import { shownHtml } from './shownText.js';

export function renderUnusualTab(body, ws) {
  const { corpus } = ws;
  if (!corpus.hasMeaning) {
    body.innerHTML = `<div class="unusual"><p class="lede">Outliers are answers with no close neighbour in anyone else's interview. They can be listed once the similar answers are ready.</p>${ws.meaningStatus.slot()}</div>`;
    return;
  }
  // Round 4, R19: outliers are read on purpose, one by one, so the list
  // says how many are read and marks each one in words.
  const read = corpus.unusual.filter(({ i }) => ws.isRead(i)).length;
  body.innerHTML = `<div class="unusual">
    <p class="unusualCount" role="status"><b>${read} of ${corpus.unusual.length} read</b></p>
    <p class="lede">These ${corpus.unusual.length} answers have no close neighbour in anyone else's interview. Very short answers are left out, because they are lonely only because they say little. So are answers that repeat a sentence from someone else's answer.</p>
    <div class="cards">${corpus.unusual.map(({ i, best }) => {
      const unit = corpus.unit(i);
      const seen = ws.isRead(i);
      return `<button class="card${seen ? ' isRead' : ''}" data-i="${i}" data-focus="quote"><span class="num" aria-hidden="true">${seen ? '✓' : '·'}</span><span><span class="t">${shownHtml(ws.project, unit)}</span>
        <small>${seen ? '<b>Read</b> · ' : ''}${metaLine(ws, unit)} · closest other answer is only ${closenessLabel(best).toLowerCase()}</small></span></button>`;
    }).join('')}</div></div>`;
  for (const card of $$('.card', body)) card.onclick = () => ws.go(Number(card.dataset.i));
}
