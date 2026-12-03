// Unusual answers: paragraphs with no close neighbour from anyone else.
// They are easy to miss when you follow similar answers.
import { $$, esc } from './dom.js';
import { closenessLabel } from '../core/closeness.js';
import { metaLine } from './readTab.js';

export function renderUnusualTab(body, ws) {
  const { corpus } = ws;
  body.innerHTML = `<div class="unusual">
    <p class="lede">These ${corpus.unusual.length} answers have no close neighbour in anyone else's interview. Very short answers are left out, because they are lonely only because they say little. So are answers that repeat a sentence from someone else's answer.</p>
    <div class="cards">${corpus.unusual.map(({ i, best }) => {
      const unit = corpus.unit(i);
      return `<button class="card${ws.isRead(i) ? ' isRead' : ''}" data-i="${i}" data-focus="quote"><span class="num">·</span><span><span class="t">${esc(unit.text)}</span>
        <small>${metaLine(ws, unit)} · closest other answer is only ${closenessLabel(best).toLowerCase()}</small></span></button>`;
    }).join('')}</div></div>`;
  for (const card of $$('.card', body)) card.onclick = () => ws.go(Number(card.dataset.i));
}
