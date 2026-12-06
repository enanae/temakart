// Epic C1: the concordance (keyword in context, KWIC). Keys: J and K move
// through the lines, Enter opens the full answer, Esc goes back.
//
// Design round 2 (6 December 2026, 19-user walk, option B): where a word
// list leaves room for it (the Words steps and Keywords), the concordance
// is a pane in the page beside the list, so the list stays in view and the
// next word is one press away. Elsewhere (a selected word in an answer, the
// wide table of counts per group, phones and tablets held upright) it is a
// panel over the right of the content, a bottom sheet on a phone, so the
// answer being read does not move. Both say how many uses are the word as
// written, the number in the word list, and how many are longer words.
import { $, $$, esc } from './dom.js';
import { mayIdentify } from './shownText.js';
import { keywordInContext, sortLines, splitUses, writtenOnly, ORDERS } from '../core/concordance.js';
import { mainOf, MAIN } from '../core/report.js';
import { quoteOfLine, wordKey } from '../core/studiedWords.js';
import { plural } from './plural.js';

const SHOWN = 200;
const SORT_NAMES = { [ORDERS.BEFORE]: 'Words before', [ORDERS.AFTER]: 'Words after' };

let overlay = null; // the panel over the content
let current = null; // { ws, root, pinned, st, returnTo }: the concordance on screen
const paneStates = new Map(); // pane key -> its state, kept across renders
let pane = null; // { ws, host, key }: the pane mounted in the page, if any

const freshState = (word = '', quoting = true) => ({ word: word.trim(), order: ORDERS.FILE, shown: SHOWN, kept: new Set(), only: false, quoting });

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
    ? `<p class="small kwicStudy"><b>A search term in the report.</b> <button class="btn small back" id="kwicUnstudy" data-focus="kwicUnstudy">Remove from search terms</button></p>`
    : `<p class="kwicStudy"><button class="btn small make" id="kwicStudy" data-focus="kwicStudy">Add to search terms</button></p>`;
}

function sortHeader(st, order) {
  const on = st.order === order;
  return `<th scope="col" aria-sort="${on ? 'ascending' : 'none'}"><button class="sortBy" data-order="${order}" data-focus="kwic-sort-${order}">${SORT_NAMES[order]}${on ? ' ↑' : ''}</button></th>`;
}

// Round 2: the first number is the one in the word list.
function countHtml(st, split) {
  const { word } = st;
  const written = `<b>${plural(split.written.uses, 'use')} of “${esc(word)}” as written in all answers, in ${plural(split.written.students, 'student')}.</b>`;
  if (!split.longerUses) return `<p class="kwicCount" role="status">${written}</p>`;
  const forms = split.longer.slice(0, 4).map((f) => `${esc(f.form)} ${f.uses}`).join(', ') + (split.longer.length > 4 ? ', …' : '');
  const toggle = st.only
    ? '<button class="btn small back" id="kwicOnly" data-focus="kwicOnly" aria-pressed="true">Include words that start with it</button>'
    : '<button class="btn small back" id="kwicOnly" data-focus="kwicOnly" aria-pressed="false">Exact word only</button>';
  return `<p class="kwicCount" role="status">${written} ${st.only ? 'Hidden' : 'Shown too'}: ${plural(split.longerUses, 'use')} in longer words (${forms}). ${toggle}</p>`;
}

