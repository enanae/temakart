// Epic C1: the concordance (keyword in context, KWIC), a panel over the right of
// the content, so the answer being read does not move (a bottom sheet on a
// phone). Keys: J and K move through the lines, Enter opens the full
// answer, Esc closes and focus goes back to the answer.
import { $, $$, esc } from './dom.js';
import { mayIdentify } from './shownText.js';
import { keywordInContext, sortLines, ORDERS } from '../core/concordance.js';
import { mainOf, MAIN } from '../core/report.js';
import { quoteOfLine, wordKey } from '../core/studiedWords.js';

const SHOWN = 200;
const SORT_NAMES = { [ORDERS.BEFORE]: 'Words before', [ORDERS.AFTER]: 'Words after' };

let panel = null;
let state = null; // { ws, word, order, shown, returnTo }

// The paragraphs as they show in the project, placeholders and all.
function shownTexts(ws) {
  const { deid } = ws.project;
  return ws.corpus.units.map((u) => ({ text: deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id }));
}

// Epic D0: in summative content analysis the concordance is where words
// are chosen for the report and lines become quotes (19-user walk,
// 5 December 2026). Other methods quote by selecting words in an answer.
const forReport = (ws) => mainOf(ws.project) === MAIN.WORDS;
const lineKey = (l) => `${l.id}:${l.at}`;

function studyHtml(ws, word) {
  if (!word || !forReport(ws)) return '';
  return ws.project.studiedWords.includes(wordKey(word))
    ? `<p class="small kwicStudy"><b>Studied in the report.</b> <button class="btn small back" id="kwicUnstudy" data-focus="kwicUnstudy">Stop studying it</button></p>`
    : `<p class="kwicStudy"><button class="btn small make" id="kwicStudy" data-focus="kwicStudy">Study this word in the report</button></p>`;
}

function sortHeader(order) {
  const on = state.order === order;
  return `<th scope="col" aria-sort="${on ? 'ascending' : 'none'}"><button class="sortBy" data-order="${order}" data-focus="kwic-sort-${order}">${SORT_NAMES[order]}${on ? ' ↑' : ''}</button></th>`;
}

function resultsHtml(found) {
  if (!state.word) return '<p class="small">Type a word to see every use of it.</p>';
  if (!found.uses) return `<p class="small" role="status">No uses of “${esc(state.word)}”. Words hidden by de-identification are never found.</p>`;
  const lines = sortLines(found.lines, state.order).slice(0, state.shown);
  const quoting = forReport(state.ws);
  const quoteCell = (l) => {
    if (!quoting) return '';
    const kept = state.kept.has(lineKey(l));
    return `<td class="kwicAct"><button class="btn small make" data-line="${esc(lineKey(l))}" data-focus="line-${esc(lineKey(l))}"${kept ? ' disabled' : ''}>${kept ? 'Kept as a quote' : 'Use as quote'}</button></td>`;
  };
  const rows = lines.map((l) => `<tr tabindex="0" data-id="${esc(l.id)}" data-focus="kwic-${esc(l.id)}-${l.before.length}"><td class="before">${esc(l.before)}</td><td class="word">${esc(l.match)}</td><td class="after">${esc(l.after)}</td>${quoteCell(l)}</tr>`).join('');
  const more = found.uses > lines.length ? `<button class="btn small show" id="kwicMore" data-focus="kwicMore">Show ${Math.min(SHOWN, found.uses - lines.length)} more of ${found.uses - lines.length}</button>` : '';
  return `<p class="kwicCount" role="status"><b>${found.uses} ${found.uses === 1 ? 'use' : 'uses'} in ${found.students} ${found.students === 1 ? 'student' : 'students'}</b></p>
    <table class="kwic"><caption class="srOnly">Concordance of ${esc(state.word)}: each use with the words before and after</caption>
      <thead><tr>${sortHeader(ORDERS.BEFORE)}<th scope="col">Word</th>${sortHeader(ORDERS.AFTER)}${quoting ? '<th scope="col"><span class="srOnly">For the report</span></th>' : ''}</tr></thead>
      <tbody>${rows}</tbody></table>${more}
    <p class="small">Sorted ${state.order === ORDERS.FILE ? 'in file order' : `by the ${state.order === ORDERS.BEFORE ? 'word just before' : 'word just after'}`}. ${state.order === ORDERS.FILE ? '' : '<button class="btn small back" id="kwicFileOrder" data-focus="kwicFileOrder">Back to file order</button>'}</p>`;
}

