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
// written and how many are its other forms (design round 63), each form a
// button that counts it on its own.
import { QUOTE_REMINDER } from '../core/deidentify.js';
import { pressedWithModifier } from './keys.js';
import { $, $$, esc } from './dom.js';
import { keepTyped, restoreTyped } from './typedFields.js';
import { markedTextHtml } from './shownText.js';
import { attachCodeSuggest } from './codeSuggest.js';
import { mayIdentify } from './shownText.js';
import { keywordInContext, sortLines, splitUses, writtenOnly, ORDERS } from '../core/concordance.js';
import { mainOf, MAIN } from '../core/report.js';
import { quoteOfLine, wordKey } from '../core/studiedWords.js';
import { termHtml, checkHtml, addableHtml, wireTerm, reopenCodedUses } from './termPanel.js';
import { plural } from './plural.js';
import { collocations, MIN_PAIR, SPAN } from '../core/collocations.js';
import { stopWordsOf } from '../core/wordCounts.js';
import { wordHeadOf } from './lexicon.js';

const SHOWN = 50; // design round 24: lines to read through, 50 at a time
const SORT_NAMES = { [ORDERS.BEFORE]: 'Words before', [ORDERS.AFTER]: 'Words after' };

let overlay = null; // the panel over the content
let current = null; // { ws, root, pinned, st, returnTo }: the concordance on screen
const paneStates = new Map(); // pane key -> its state, kept across renders
let pane = null; // { ws, host, key }: the pane mounted in the page, if any

const freshState = (word = '', quoting = true, coding = false) => ({ word: word.trim(), order: ORDERS.FILE, shown: SHOWN, kept: new Set(), only: false, quoting, coding, picked: new Set(), checking: false });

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

const isTerm = (ws, word) => Boolean(word) && forReport(ws) && ws.project.studiedWords.includes(wordKey(word));

// Design round 61: a search term shows its name and words above its lines.
function studyHtml(ws, word, found, texts) {
  if (!word || !forReport(ws)) return '';
  return isTerm(ws, word)
    ? termHtml(ws, word, found, texts)
    : `<p class="kwicStudy"><button class="btn small make" id="kwicStudy" data-focus="kwicStudy">Add to search terms</button></p>`;
}

function sortHeader(st, order) {
  const on = st.order === order;
  return `<th scope="col" aria-sort="${on ? 'ascending' : 'none'}"><button class="sortBy" data-order="${order}" data-focus="kwic-sort-${order}">${SORT_NAMES[order]}${on ? ' ↑' : ''}</button></th>`;
}

// Round 2, round 63: the uses as written, and the other forms counted with
// them; each form can be counted on its own again (counting rules).
function countHtml(st, split, term = false) {
  const { word } = st;
  const written = `<b>“${esc(word)}” found ${plural(split.written.uses, 'time')} as written in all answers, in ${plural(split.written.students, 'student')}.</b>`;
  if (!split.otherUses) return `<p class="kwicCount" role="status">${written}</p>`;
  const forms = split.others.slice(0, 6).map((f) => `<button class="formApart" data-apart="${esc(f.form)}" data-focus="apart-${esc(f.form)}" aria-label="Count “${esc(f.form)}” on its own">${esc(f.form)} ${f.uses}</button>`).join(' ') + (split.others.length > 6 ? ' …' : '');
  const toggle = st.only
    ? '<button class="btn small back" id="kwicOnly" data-focus="kwicOnly" aria-pressed="true">Show the other forms</button>'
    : '<button class="btn small back" id="kwicOnly" data-focus="kwicOnly" aria-pressed="false">Show as written only</button>';
  return `<div class="kwicCount" role="status"><p>${written} ${st.only ? 'Hidden' : 'Shown too'}: other forms of the word found ${plural(split.otherUses, 'time')}. ${toggle}</p>${term ? '' : `<p class="small kwicForms">${forms} <span class="small">Press a form to count it on its own.</span></p>`}</div>`;
}

// Design round 6 (S1): in the Code the uses step of summative content
// analysis each line can get a code. A use is coded as the sentence it
// stands in, a coded segment of its answer. Tick lines (X), then type
// the code (C); a line's codes show at its end.
function placeOfLine(ws, line) {
  const { texts } = current;
  return quoteOfLine(ws.project.deid, ws.corpus.units, texts[line.i].text, line.id, line.at, line.end);
}

