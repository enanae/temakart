// Read: one answer at a time, with its most similar answers from other
// people beside it, as a list and as a small map. Themes are tagged here.
// The move buttons sit above the answer, so they stay in place whatever the
// answer's length; on a phone they sit in a bar at the bottom instead.
import { $, $$, esc } from './dom.js';
import { closenessLabel, VERY_SIMILAR, SIMILAR } from '../core/closeness.js';
import { drawLocalMap } from './localMap.js';
import { themeStyle } from './themeLook.js';
import { plural } from './plural.js';
import { shownHtml } from './shownText.js';
import { mapOn, wireViewSwitch, renderReadingMap } from '../map/readingMap.js';
import { paragraphSource } from '../map/mapSources.js';
import { codingWords } from '../core/methods.js';
import { surpriseHtml, wireSurprise } from './surprise.js';

// The same keys in every step: J moves on, K goes back, S opens the next
// similar answer and D the most different one (round 4, snag R10).
const KEYS = { j: 'nextUnread', k: 'back', s: 'nextSimilar' };

// The line under an answer: who, which question, and the background
// columns the person chose to show.
// Codes made while coding first stay visible after a switch to "While I
// read". They are changed in the code-first view, so here they are text.
function codesLine(ws, unit) {
  const codes = ws.project?.codes.codesOf(unit.answerId) ?? [];
  if (!codes.length || ws.codesHere) return '';
  return `<p class="small codesHere"><b>Your codes for this answer:</b> ${codes.map(esc).join(', ')}</p>`;
}

export function metaLine(ws, unit) {
  const parts = [esc(ws.personName?.(unit.personId) ?? unit.personId)];
  if (unit.question) parts.push(esc(ws.corpus.questionName(unit.question)));
  parts.push(...ws.shown.map((column) => unit.background[column]).filter(Boolean).map(esc));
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
    return `<button class="card${read ? ' isRead' : ''}" data-i="${j}" data-k="${k}" data-focus="quote">
      <span class="num">${k + 1}</span>
      <span><span class="t">${shownHtml(ws.project, unit, (text) => highlightShared(text, shared))}</span>
      <small>${closenessLabel(similarity)} · ${metaLine(ws, unit)}${read ? ' · read' : ''}</small></span></button>`;
  }).join('');
}

function themeChips(ws) {
  const id = ws.idOf(ws.current);
  if (!ws.themes.themes.length) return '<span class="small">No themes yet. Name one below when you see something.</span>';
  return ws.themes.themes.map((theme, k) => {
    const on = theme.has(id);
    return `<button class="chip${on ? ' on' : ''}" data-k="${k}" data-focus="chip-${k}" aria-pressed="${on}" style="${on ? themeStyle(theme) : ''}">${on ? '✓' : '+'} ${esc(theme.name)}</button>`;
  }).join('');
}

function themeForm(ws) {
  return `<div>
        <div class="small label">Themes for this answer</div>
        <div class="themes" id="chips">${themeChips(ws)}</div>
      </div>
      <form class="newTheme" id="newTheme">
        <input class="field" id="themeName" data-focus="themeName" placeholder="New theme, in your own words" aria-label="New theme name" aria-describedby="themeError" autocomplete="off">
        <button class="btn make" type="submit" data-focus="themeName">Make theme</button>
        <p class="formError" id="themeError" role="alert"></p>
      </form>`;
}

// Round 4, R3: in a project with a method, the answers are coded, so this
// step adds codes to the whole answer the paragraph comes from, the same
// codes as in the coding step. Themes stay for projects from before methods.
function codeForm(ws, unit) {
  const codes = ws.project.codes.codesOf(unit.answerId);
  const names = ws.project.codeNames();
  const chips = codes.length
    ? codes.map((code) => `<button class="chip on" data-uncode="${esc(code)}" data-focus="code-${esc(code)}" aria-label="Remove the code ${esc(code)} from this answer">✓ ${esc(code)}</button>`).join('')
    : '<span class="small">No codes yet. A code goes on the whole answer, as in the coding step.</span>';
  return `<div>
        <div class="small label">Codes for this answer</div>
        <div class="themes" id="chips">${chips}</div>
      </div>
      <form class="newTheme" id="newCodeHere">
        <input class="field" id="codeHere" data-focus="codeHere" list="codeHereList" placeholder="${esc(codingWords(ws.project.method).field)}" aria-label="New code" aria-describedby="codeHereError" autocomplete="off">
        <datalist id="codeHereList">${names.map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
        <button class="btn make" type="submit" data-focus="codeHere">Add code</button>
        <p class="formError" id="codeHereError" role="alert"></p>
      </form>`;
}