function formsHtml(forms) {
  const list = forms.map((f) => `<li>${esc(f)} <button class="btn small back" data-remove-form="${esc(f)}" data-focus="form-${esc(f)}" aria-label="Take ${esc(f)} out of the search">Take out</button></li>`).join('');
  return `<form class="kwicForms" id="kwicFormForm">
      <label class="small" for="kwicForm">Add a form of your own, such as nynorsk “tverrfagleg”</label>
      <input class="field" id="kwicForm" data-focus="kwicForm" autocomplete="off">
      <button class="btn small make" data-focus="kwicFormYes">Add form</button>
      <span class="small" role="alert" id="kwicFormError"></span>
    </form>${forms.length ? `<ul class="kwicFormList" aria-label="Forms in the search">${list}</ul>` : ''}`;
}

function draw(focusKey = null) {
  const { ws, word } = state;
  const forms = word ? ws.project.formsOf(word) : [];
  const texts = shownTexts(ws);
  const found = word ? keywordInContext(texts, word, forms) : null;
  state.found = found;
  state.texts = texts;
  panel.innerHTML = `<div class="kwicTop"><h2 id="kwicTitle">Concordance${word ? `: “${esc(word)}”` : ''}</h2>
      <button class="btn small back" id="kwicClose" data-focus="kwicClose">Close <kbd>Esc</kbd></button></div>
    ${studyHtml(ws, word)}
    <p class="small kwicLede" id="kwicLede">Every use of a word in the answers, with the words just before and after it (keyword in context).</p>
    <form class="kwicSearch" id="kwicSearchForm">
      <label class="small" for="kwicWord">Word</label>
      <input class="field" id="kwicWord" data-focus="kwicWord" value="${esc(word)}" autocomplete="off">
      <button class="btn small show" data-focus="kwicSearchYes">Show uses</button>
    </form>
    ${word ? `<p class="small">Longer words that start with “${esc(word)}” count too.</p>${formsHtml(forms)}` : ''}
    ${resultsHtml(found)}
    <p class="small kwicNote"><b>What this shows and what it misses.</b> Every use of the word as written, in every answer, with the words around it. It misses the same idea in other words, and compounds where the word is not at the start, such as “fagtverr”. It needs no embedding model.</p>
    <p class="small keyLine">Keys: <kbd>J</kbd> and <kbd>K</kbd> move through the lines, <kbd>Enter</kbd> opens the full answer.</p>`;
  wire();
  const target = focusKey && panel.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`);
  (target ?? $('#kwicWord', panel)).focus();
}

function close() {
  panel.hidden = true;
  const back = state?.returnTo;
  state = null;
  (back?.isConnected ? back : document.querySelector('.quote'))?.focus({ preventScroll: true });
}

function wire() {
  const { ws } = state;
  $('#kwicClose', panel).onclick = close;
  $('#kwicSearchForm', panel).onsubmit = (event) => {
    event.preventDefault();
    state.word = $('#kwicWord', panel).value.trim();
    state.shown = SHOWN;
    draw(state.word ? null : 'kwicWord');
  };
  const formForm = $('#kwicFormForm', panel);
  if (formForm) {
    formForm.onsubmit = (event) => {
      event.preventDefault();
      try { ws.project.addWordForm(state.word, $('#kwicForm', panel).value, { named: !mayIdentify(ws, state.word) && !mayIdentify(ws, $('#kwicForm', panel).value) }); } catch (error) {
        $('#kwicFormError', panel).textContent = error.message;
        $('#kwicForm', panel).focus();
        return;
      }
      ws.save?.();
      draw('kwicForm');
    };
  }
  for (const button of $$('[data-remove-form]', panel)) {
    button.onclick = () => { ws.project.removeWordForm(state.word, button.dataset.removeForm, { named: !mayIdentify(ws, state.word) && !mayIdentify(ws, button.dataset.removeForm) }); ws.save?.(); draw('kwicForm'); };
  }
  for (const button of $$('[data-order]', panel)) button.onclick = () => { state.order = button.dataset.order; draw(button.dataset.focus); };
  $('#kwicFileOrder', panel)?.addEventListener('click', () => { state.order = ORDERS.FILE; draw('kwicWord'); });
  $('#kwicMore', panel)?.addEventListener('click', () => { state.shown += SHOWN; draw('kwicMore'); });
  for (const row of $$('tbody tr', panel)) row.ondblclick = () => ws.openParagraph(row.dataset.id);
  const named = () => ({ named: !mayIdentify(ws, state.word) });
  $('#kwicStudy', panel)?.addEventListener('click', () => {
    ws.project.studyWord(state.word, named());
    ws.save?.();
    ws.say?.(`“${state.word}” is studied in the report: its counts per group, the codes of the answers that use it, and the lines you keep as quotes.`);
    draw('kwicUnstudy');
  });
  $('#kwicUnstudy', panel)?.addEventListener('click', () => {
    ws.project.unstudyWord(state.word, named());
    ws.save?.();
    draw('kwicStudy');
  });
  for (const button of $$('[data-line]', panel)) button.onclick = () => keepLine(button.dataset.line);
}

// The sentence around the use becomes a quote, as Use as quote does in an
// answer; the why note can be written in the Report step.
function keepLine(key) {
  const { ws, found, texts } = state;
  const line = found.lines.find((l) => lineKey(l) === key);
  const place = quoteOfLine(ws.project.deid, ws.corpus.units, texts[line.i].text, line.id, line.at, line.end);
  const who = ws.quoteWho?.(place.answerId) ?? `answer ${place.answerId}`;
  ws.project.chooseQuote(place, { who, words: place.words });
  state.kept.add(key);
  ws.save?.();
  ws.say?.(`Kept as a quote for the report (${ws.project.quotes.size} so far).`);
  draw(`line-${key}`);
}

function onKey(event) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); return; }
  if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
  const rows = $$('tbody tr', panel);
  const at = rows.indexOf(event.target.closest('tr'));
  const key = event.key.toLowerCase();
  if (key === 'j' || key === 'k') {
    rows[at < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, at + (key === 'j' ? 1 : -1)))]?.focus();
  } else if (event.key === 'Enter' && at >= 0 && !event.target.closest('button')) {
    state.ws.openParagraph(rows[at].dataset.id);
    rows[at].focus();
  } else {
    return;
  }
  event.preventDefault();
  event.stopPropagation(); // the step's own J and K stay with the step
}

// Opens the panel for a word ('' asks for one). returnTo: where focus
// goes back on Esc.
export function openUses(ws, word, returnTo = document.activeElement) {
  if (ws.project.useCorpusTool('concordance')) ws.save?.();
  if (!panel) {
    panel = document.createElement('aside');
    panel.className = 'kwicPanel';
    panel.id = 'kwicPanel';
    panel.setAttribute('aria-labelledby', 'kwicTitle');
    panel.setAttribute('aria-describedby', 'kwicLede');
    panel.addEventListener('keydown', onKey);
    document.body.append(panel);
  }
  state = { ws, word: word.trim(), order: ORDERS.FILE, shown: SHOWN, returnTo, kept: new Set() };
  panel.hidden = false;
  draw(word ? 'kwicClose' : 'kwicWord');
}
