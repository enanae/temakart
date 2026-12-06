// Epic C5: the Words step, for methods that start from words (summative
// content analysis) or count them (directed and quantitative). Word
// frequencies and the concordance for all answers together; groups stay
// hidden here, as everywhere before Compare groups, so the counts per
// group and the keywords are there.
import { $, $$, esc } from '../dom.js';
import { countsView, wireCounts } from './corpusViews.js';
import { openUses } from '../concordancePanel.js';
import { corpusToolOn } from '../../core/route.js';
import { wordFrequencies } from '../../core/wordCounts.js';
import { stopWordsFor } from '../../core/corpusTools.js';

const PICKS = 24;

function viewsOn(ws) {
  return [['counts', 'Word frequencies', 'wordCounts'], ['search', 'Concordance', 'concordance']]
    .filter(([, , tool]) => corpusToolOn(ws.project, tool));
}

// No switch when each view has a step of its own (summative content
// analysis): the route is the one way between them.
function switchHtml(ws, views, view) {
  const ownSteps = views.every(([, , tool]) => ws.routeNav.steps.some((step) => step.tool === tool));
  if (views.length < 2 || ownSteps) return '';
  return `<div class="seg cmpView" role="group" aria-label="Show">${views.map(([id, label]) => `<button class="${view === id ? 'on' : ''}" data-words-view="${id}" data-focus="wv-${id}" aria-pressed="${view === id}">${label}</button>`).join('')}</div>`;
}

// A word to look up, and the most used words as a start.
function searchView(ws) {
  const { deid } = ws.project;
  const texts = ws.corpus.units.map((u) => ({ text: deid.shown(u.text, u.personId, u.id), personId: u.personId }));
  const { words } = wordFrequencies(texts, { stopWords: stopWordsFor(ws.project) });
  const picks = words.slice(0, PICKS).map((w) => `<button class="wordPick" data-uses="${esc(w.word)}" data-focus="pick-${esc(w.word)}">${esc(w.word)} <small>${w.uses}</small></button>`).join('');
  return `<div class="keyWords wordSearch">
    <h2 class="toolHead">Concordance</h2>
    <p class="small">Every use of a word with the words around it (keyword in context), to read what the word means in each answer.</p>
    <form class="kwicForms" id="lookUp">
      <label class="small" for="lookWord">Word to look up</label>
      <input class="field" id="lookWord" data-focus="lookWord" autocomplete="off">
      <button class="btn small show" data-focus="lookGo">Show every use</button>
      <span class="small" role="alert" id="lookError"></span>
    </form>
    <h3>Most used words</h3>
    <p class="small">Stop words left out. Each opens its concordance.</p>
    <div class="wordPicks">${picks}</div>
  </div>`;
}

export function renderWordsTab(body, ws) {
  const views = viewsOn(ws);
  if (!views.length) {
    body.innerHTML = '<div class="empty"><p>Word frequencies and the concordance are switched off. Switch them on in the Method panel.</p></div>';
    return;
  }
  const view = views.some(([id]) => id === ws.wordsView) ? ws.wordsView : views[0][0];
  const groupsNote = '<p class="small">Groups stay hidden here. Counts for each group, and keywords, are in Compare groups.</p>';
  body.innerHTML = `<div class="cmpTop">${switchHtml(ws, views, view)}</div>${view === 'counts' ? `${countsView(ws, [])}${groupsNote}` : searchView(ws)}`;
  for (const button of $$('[data-words-view]', body)) button.onclick = () => { ws.wordsView = button.dataset.wordsView; ws.focusNext(button.dataset.focus); ws.render(); };
  if (view === 'counts') {
    if (ws.project.useCorpusTool('counts')) ws.save();
    wireCounts(body, ws);
    return;
  }
  for (const button of $$('[data-uses]', body)) button.onclick = () => openUses(ws, button.dataset.uses, button);
  const field = $('#lookWord', body);
  $('#lookUp', body).onsubmit = (event) => {
    event.preventDefault();
    if (!field.value.trim()) { $('#lookError', body).textContent = 'Type a word first.'; field.focus(); return; }
    openUses(ws, field.value.trim(), field);
  };
}
