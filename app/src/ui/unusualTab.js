// Outliers (internally "unusual"): paragraphs with no close neighbour from anyone else.
// They are easy to miss when you follow similar answers.
import { pendingRowsHtml } from './coding/readyLine.js';
import { $, $$, esc } from './dom.js';
import { closenessLabel } from '../core/closeness.js';
import { metaLine } from './readTab.js';
import { shownHtml } from './shownText.js';

export function renderUnusualTab(body, ws) {
  const { corpus } = ws;
  if (!corpus.hasMeaning) {
    body.innerHTML = `<div class="unusual"><p class="lede">Outliers are answers with no close neighbour in anyone else's answers.</p>${ws.meaningStatus.slot()}${pendingRowsHtml(6)}</div>`;
    return;
  }
  // Round 4, R19 and round 5, S8: outliers are read on purpose, one by one.
  // Unread ones come first, ten at a time; read ones fold under a button,
  // and each card says in words whether it is read.
  const unread = corpus.unusual.filter(({ i }) => !ws.isRead(i));
  const read = corpus.unusual.filter(({ i }) => ws.isRead(i));
  ws.outliersShown ??= PAGE;
  const shown = unread.slice(0, ws.outliersShown);
  const more = Math.min(PAGE, unread.length - shown.length);
  body.innerHTML = `<div class="unusual">
    <p class="unusualCount" role="status"><b>${read.length} of ${corpus.unusual.length} read</b>${unread.length ? '' : ' · every outlier is read'}</p>
    <p class="small">${corpus.unusual.length} answers with no close neighbour in anyone else's answers.</p>
    <p data-help="Outliers" data-computer="outliers">Very short answers are left out, because they have no close neighbour only because they say little. So are answers that repeat a sentence from someone else's answer.</p>
    <div class="cards">${shown.map((o) => card(ws, o, false)).join('')}</div>
    ${more > 0 ? `<button class="btn show" id="moreOutliers" data-focus="moreOutliers">Show ${more} more</button>` : ''}
    ${read.length ? `<details class="readOutliers"${ws.outliersReadOpen ? ' open' : ''}><summary class="btn small show">Read (${read.length})</summary><div class="cards">${read.map((o) => card(ws, o, true)).join('')}</div></details>` : ''}
  </div>`;
  for (const button of $$('.card', body)) button.onclick = () => ws.go(Number(button.dataset.i));
  const moreButton = $('#moreOutliers', body);
  if (moreButton) moreButton.onclick = () => { ws.outliersShown += PAGE; ws.focusNext('moreOutliers'); ws.render(); };
  const readList = $('.readOutliers', body);
  if (readList) readList.ontoggle = () => { ws.outliersReadOpen = readList.open; };
}

const PAGE = 10;

function card(ws, { i, best }, seen) {
  const unit = ws.corpus.unit(i);
  const surprising = ws.project?.theories?.surprisedBy(unit.answerId) ?? [];
  const surprise = surprising.length ? ` · <b>Surprising for ${esc(surprising.map((t) => t.name).join(', '))}</b>` : '';
  return `<button class="card${seen ? ' isRead' : ''}" data-i="${i}" data-focus="quote"><span class="num" aria-hidden="true">${seen ? '✓' : ''}</span><span><span class="t">${shownHtml(ws.project, unit)}</span>
    <small><b>${seen ? 'Read' : 'Not read yet'}</b>${surprise} · ${metaLine(ws, unit)} · closest other answer is only ${closenessLabel(best).toLowerCase()}</small></span></button>`;
}