function codesOfLine(ws, line) {
  const place = placeOfLine(ws, line);
  return ws.project.codes.segmentsOf(place.answerId).filter((s) => s.from === place.from && s.to === place.to).flatMap((s) => s.codes);
}

function codingFormHtml(ws, st) {
  const n = st.picked.size;
  return `<form class="useCoding" id="useCodeForm">
      <label class="small" for="useCode">${n ? `Code for the ${plural(n, 'chosen use')}` : 'Tick the uses to code (X), then type the code (C)'}</label>
      <input class="field" id="useCode" data-focus="useCode" autocomplete="off" aria-describedby="useCodeError">
      <button class="btn small make" data-focus="useCodeYes"${n ? '' : ' disabled'}>Code</button>
      <span class="formError" role="alert" id="useCodeError"></span>
    </form>`;
}

function resultsHtml(ws, st, found) {
  if (!found.uses) return `<p class="small" role="status">No uses of “${esc(st.word)}”. Words replaced in De-identify are never found.</p>`;
  const shownFound = st.only ? writtenOnly(found, st.word, ws.project.formsOf(st.word)) : found;
  const lines = sortLines(shownFound.lines, st.order).slice(0, st.shown);
  const quoting = forReport(ws) && st.quoting;
  const quoteCell = (l) => {
    if (!quoting) return '';
    const kept = st.kept.has(lineKey(l));
    return `<td class="kwicAct"><button class="btn small make" data-line="${esc(lineKey(l))}" data-focus="line-${esc(lineKey(l))}"${kept ? ' disabled' : ''}>${kept ? 'Kept as a quote' : 'Use as quote'}</button></td>`;
  };
  const coding = st.coding;
  const pickCell = (l) => {
    if (!coding) return '';
    const key = lineKey(l);
    return `<td class="kwicPick"><input type="checkbox" data-pick="${esc(key)}" aria-label="Choose this use"${st.picked.has(key) ? ' checked' : ''}></td>`;
  };
  const codeCell = (l) => {
    if (!coding) return '';
    const codes = codesOfLine(ws, l);
    return `<td class="kwicCodes">${codes.map((c) => `<span class="codeChip">${esc(c)}</span>`).join(' ')}</td>`;
  };
  // Design round 61: on a search term's lines, a word around a use can be
  // pressed to add it to the term.
  const ctx = isTerm(ws, st.word) ? addableHtml : (text) => markedTextHtml(ws.project, text);
  const rows = lines.map((l) => `<tr tabindex="0" data-id="${esc(l.id)}" data-line-key="${esc(lineKey(l))}" data-focus="kwic-${esc(l.id)}-${l.at}">${pickCell(l)}<td class="before">${ctx(l.before)}</td><td class="word">${markedTextHtml(ws.project, l.match)}</td><td class="after">${ctx(l.after)}</td>${quoteCell(l)}${codeCell(l)}</tr>`).join('');
  const left = shownFound.uses - lines.length;
  const more = left > 0 ? `<button class="btn small show" id="kwicMore" data-focus="kwicMore">Show ${Math.min(SHOWN, left)} more of ${left}</button>` : '';
  return `${countHtml(st, splitUses(found, st.word, ws.project.formsOf(st.word)), isTerm(ws, st.word))}${coding ? codingFormHtml(ws, st) : ''}
    <table class="kwic"><caption class="srOnly">Concordance of ${esc(st.word)}: each use with the words before and after</caption>
      <thead><tr>${coding ? '<th scope="col"><span class="srOnly">Chosen</span></th>' : ''}${sortHeader(st, ORDERS.BEFORE)}<th scope="col">Word</th>${sortHeader(st, ORDERS.AFTER)}${quoting ? '<th scope="col"><span class="srOnly">For the report</span></th>' : ''}${coding ? '<th scope="col">Codes</th>' : ''}</tr></thead>
      <tbody>${rows}</tbody></table>${more}
    <p class="small">Sorted ${st.order === ORDERS.FILE ? 'in file order' : `by the ${st.order === ORDERS.BEFORE ? 'word just before' : 'word just after'}`}. ${st.order === ORDERS.FILE ? '' : '<button class="btn small back" id="kwicFileOrder" data-focus="kwicFileOrder">Back to file order</button>'}</p>`;
}