function wireCodeForm(body, ws) {
  const form = $('#newCodeHere', body);
  if (!form) return;
  const field = $('#codeHere', body);
  form.onsubmit = (event) => {
    event.preventDefault();
    try {
      const code = ws.addCode(field.value);
      $('#announce').textContent = `Code “${code}” added to this answer.`;
    } catch (error) {
      $('#codeHereError', body).textContent = error.message;
      field.focus();
    }
  };
  field.oninput = () => { $('#codeHereError', body).textContent = ''; };
  field.onkeydown = (event) => {
    if (event.key !== 'Escape') return;
    field.value = '';
    $('.quote', body).focus({ preventScroll: true }); // back to the answer, where the move keys work
  };
  for (const chip of $$('[data-uncode]', body)) chip.onclick = () => ws.removeCode(chip.dataset.uncode);
}

function wholeInterview(ws) {
  const { corpus } = ws;
  const unit = corpus.unit(ws.current);
  return corpus.personUnits(unit.personId).map((i) => {
    const u = corpus.unit(i);
    return `<p class="${i === ws.current ? 'here' : ''}"><b>${esc(corpus.questionName(u.question))}</b>${shownHtml(ws.project, u)}</p>`;
  }).join('');
}

// For a methods section: which model, and where each closeness label starts.
const HOW_CLOSE = 'The embedding model paraphrase-multilingual-MiniLM-L12-v2 runs on this computer and turns each paragraph into 384 numbers. '
  + 'Closeness is the cosine similarity between two paragraphs’ numbers, from 0 (unrelated) to 1 (same meaning). '
  + `Very similar means ${VERY_SIMILAR.toFixed(2)} or more, Similar ${SIMILAR.toFixed(2)} to ${VERY_SIMILAR.toFixed(2)}, and Loosely similar below ${SIMILAR.toFixed(2)}. `
  + 'For each paragraph, the five closest paragraphs from other people are shown.';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;

// The side panel's place for similar answers while the model still works.
function waitingSide(ws) {
  return `<div class="side" id="side">
      <div class="sideHead"><h2>Most similar answers</h2></div>
      <div class="meaningWait">${ws.meaningStatus.slot()}</div>
    </div>`;
}

function similarSide(ws) {
  return `<div class="side" id="side">
      <div class="sideHead">
        <h2>Most similar answers</h2>
        <label class="toggle"><input type="checkbox" id="otherQuestions" data-focus="otherQuestions" ${ws.settings.otherQuestionsOnly ? 'checked' : ''}> Only other questions</label>
      </div>
      <label class="toggle"><input type="checkbox" id="showSpace" data-focus="showSpace" ${ws.settings.showSpace ? 'checked' : ''}> Show closeness as space</label>
      <div class="localMap" id="localMap" ${ws.settings.showSpace ? '' : 'hidden'}></div>
      <p class="why">${ws.settings.showSpace ? 'In the picture, nearer the middle means more similar. ' : ''}Close means same topic, not same opinion. Underlined words are words both answers use. All similar answers come from other people.</p>
      <div class="howClose">
        <button class="btn small show" id="howCloseToggle" data-focus="howClose" aria-expanded="${ws.settings.howCloseness}">${ws.settings.howCloseness ? 'Hide how closeness is measured' : 'How is closeness measured?'}</button>
        <p class="small" ${ws.settings.howCloseness ? '' : 'hidden'}>${HOW_CLOSE}</p>
      </div>
      <div class="cards" id="cards">${neighbourCards(ws)}</div>
    </div>`;
}