function resultsHtml(ws, st, found) {
  if (!found.uses) return `<p class="small" role="status">No uses of “${esc(st.word)}”. Words hidden by de-identification are never found.</p>`;
  const shownFound = st.only ? writtenOnly(found, st.word, ws.project.formsOf(st.word)) : found;
  const lines = sortLines(shownFound.lines, st.order).slice(0, st.shown);
  const quoting = forReport(ws) && st.quoting;
  const quoteCell = (l) => {
    if (!quoting) return '';
    const kept = st.kept.has(lineKey(l));
    return `<td class="kwicAct"><button class="btn small make" data-line="${esc(lineKey(l))}" data-focus="line-${esc(lineKey(l))}"${kept ? ' disabled' : ''}>${kept ? 'Kept as a quote' : 'Use as quote'}</button></td>`;
  };
  const rows = lines.map((l) => `<tr tabindex="0" data-id="${esc(l.id)}" data-focus="kwic-${esc(l.id)}-${l.at}"><td class="before">${esc(l.before)}</td><td class="word">${esc(l.match)}</td><td class="after">${esc(l.after)}</td>${quoteCell(l)}</tr>`).join('');
  const left = shownFound.uses - lines.length;
  const more = left > 0 ? `<button class="btn small show" id="kwicMore" data-focus="kwicMore">Show ${Math.min(SHOWN, left)} more of ${left}</button>` : '';
  return `${countHtml(st, splitUses(found, st.word, ws.project.formsOf(st.word)))}
    <table class="kwic"><caption class="srOnly">Concordance of ${esc(st.word)}: each use with the words before and after</caption>
      <thead><tr>${sortHeader(st, ORDERS.BEFORE)}<th scope="col">Word</th>${sortHeader(st, ORDERS.AFTER)}${quoting ? '<th scope="col"><span class="srOnly">For the report</span></th>' : ''}</tr></thead>
      <tbody>${rows}</tbody></table>${more}
    <p class="small">Sorted ${st.order === ORDERS.FILE ? 'in file order' : `by the ${st.order === ORDERS.BEFORE ? 'word just before' : 'word just after'}`}. ${st.order === ORDERS.FILE ? '' : '<button class="btn small back" id="kwicFileOrder" data-focus="kwicFileOrder">Back to file order</button>'}</p>`;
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

const NOTE = '<p class="small kwicNote"><b>What this shows and what it misses.</b> Every use of the word as written, and of longer words that start with it, in every answer, with the words around it. It misses the same idea in other words, and compounds where the word is not at the start, such as “fagtverr”. It needs no embedding model.</p>';
const KEYS = '<p class="small keyLine">Keys: <kbd>J</kbd> and <kbd>K</kbd> move through the lines, <kbd>Enter</kbd> opens the full answer, <kbd>Esc</kbd> goes back.</p>';

function html(ws, st, pinned, found) {
  const { word } = st;
  const forms = word ? ws.project.formsOf(word) : [];
  if (pinned && !word) {
    return `<h2 id="kwicTitle">Concordance</h2>
      <p class="kwicEmpty">Choose a word on the left to read every use of it here, with the words around it (keyword in context). <kbd>J</kbd> and <kbd>K</kbd> go down and up the list.</p>`;
  }
  const search = pinned ? '' : `<p class="small kwicLede" id="kwicLede">Every use of a word in the answers, with the words just before and after it (keyword in context).</p>
    <form class="kwicSearch" id="kwicSearchForm">
      <label class="small" for="kwicWord">Word</label>
      <input class="field" id="kwicWord" data-focus="kwicWord" value="${esc(word)}" autocomplete="off">
      <button class="btn small show" data-focus="kwicSearchYes">Show uses</button>
    </form>`;
  const top = `<div class="kwicTop"><h2 id="kwicTitle">Concordance${word ? `: “${esc(word)}”` : ''}</h2>${pinned ? '' : '<button class="btn small back" id="kwicClose" data-focus="kwicClose">Close <kbd>Esc</kbd></button>'}</div>`;
  if (!word) return `${top}${search}<p class="small">Type a word to see every use of it.</p>`;
  return `${top}${studyHtml(ws, word)}${search}${resultsHtml(ws, st, found)}${formsHtml(forms)}${NOTE}${KEYS}`;
}

// Draws the concordance on screen; focusKey: where focus goes after, or
// null to leave it where it is (a pane drawn by a render of the step).
function draw(focusKey = null) {
  const { ws, root, pinned, st } = current;
  const texts = shownTexts(ws);
  const found = st.word ? keywordInContext(texts, st.word, ws.project.formsOf(st.word)) : null;
  current.found = found;
  current.texts = texts;
  root.innerHTML = html(ws, st, pinned, found);
  wire();
  if (focusKey === null) return;
  const target = focusKey && root.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`);
  (target ?? $('#kwicWord', root) ?? root.querySelector('tbody tr') ?? $('#kwicTitle', root))?.focus();
}

function closeOverlay() {
  overlay.hidden = true;
  const back = current?.returnTo;
  current = null;
  (back?.isConnected ? back : document.querySelector('.quote'))?.focus({ preventScroll: true });
}

// The word in the list that opened the pane, to come back to on Esc.
const wordButton = (word) => document.querySelector(`.wordList [data-uses="${CSS.escape(word)}"]`);

function back() {
  if (!current.pinned) { closeOverlay(); return; }
  wordButton(current.st.word)?.focus();
}

function wire() {
  const { ws, root, st, pinned } = current;
  $('#kwicClose', root)?.addEventListener('click', closeOverlay);
  $('#kwicSearchForm', root)?.addEventListener('submit', (event) => {
    event.preventDefault();
    Object.assign(st, freshState($('#kwicWord', root).value, st.quoting), { kept: st.kept });
    draw(st.word ? null : 'kwicWord');
    if (st.word) root.querySelector('tbody tr')?.focus() ?? $('#kwicWord', root).focus();
  });
  $('#kwicFormForm', root)?.addEventListener('submit', (event) => {
    event.preventDefault();
    try { ws.project.addWordForm(st.word, $('#kwicForm', root).value, { named: !mayIdentify(ws, st.word) && !mayIdentify(ws, $('#kwicForm', root).value) }); } catch (error) {
      $('#kwicFormError', root).textContent = error.message;
      $('#kwicForm', root).focus();
      return;
    }
    ws.save?.();
    draw('kwicForm');
  });
  for (const button of $$('[data-remove-form]', root)) {
    button.onclick = () => { ws.project.removeWordForm(st.word, button.dataset.removeForm, { named: !mayIdentify(ws, st.word) && !mayIdentify(ws, button.dataset.removeForm) }); ws.save?.(); draw('kwicForm'); };
  }
  for (const button of $$('[data-order]', root)) button.onclick = () => { st.order = button.dataset.order; draw(button.dataset.focus); };
  $('#kwicFileOrder', root)?.addEventListener('click', () => { st.order = ORDERS.FILE; draw('kwic-sort-after'); });
  $('#kwicOnly', root)?.addEventListener('click', () => { st.only = !st.only; st.shown = SHOWN; draw('kwicOnly'); });
  $('#kwicMore', root)?.addEventListener('click', () => { st.shown += SHOWN; draw('kwicMore'); });
  for (const row of $$('tbody tr', root)) row.ondblclick = () => ws.openParagraph(row.dataset.id);
  const named = () => ({ named: !mayIdentify(ws, st.word) });
  // In a pane the step shows the studied words too, so the step redraws.
  const studied = (focus) => { ws.save?.(); if (pinned) { ws.focusNext(focus); ws.render(); } else draw(focus); };
  $('#kwicStudy', root)?.addEventListener('click', () => {
    ws.project.studyWord(st.word, named());
    ws.say?.(`“${st.word}” is a search term now. The report shows its counts per group, the codes of the answers that use it, and the lines you keep as quotes.`);
    studied('kwicUnstudy');
  });
  $('#kwicUnstudy', root)?.addEventListener('click', () => {
    ws.project.unstudyWord(st.word, named());
    studied('kwicStudy');
  });
  for (const button of $$('[data-line]', root)) button.onclick = () => keepLine(button.dataset.line);
}

// The sentence around the use becomes a quote, as Use as quote does in an
// answer; the why note can be written in the Report step.
function keepLine(key) {
  const { ws, found, texts, st } = current;
  const line = found.lines.find((l) => lineKey(l) === key);
  const place = quoteOfLine(ws.project.deid, ws.corpus.units, texts[line.i].text, line.id, line.at, line.end);
  const who = ws.quoteWho?.(place.answerId) ?? `answer ${place.answerId}`;
  ws.project.chooseQuote(place, { who, words: place.words });
  st.kept.add(key);
  ws.save?.();
  ws.say?.(`Kept as a quote for the report (${ws.project.quotes.size} so far).`);
  draw(`line-${key}`);
}

function onKey(event) {
  if (!current || event.currentTarget !== current.root) return;
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back(); return; }
  if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
  const rows = $$('tbody tr', current.root);
  const at = rows.indexOf(event.target.closest('tr'));
  const key = event.key.toLowerCase();
  if (key === 'j' || key === 'k') {
    rows[at < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, at + (key === 'j' ? 1 : -1)))]?.focus();
  } else if (event.key === 'Enter' && at >= 0 && !event.target.closest('button')) {
    current.ws.openParagraph(rows[at].dataset.id);
    rows[at].focus();
  } else {
    return;
  }
  event.preventDefault();
  event.stopPropagation(); // the step's own J and K stay with the step
}

export const paneShown = () => pane?.host.isConnected && pane.host.offsetParent !== null;

// Opens the concordance for a word ('' asks for one). In the pane where the
// page has one in view, else in the panel. returnTo: where focus goes back
// on Esc from the panel. intoLines: move focus to the first line (a word
// chosen by keys).
export function openUses(ws, word, returnTo = document.activeElement, { intoLines = false } = {}) {
  if (ws.project.useCorpusTool('concordance')) ws.save?.();
  if (paneShown() && pane.ws === ws) { choosePaneWord(word, { intoLines }); return; }
  if (!overlay) {
    overlay = document.createElement('aside');
    overlay.className = 'kwicPanel';
    overlay.id = 'kwicPanel';
    overlay.setAttribute('aria-labelledby', 'kwicTitle');
    overlay.addEventListener('keydown', onKey);
    document.body.append(overlay);
  }
  current = { ws, root: overlay, pinned: false, st: freshState(word), returnTo };
  overlay.hidden = false;
  draw(word ? 'kwicClose' : 'kwicWord');
  if (word && intoLines) overlay.querySelector('tbody tr')?.focus();
}

// The word chosen in a pane, to mark it in the list beside it.
export const paneWord = (key) => paneStates.get(key)?.word ?? '';

// Puts the concordance pane in host, beside a word list; key names the
// list (one chosen word for each), so the pane keeps its word, sort and
// kept quotes across renders of the step. quoting: lines can be kept as
// quotes here (summative content analysis keeps them in Words in context,
// not while choosing words in Word frequencies).
export function mountPane(ws, host, key, { quoting = true } = {}) {
  if (overlay && !overlay.hidden) overlay.hidden = true;
  if (!paneStates.has(key)) paneStates.set(key, freshState());
  paneStates.get(key).quoting = quoting;
  pane = { ws, host, key };
  host.classList.add('kwicPane');
  host.setAttribute('role', 'region');
  host.setAttribute('aria-labelledby', 'kwicTitle');
  host.addEventListener('keydown', onKey);
  current = { ws, root: host, pinned: true, st: paneStates.get(key), returnTo: null };
  draw(null);
}

function choosePaneWord(word, { intoLines }) {
  const st = paneStates.get(pane.key);
  const { kept, quoting } = st;
  Object.assign(st, freshState(word, quoting), { kept });
  current = { ws: pane.ws, root: pane.host, pinned: true, st, returnTo: null };
  draw(null);
  for (const button of $$('.wordList [data-uses]')) {
    const on = button.dataset.uses === st.word;
    button.classList.toggle('chosen', on);
    button.setAttribute('aria-pressed', String(on));
  }
  const split = current.found?.uses ? splitUses(current.found, st.word, pane.ws.project.formsOf(st.word)) : null;
  pane.ws.say?.(split
    ? `Concordance of “${st.word}”: ${plural(split.written.uses, 'use')} as written${split.longerUses ? `, ${split.longerUses} more in longer words` : ''}. Press Enter on the word to read the lines.`
    : `No uses of “${st.word}”.`);
  if (intoLines) (pane.host.querySelector('tbody tr') ?? $('#kwicTitle', pane.host))?.focus();
}