// about: the word the forms count for.
function formsHtml(about, forms, term = false) {
  if (term) {
    return `<form class="kwicForms" id="kwicFormForm">
      <label class="small" for="kwicForm">Add a word that counts for this search term</label>
      <input class="field" id="kwicForm" data-focus="kwicForm" ${keepTyped(about)} autocomplete="off">
      <button class="btn small make" data-focus="kwicFormYes">Add word</button>
      <span class="small" role="alert" id="kwicFormError"></span>
      ${WILDCARD}
    </form>`;
  }
  const list = forms.map((f) => `<li>${esc(f)} <button class="btn small back" data-remove-form="${esc(f)}" data-focus="form-${esc(f)}" aria-label="Remove “${esc(f)}” from the search">Remove</button></li>`).join('');
  return `<form class="kwicForms" id="kwicFormForm">
      <label class="small" for="kwicForm">Add a form of your own, such as nynorsk “tverrfagleg”</label>
      <input class="field" id="kwicForm" data-focus="kwicForm" ${keepTyped(about)} autocomplete="off">
      <button class="btn small make" data-focus="kwicFormYes">Add form</button>
      <span class="small" role="alert" id="kwicFormError"></span>
      ${WILDCARD}
    </form>${forms.length ? `<ul class="kwicFormList" aria-label="Forms in the search">${list}</ul>` : ''}`;
}

const NOTE = '<p data-help="What this shows and what it misses">Every use of the word in every answer, with the words around it: the word as written, its other forms when the counting rules count all forms of a word together, and the forms you add. Longer words are found only with a wildcard: “fag*” finds “faglig”, “*arbeid” finds “gruppearbeid”. It misses the same idea in other words. Word frequencies, keywords, topic models and the report count the same uses. It needs no embedding model.</p>';
// Design round 59: one word list with wildcards anywhere (wordList.js).
const WILDCARD = '<p class="small wildcardLine">A * is a wildcard for any letters: “*arbeid” finds “gruppearbeid”, “samarbeid*” finds “samarbeidet”.</p>';
const KEYS = '<p class="small keyLine">Keys: <kbd>J</kbd> and <kbd>K</kbd> move through the lines, <kbd>Enter</kbd> opens the full answer, <kbd>Esc</kbd> goes back.</p>';
const CODING_KEYS = '<p class="small keyLine">Keys: <kbd>J</kbd> and <kbd>K</kbd> move through the lines, <kbd>Space</kbd> ticks a line, <kbd>C</kbd> types the code, <kbd>Enter</kbd> codes, <kbd>Esc</kbd> goes back.</p>';

// Lane A, A6 (show, don't tell; guideline 0): before a word is chosen the
// pane shows what will come, three pale concordance lines with the word in
// the middle column, in place of a sentence that described them.
function kwicGhostHtml(coding) {
  const line = (a, b) => `<span class="ghostLine" aria-hidden="true"><span class="gBefore">${a}</span><span class="gWord"></span><span class="gAfter">${b}</span></span>`;
  const said = coding ? 'The uses of the search term you choose on the left show here, each with the words around it, ready to code.' : 'Choose a word on the left to read every use of it here, with the words around it (keyword in context).';
  return `<div class="kwicEmpty kwicGhost"><span class="srOnly">${said}</span>
    <p class="small" aria-hidden="true">← ${coding ? 'Choose a search term' : 'Choose a word'}</p>
    ${line('', '')}${line('', '')}${line('', '')}
    <p class="small" aria-hidden="true"><kbd>J</kbd> <kbd>K</kbd></p></div>`;
}

// Backlog 2.2 (9 Dec 2026): a word read in its concordance beside a word
// list, which says little in these answers, is left out with one press on
// it, instead of typing it into the counting rules (press in place). The
// word list is the proposal: most used first. Only for a word opened from
// a word list, where stop words are in use, and not for a search term.
function leaveOutHtml(ws, st, pinned) {
  if (st.coding || !st.word || isTerm(ws, st.word) || !ws.project.corpusTools.useStopWords || !nextListWord(st.word, true)) return '';
  return '<button class="btn small away" id="kwicLeaveOut" data-focus="kwicLeaveOut">Leave out as a stop word</button>';
}