export function renderReadTab(body, ws) {
  const withMap = mapOn(ws);
  if (withMap && ws.mapView) { renderReadingMap(body, ws, paragraphSource(ws, metaLine)); return; }
  const { corpus } = ws;
  const ready = corpus.hasMeaning;
  const unit = corpus.unit(ws.current);
  const question = corpus.questionText(unit.question);
  const similarCount = ws.neighbours().length;
  body.innerHTML = `<div class="read">
    <div class="answer">
      <div class="nav moveBar">
        <button class="btn back" id="back" data-focus="back" aria-keyshortcuts="K" ${ws.history.length ? '' : 'disabled'}><span aria-hidden="true">←</span> Back ${key('K')}</button>
        <button class="btn go" id="nextUnread" data-focus="nextUnread" aria-keyshortcuts="J">Next unread ${key('J')}</button>
        <button class="btn go" id="nextSimilar" data-focus="nextSimilar" aria-keyshortcuts="S" ${ready ? '' : 'disabled'}>Next similar ${key('S')}</button>
      </div>
      <div class="meta" title="${esc(question)}">${metaLine(ws, unit)}</div>
      ${question ? `<p class="question">${esc(question)}</p>` : ''}
      <p class="quote" tabindex="-1" data-focus="quote">${shownHtml(ws.project, unit)}</p>
      ${codesLine(ws, unit)}
      ${surpriseHtml(ws.project, unit.answerId)}
      <div class="answerTools">
        <button class="btn small show" id="interviewToggle" data-focus="interview" aria-expanded="false">Show the whole interview</button>
        <button class="btn small go toSimilar" id="toSimilar">${ready ? plural(similarCount, 'similar answer') : 'Similar answers'} <span aria-hidden="true">↓</span></button>
      </div>
      <div class="interview" id="interview" hidden></div>
      ${ws.codesHere ? codeForm(ws, unit) : themeForm(ws)}
    </div>
    ${ready ? similarSide(ws) : waitingSide(ws)}
  </div>`;

  wireReadTab(body, ws);
  if (withMap) wireViewSwitch(ws);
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
  $('#toSimilar', body).onclick = () => $('#side', body).scrollIntoView({ block: 'start', behavior: 'smooth' });
  wireCodeForm(body, ws);
  wireSurprise(body, ws, () => {
    const unit = ws.corpus.unit(ws.current);
    return { answerId: unit.answerId, label: ws.personName?.(unit.personId) ?? unit.personId };
  });
  if ($('#newTheme', body)) $('#newTheme', body).onsubmit = (event) => {
    event.preventDefault();
    const field = $('#themeName', body);
    try {
      // Focus leaves the field for the new theme's tag, so the move keys work
      // again instead of typing into the field.
      ws.focusNext(`chip-${ws.themes.themes.length}`);
      const theme = ws.createTheme(field.value);
      $('#announce').textContent = `“${theme.name}” made, with this answer in it.`;
    } catch (error) {
      ws.takeFocusRequest();
      $('#themeError', body).textContent = error.message;
      field.focus();
    }
  };
  if ($('#themeName', body)) $('#themeName', body).oninput = () => { $('#themeError', body).textContent = ''; };
  if ($('#themeName', body)) $('#themeName', body).onkeydown = (event) => {
    if (event.key !== 'Escape') return;
    event.currentTarget.value = '';
    $('#themeError', body).textContent = '';
    $('.quote', body).focus({ preventScroll: true }); // back to the answer, where the move keys work
  };
  $('#back', body).onclick = () => ws.back();
  $('#nextUnread', body).onclick = () => ws.nextUnread();
  $('#nextSimilar', body).onclick = () => ws.nextSimilar();
  if (ws.corpus.hasMeaning) wireSimilarSide(body, ws);

  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const action = KEYS[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    $(`#${action}`, body).focus({ preventScroll: true });
    ws[action]();
  };

  if (ws.resizeObserver) ws.resizeObserver.disconnect();
  if (!map) return;
  ws.resizeObserver = new ResizeObserver(redraw);
  ws.resizeObserver.observe(map);
}

function wireSimilarSide(body, ws) {
  $('#otherQuestions', body).onchange = (e) => ws.setting('otherQuestionsOnly', e.target.checked);
  $('#showSpace', body).onchange = (e) => ws.setting('showSpace', e.target.checked);
  $('#howCloseToggle', body).onclick = () => ws.setting('howCloseness', !ws.settings.howCloseness);
}
