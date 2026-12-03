// Read: one answer at a time, with its most similar answers from other
// people beside it, as a list and as a small map. Themes are tagged here.
import { $, $$, esc, toast } from './dom.js';
import { closenessLabel } from '../core/closeness.js';
import { drawLocalMap } from './localMap.js';

export function metaLine(corpus, unit) {
  const parts = [esc(unit.personId)];
  if (unit.question) parts.push(`Question ${esc(unit.question)}`);
  parts.push(...Object.values(unit.background).filter(Boolean).slice(0, 2).map(esc));
  return parts.join(' · ');
}

function highlightShared(text, words) {
  let html = esc(text);
  for (const word of words) {
    const pattern = new RegExp(`(^|[^\\p{L}])(${word})(?=[^\\p{L}]|$)`, 'giu');
    html = html.replace(pattern, '$1<span class="shared">$2</span>');
  }
  return html;
}

function neighbourCards(ws) {
  const { corpus } = ws;
  const list = ws.neighbours();
  if (!list.length) return '<p class="small">None of the closest answers are to other questions.</p>';
  return list.map(([j, similarity], k) => {
    const unit = corpus.unit(j);
    const shared = corpus.sharedWords.between(ws.current, j);
    const read = ws.isRead(j);
    return `<button class="card${read ? ' isRead' : ''}" data-i="${j}" data-k="${k}">
      <span class="num">${k + 1}</span>
      <span><span class="t">${highlightShared(unit.text, shared)}</span>
      <small>${closenessLabel(similarity)} · ${metaLine(corpus, unit)}${read ? ' · read' : ''}</small></span></button>`;
  }).join('');
}

function themeChips(ws) {
  const id = ws.idOf(ws.current);
  if (!ws.themes.themes.length) return '<span class="small">No themes yet. Name one below when you see something.</span>';
  return ws.themes.themes.map((theme, k) => {
    const on = theme.has(id);
    return `<button class="chip${on ? ' on' : ''}" data-k="${k}" aria-pressed="${on}" style="${on ? `background:var(${theme.colour});color:var(${theme.colour}-ink)` : ''}">${on ? '✓' : '+'} ${esc(theme.name)}</button>`;
  }).join('');
}

function wholeInterview(ws) {
  const { corpus } = ws;
  const unit = corpus.unit(ws.current);
  return corpus.personUnits(unit.personId).map((i) => {
    const u = corpus.unit(i);
    return `<p class="${i === ws.current ? 'here' : ''}"><b>${u.question ? `Question ${esc(u.question)}` : ''}</b>${esc(u.text)}</p>`;
  }).join('');
}

export function renderReadTab(body, ws) {
  const { corpus } = ws;
  const unit = corpus.unit(ws.current);
  const question = corpus.questionText(unit.question);
  body.innerHTML = `<div class="read">
    <div class="answer">
      <div class="meta" title="${esc(question)}">${metaLine(corpus, unit)}</div>
      ${question ? `<p class="question">${esc(question)}</p>` : ''}
      <p class="quote">${esc(unit.text)}</p>
      <button class="btn ghost small" id="interviewToggle" aria-expanded="false">Show the whole interview</button>
      <div class="interview" id="interview" hidden></div>
      <div>
        <div class="small label">Themes for this answer</div>
        <div class="themes" id="chips">${themeChips(ws)}</div>
      </div>
      <form class="newTheme" id="newTheme">
        <input class="field" id="themeName" placeholder="New theme, in your own words" aria-label="New theme name" autocomplete="off">
        <button class="btn theme" type="submit">Make theme</button>
      </form>
      <div class="nav">
        <button class="btn ghost" id="back" ${ws.history.length ? '' : 'disabled'}>← Back</button>
        <button class="btn" id="nextUnread">Next unread</button>
        <button class="btn ghost" id="nextSimilar">Next similar</button>
      </div>
    </div>
    <div class="side">
      <div class="sideHead">
        <h2>Most similar answers</h2>
        <label class="toggle"><input type="checkbox" id="otherQuestions" ${ws.settings.otherQuestionsOnly ? 'checked' : ''}> Only other questions</label>
      </div>
      <label class="toggle"><input type="checkbox" id="showSpace" ${ws.settings.showSpace ? 'checked' : ''}> Show closeness as space</label>
      <div class="localMap" id="localMap" ${ws.settings.showSpace ? '' : 'hidden'}></div>
      <div class="cards" id="cards">${neighbourCards(ws)}</div>
      <p class="why">In the picture, nearer the middle means more similar. Close means same topic, not same opinion. Underlined words are words both answers use. All similar answers come from other people.</p>
    </div>
  </div>`;

  wireReadTab(body, ws);
}

function wireReadTab(body, ws) {
  let hot = -1;
  const map = $('#localMap', body);
  const markCards = () => $$('.card', body).forEach((c) => c.classList.toggle('hot', Number(c.dataset.k) === hot));
  const setHot = (k) => {
    if (k === hot) return;
    hot = k;
    markCards();
    redraw();
  };
  const redraw = () => { if (!map.hidden) drawLocalMap(map, ws, { hot, onPick: (i) => ws.go(i), onHover: setHot }); };

  for (const card of $$('.card', body)) {
    card.onclick = () => ws.go(Number(card.dataset.i));
    card.onmouseenter = () => setHot(Number(card.dataset.k));
    card.onmouseleave = () => setHot(-1);
  }
  for (const chip of $$('.chip', body)) chip.onclick = () => ws.toggleTheme(ws.themes.themes[Number(chip.dataset.k)]);

  $('#interviewToggle', body).onclick = (event) => {
    const box = $('#interview', body);
    box.hidden = !box.hidden;
    if (!box.hidden) box.innerHTML = wholeInterview(ws);
    event.currentTarget.textContent = box.hidden ? 'Show the whole interview' : 'Hide the whole interview';
    event.currentTarget.setAttribute('aria-expanded', String(!box.hidden));
  };
  $('#newTheme', body).onsubmit = (event) => {
    event.preventDefault();
    const name = $('#themeName', body).value.trim();
    if (!name) { $('#themeName', body).focus(); return; }
    ws.createTheme(name);
    toast(`“${name}” made, with this answer in it.`);
  };
  $('#back', body).onclick = () => ws.back();
  $('#nextUnread', body).onclick = () => ws.nextUnread();
  $('#nextSimilar', body).onclick = () => ws.nextSimilar();
  $('#otherQuestions', body).onchange = (e) => ws.setting('otherQuestionsOnly', e.target.checked);
  $('#showSpace', body).onchange = (e) => ws.setting('showSpace', e.target.checked);

  if (ws.resizeObserver) ws.resizeObserver.disconnect();
  ws.resizeObserver = new ResizeObserver(redraw);
  ws.resizeObserver.observe(map);
}