function html(ws, st, pinned, found) {
  const { word } = st;
  const forms = word ? ws.project.formsOf(word) : [];
  if (pinned && !word) {
    return `<h2 id="kwicTitle">${st.coding ? 'Uses' : 'Concordance'}</h2>
      ${kwicGhostHtml(st.coding)}`;
  }
  const search = pinned ? '' : `<p data-help="Concordance">Every use of a word in the answers, with the words just before and after it (keyword in context).</p>
    <form class="kwicSearch" id="kwicSearchForm">
      <label class="small" for="kwicWord">Word</label>
      <input class="field" id="kwicWord" data-focus="kwicWord" value="${esc(word)}" autocomplete="off">
      <button class="btn small show" data-focus="kwicSearchYes">Show uses</button>
    </form>`;
  // Round 6, T14: in Code the uses the step is already named, so the pane
  // names what it lists (the uses of one word), not a second tool name.
  const title = st.coding && word ? `Uses of “${esc(word)}”` : `Concordance${word ? `: “${esc(word)}”` : ''}`;
  const top = `<div class="kwicTop"><h2 id="kwicTitle">${title}</h2>${leaveOutHtml(ws, st, pinned)}${pinned ? '' : '<button class="btn small back" id="kwicClose" data-focus="kwicClose">Close <kbd>Esc</kbd></button>'}</div>`;
  if (!word) return `${top}${search}<p class="small">Type a word to see every use of it.</p>`;
  if (st.coding) return `${top}${resultsHtml(ws, st, found)}${isTerm(ws, word) ? formsHtml(word, forms, true) : ''}${CODING_KEYS}`;
  if (st.checking && isTerm(ws, word)) return `${top}${checkHtml(ws, word, current.texts)}`;
  const term = isTerm(ws, word);
  return `${top}${studyHtml(ws, word, found, current.texts)}${search}${resultsHtml(ws, st, found)}${collocatesHtml(ws, word, current.texts)}${formsHtml(word, forms, term)}${NOTE}${KEYS}`;
}

// Design round 15: the word's collocates beside its concordance, where
// corpus linguists look for them (AntConc, Sketch Engine); they were on the
// Computational tools screen. Pairs are counted once per file and stop-word
// list, and each collocate opens its own concordance.
const COLLOCATES = 8;
let pairsMemo = { texts: null, stops: null, pairs: [] };
function pairsOf(ws, texts) {
  const stops = ws.project.stopWordChanges;
  if (pairsMemo.texts !== texts.length || pairsMemo.stops !== JSON.stringify(stops) || pairsMemo.corpus !== ws.corpus) {
    pairsMemo = { texts: texts.length, stops: JSON.stringify(stops), corpus: ws.corpus, pairs: collocations(texts, stopWordsOf(stops)) };
  }
  return pairsMemo.pairs;
}

function collocatesHtml(ws, word, texts) {
  const w = word.toLocaleLowerCase();
  const found = pairsOf(ws, texts).filter((p) => p.a === w || p.b === w).slice(0, COLLOCATES);
  const about = `within ${SPAN} words, seen ${MIN_PAIR} times or more by 2 students or more, strongest first (log-Dice)`;
  if (!found.length) return `<p class="small kwicCollocates"><b>Collocates:</b> none ${about}.</p>`;
  const buttons = found.map((p) => {
    const other = p.a === w ? p.b : p.a;
    return `<button class="btn small show" data-collocate="${esc(other)}" data-focus="collocate-${esc(other)}">${esc(other)} · ${p.count}</button>`;
  }).join('');
  return `<div class="kwicCollocates"><p class="small"><b>Collocates</b>, ${about}. Each opens its own concordance.</p><div class="nav">${buttons}</div></div>`;
}

