// Grow a theme: the tool proposes answers close to the ones already
// confirmed; the person says yes or no to each. Nothing joins a theme
// without a yes. Keys: Y yes, N no, for the first proposal.
import { $, $$, esc } from './dom.js';
import { peopleCount } from '../core/themes.js';
import { metaLine } from './readTab.js';

function themePicker(ws) {
  return ws.themes.themes.map((theme, k) => {
    const on = k === ws.growTheme;
    return `<button class="chip${on ? ' on' : ''}" data-k="${k}" style="${on ? `background:var(${theme.colour});color:var(${theme.colour}-ink)` : ''}">${esc(theme.name)} <span class="count">${theme.members.size}</span></button>`;
  }).join('');
}

function memberList(ws, theme) {
  return [...theme.members].map((id) => {
    const i = ws.corpus.indexOf(id);
    if (i === undefined) return '';
    const unit = ws.corpus.unit(i);
    const from = theme.proposed.has(id) ? ' · proposed by the tool, confirmed by you' : '';
    return `<button class="card plain" data-i="${i}"><span class="t">${esc(unit.text)}</span><small>${metaLine(ws.corpus, unit)}${from}</small></button>`;
  }).join('');
}

function proposalList(ws, proposals) {
  if (!proposals.length) return '<p class="small">No more close answers. Tag another answer in Read to widen the search.</p>';
  return proposals.map((id, k) => {
    const unit = ws.corpus.unit(ws.corpus.indexOf(id));
    return `<div class="proposal${k ? '' : ' first'}" data-id="${esc(id)}">
      <p>${esc(unit.text)}</p>
      <div class="small">${metaLine(ws.corpus, unit)}</div>
      <div class="yesNo">
        <button class="btn small theme" data-yes="${esc(id)}">Yes, it belongs</button>
        <button class="btn small ghost" data-no="${esc(id)}">No</button>
      </div></div>`;
  }).join('');
}

function emptyState(body) {
  body.innerHTML = `<div class="empty"><h2>No themes yet</h2>
    <p class="small">Make a theme in Read by naming it while you read an answer. Then come back here to find more answers like it.</p></div>`;
}

export function renderGrowTab(body, ws) {
  if (!ws.themes.themes.length) { emptyState(body); return; }
  ws.growTheme = Math.min(ws.growTheme, ws.themes.themes.length - 1);
  const theme = ws.themes.themes[ws.growTheme];
  const proposals = ws.proposals(theme);
  const unitsById = new Map(ws.corpus.units.map((u) => [u.id, u]));
  const rejected = theme.rejected.size ? ` · you said no to ${theme.rejected.size}` : '';

  body.innerHTML = `<div class="themes picker">${themePicker(ws)}</div>
    <div class="grow">
      <div class="box">
        <h2><span class="swatch" style="background:var(${theme.colour})"></span>${esc(theme.name)}</h2>
        <div class="small">${theme.members.size} confirmed answers from ${peopleCount(theme, unitsById)} people${rejected}</div>
        <div class="list">${memberList(ws, theme)}</div>
      </div>
      <div class="box">
        <h2>More like these</h2>
        <p class="small">Answers close to the ones you confirmed. Nothing joins the theme until you say yes. Keys: <kbd>Y</kbd> yes, <kbd>N</kbd> no.</p>
        ${proposalList(ws, proposals)}
      </div>
    </div>`;

  for (const chip of $$('.picker .chip', body)) chip.onclick = () => { ws.growTheme = Number(chip.dataset.k); ws.render(); };
  for (const card of $$('.list .card', body)) card.onclick = () => ws.go(Number(card.dataset.i));
  for (const b of $$('[data-yes]', body)) b.onclick = () => ws.decide(theme, b.dataset.yes, true);
  for (const b of $$('[data-no]', body)) b.onclick = () => ws.decide(theme, b.dataset.no, false);

  document.onkeydown = (event) => {
    if (ws.tab !== 'grow' || event.target.closest('input, select, textarea')) return;
    const first = $('.proposal.first', body);
    if (!first) return;
    const key = event.key.toLowerCase();
    if (key === 'y') ws.decide(theme, first.dataset.id, true);
    if (key === 'n') ws.decide(theme, first.dataset.id, false);
  };
}