// Draws the concordance on screen; focusKey: where focus goes after, or
// null to leave it where it is (a pane drawn by a render of the step).
function draw(focusKey = null) {
  const { ws, root, pinned, st } = current;
  const texts = shownTexts(ws);
  const found = st.word ? keywordInContext(texts, st.word, ws.project.formsOf(st.word), wordHeadOf(ws)) : null;
  current.found = found;
  current.texts = texts;
  root.innerHTML = html(ws, st, pinned, found);
  wire();
  restoreTyped(ws, root);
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

// The word after this one in a word list, to go on with once it is left
// out. listed: only whether the word is in a word list at all.
function nextListWord(word, listed = false) {
  const words = [...document.querySelectorAll('.countWords [data-uses]')].map((b) => b.dataset.uses);
  const at = words.indexOf(word);
  if (listed) return at >= 0;
  return at >= 0 ? words[at + 1] ?? null : null;
}

function back() {
  if (!current.pinned) { closeOverlay(); return; }
  wordButton(current.st.word)?.focus();
}

function wire() {
  const { ws, root, st, pinned } = current;
  $('#kwicClose', root)?.addEventListener('click', closeOverlay);
  for (const button of $$('[data-collocate]', root)) {
    button.onclick = () => {
      Object.assign(st, freshState(button.dataset.collocate, st.quoting), { kept: st.kept });
      draw('kwicTitle');
    };
  }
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
    if (isTerm(ws, st.word)) reopenCodedUses(ws, st.word, current.found, current.texts, !mayIdentify(ws, st.word));
    ws.save?.();
    if (isTerm(ws, st.word)) studied('kwicForm'); else draw('kwicForm');
  });
  for (const button of $$('[data-remove-form]', root)) {
    button.onclick = () => { ws.project.removeWordForm(st.word, button.dataset.removeForm, { named: !mayIdentify(ws, st.word) && !mayIdentify(ws, button.dataset.removeForm) }); if (isTerm(ws, st.word)) reopenCodedUses(ws, st.word, current.found, current.texts, !mayIdentify(ws, st.word)); ws.save?.(); if (isTerm(ws, st.word)) studied('kwicForm'); else draw('kwicForm'); };
  }
  for (const button of $$('[data-order]', root)) button.onclick = () => { st.order = button.dataset.order; draw(button.dataset.focus); };
  $('#kwicFileOrder', root)?.addEventListener('click', () => { st.order = ORDERS.FILE; draw('kwic-sort-after'); });
  $('#kwicOnly', root)?.addEventListener('click', () => { st.only = !st.only; st.shown = SHOWN; draw('kwicOnly'); });
  // Design round 63: a form counted on its own again, in every word tool.
  for (const button of $$('[data-apart]', root)) {
    button.onclick = () => {
      const form = button.dataset.apart;
      ws.project.separateForm(form, st.word, { named: !mayIdentify(ws, form) });
      ws.say?.(`“${form}” is counted on its own now. Counting rules lists it, to join it again.`);
      ws.save?.();
      ws.render();
      draw('kwicOnly');
    };
  }
  $('#kwicMore', root)?.addEventListener('click', () => { st.shown += SHOWN; draw('kwicMore'); });
  $('#kwicLeaveOut', root)?.addEventListener('click', () => {
    const word = st.word;
    const next = nextListWord(word);
    ws.project.leaveOutWord(word, { named: !mayIdentify(ws, word) });
    Object.assign(st, freshState('', st.quoting, st.coding), { kept: st.kept });
    ws.save?.();
    ws.say?.(`“${word}” is left out as a stop word. Counting rules lists it, to count it again.`);
    if (!pinned) { overlay.hidden = true; current = null; }
    ws.focusNext(next ? `uses-${next}` : 'kwicTitle');
    ws.render();
  });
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
  if (isTerm(ws, st.word)) wireTerm(root, ws, st, { found: current.found, texts: current.texts, named: !mayIdentify(ws, st.word), redraw: (focus) => draw(focus), whole: (focus) => studied(focus) });
  for (const button of $$('[data-line]', root)) button.onclick = () => keepLine(button.dataset.line);
  for (const box of $$('[data-pick]', root)) box.onchange = () => pick(box.dataset.pick, box.checked);
  $('#useCodeForm', root)?.addEventListener('submit', (event) => { event.preventDefault(); codeUses(); });
  attachCodeSuggest($('#useCode', root), () => current?.ws.project.codeNames() ?? []);
  $('#useCode', root)?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); (root.querySelector('tbody tr') ?? root).focus(); }
  });
}

function pick(key, on) {
  const { st, root } = current;
  if (on) st.picked.add(key); else st.picked.delete(key);
  const n = st.picked.size;
  $('label[for="useCode"]', root).textContent = n ? `Code for the ${plural(n, 'chosen use')}` : 'Tick the uses to code (X), then type the code (C)';
  $('#useCodeForm button', root).disabled = !n;
}

function codeUses() {
  const { ws, st, found, root } = current;
  const field = $('#useCode', root);
  const lines = found.lines.filter((l) => st.picked.has(lineKey(l)));
  if (!lines.length) { $('#useCodeError', root).textContent = 'Tick at least one use first.'; return; }
  const name = field.value;
  let given = 0;
  try {
    const isNew = !ws.project.findCode(name);
    for (const line of lines) {
      const place = placeOfLine(ws, line);
      if (ws.project.codeSegment(place.answerId, place.from, place.to, name).code !== null) given++;
    }
    const code = ws.project.findCode(name);
    if (isNew && code) ws.project.history.add(ws.project.words`Made the code “${code}”`);
    ws.project.history.add(`Coded ${plural(given, 'use')} of the search term “${st.word}” with “${code}”`);
  } catch (error) {
    $('#useCodeError', root).textContent = error.message;
    field.focus();
    return;
  }
  const first = lineKey(lines[0]);
  st.picked = new Set();
  ws.save?.();
  ws.say?.(`${plural(given, 'use')} coded.`);
  draw(null);
  root.querySelector(`[data-line-key="${CSS.escape(first)}"]`)?.focus();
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
  ws.say?.(`Kept as a quote for the report (${ws.project.quotes.size} so far). ${QUOTE_REMINDER}`);
  draw(`line-${key}`);
}

function onKey(event) {
  if (!current || event.currentTarget !== current.root) return;
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); back(); return; }
  if (event.target.closest('input, select, textarea') || pressedWithModifier(event)) return;
  const rows = $$('tbody tr', current.root);
  const at = rows.indexOf(event.target.closest('tr'));
  const key = event.key.toLowerCase();
  if (key === 'j' || key === 'k') {
    rows[at < 0 ? 0 : Math.max(0, Math.min(rows.length - 1, at + (key === 'j' ? 1 : -1)))]?.focus();
  } else if (key === ' ' && at >= 0 && current.st.coding && !event.target.closest('button, input')) { // round 76: Space ticks, as in any list
    const box = rows[at].querySelector('[data-pick]');
    box.checked = !box.checked;
    pick(box.dataset.pick, box.checked);
  } else if (key === 'c' && current.st.coding) {
    $('#useCode', current.root)?.focus();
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
export function mountPane(ws, host, key, { quoting = true, coding = false } = {}) {
  if (overlay && !overlay.hidden) overlay.hidden = true;
  if (!paneStates.has(key)) paneStates.set(key, freshState());
  paneStates.get(key).quoting = quoting;
  paneStates.get(key).coding = coding;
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
  const { kept, quoting, coding } = st;
  Object.assign(st, freshState(word, quoting, coding), { kept });
  current = { ws: pane.ws, root: pane.host, pinned: true, st, returnTo: null };
  draw(null);
  for (const button of $$('.wordList [data-uses]')) {
    const on = button.dataset.uses === st.word;
    button.classList.toggle('chosen', on);
    button.setAttribute('aria-pressed', String(on));
  }
  const split = current.found?.uses ? splitUses(current.found, st.word, pane.ws.project.formsOf(st.word)) : null;
  pane.ws.say?.(split
    ? `Concordance of “${st.word}”: found ${plural(split.written.uses, 'time')} as written${split.otherUses ? `, ${split.otherUses} more as other forms` : ''}. Press Enter on the word to read the lines.`
    : `No uses of “${st.word}”.`);
  if (intoLines) (pane.host.querySelector('tbody tr') ?? $('#kwicTitle', pane.host))?.focus();
}
