// Epic C5: the Words steps, for methods that start from words (summative
// content analysis) or count them (directed and quantitative). Groups stay
// hidden here, as everywhere before Compare groups, so the counts per group
// and the keywords are there.
//
// Design round 2 (6 December 2026, option B): the word list beside its
// concordance. Where a route has one Words step, it is word frequencies
// and the concordance together. Where summative content analysis has two,
// each does its own job: Word frequencies is for choosing the words to
// study, Words in context for reading them and keeping quotes.
import { headOf } from '../../core/wordList.js';
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { countsView, wireCounts, besidePane, wireWordList, rulesLine, wireRulesLine, findForm, wireFind, wordButton, shownTexts, leftOut } from './corpusViews.js';
import { paneWord } from '../concordancePanel.js';
import { corpusToolOn } from '../../core/route.js';
import { wordFrequencies } from '../../core/wordCounts.js';
import { mainOf, MAIN } from '../../core/report.js';
import { keywordInContext, splitUses } from '../../core/concordance.js';

const PICKS = 6; // design round 24: a few starting words; the find field and Word frequencies hold the rest
const PANE = 'words';

// The list for Words in context: the words studied for the report first,
// then the most used words as a start.
function contextList(ws) {
  const chosen = paneWord(PANE);
  const studying = mainOf(ws.project) === MAIN.WORDS;
  const texts = studying ? ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id })) : [];
  const studied = studying
    ? `<h3 id="studiedHead">Search terms</h3>${ws.project.studiedWords.length
      ? `<ul class="studiedWords" aria-labelledby="studiedHead">${ws.project.studiedWords.map((w) => {
        const found = keywordInContext(texts, w, ws.project.formsOf(w));
        return `<li>${wordButton(ws, w, esc(ws.project.termName(w)), chosen)}<span class="small">${found.uses} uses, ${found.students} students</span></li>`;
      }).join('')}</ul>`
      : '<p class="small">None yet. Choose “Add to search terms” beside a word’s lines, here or in Word frequencies.</p>'}`
    : '';
  const { words } = wordFrequencies(shownTexts(ws), { stopWords: leftOut(ws), head: headOf(ws.project.wordForms) });
  const picks = words.slice(0, PICKS).map((w) => wordButton(ws, w.word, `${esc(w.word)} <small>${w.uses}</small>`, chosen)).join('');
  return `${studied}${findForm()}<h3>Most used words</h3><div class="wordPicks">${picks}</div>`;
}

// Design round 6 (S1): Code the uses, in summative content analysis. The
// search terms on the left; on the right each term's concordance, where
// every use can get a code.
const USES = 'uses';
function usesList(ws) {
  const chosen = paneWord(USES);
  const terms = ws.project.studiedWords;
  if (!terms.length) {
    const step = ws.routeNav.steps.findIndex((s) => s.tool === 'concordance');
    return `<h3>Search terms</h3><p class="small">No search terms yet. Choose “Add to search terms” beside a word’s lines${step < 0 ? '' : ` in step ${step + 1}, ${esc(ws.routeNav.steps[step].label)}`}.</p>
      ${step < 0 ? '' : `<button class="btn small go second" id="toTerms" data-focus="toTerms" data-step="${step}">Go to step ${step + 1}</button>`}`;
  }
  const texts = ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id }));
  const items = terms.map((w) => {
    // Round 6 (T8): the same count as Word frequencies, the word as written;
    // uses inside longer words are counted apart, as in the concordance.
    const split = splitUses(keywordInContext(texts, w, ws.project.formsOf(w)), w, ws.project.formsOf(w));
    const longer = split.longerUses ? `, ${split.longerUses} more in longer words` : '';
    return `<li>${wordButton(ws, w, esc(ws.project.termName(w)), chosen)}<span class="small">${plural(split.written.uses, 'use')}${longer}</span></li>`;
  }).join('');
  return `<h3 id="usesHead">Search terms</h3><ul class="studiedWords" aria-labelledby="usesHead">${items}</ul>
    <p data-help="Code the uses">A use is coded as the sentence it stands in. Its codes count for the answer and the student, as any code does.</p>
    <p data-help="Checking the coding">To check the coding, a second coder can code a sample of the uses: switch on Intercoder reliability in the Method panel (Hsieh and Shannon 2005, credibility).</p>`;
}

function renderUses(body, ws) {
  body.innerHTML = `<div class="keyWords wordSearch">${besidePane(usesList(ws), USES, { narrow: true, quoting: false, coding: true })}</div>`;
  wireWordList(body, ws);
  const go = $('#toTerms', body);
  if (go) go.onclick = () => ws.routeNav.open(Number(go.dataset.step), ws);
}

export function renderWordsTab(body, ws) {
  if (ws.wordsView === USES) { renderUses(body, ws); return; }
  const counts = corpusToolOn(ws.project, 'wordCounts');
  const kwic = corpusToolOn(ws.project, 'concordance');
  if (!counts && !kwic) {
    body.innerHTML = '<div class="empty"><p>Word frequencies and the concordance are switched off. Switch them on in the Method panel.</p></div>';
    return;
  }
  // The Words in context step of summative content analysis; or the
  // concordance alone, with word frequencies switched off.
  const context = !counts || (ws.wordsView === 'search' && kwic);
  const groupsNote = '<p data-help="">Groups stay hidden here. Counts for each group, and keywords, are in Compare groups.</p>';
  if (!context) {
    if (ws.project.useCorpusTool('counts')) ws.save();
    body.innerHTML = `${countsView(ws, [], PANE)}${groupsNote}`;
    wireCounts(body, ws);
    return;
  }
  body.innerHTML = `<div class="keyWords wordSearch">${rulesLine(ws)}${besidePane(contextList(ws), PANE)}</div>${groupsNote}`;
  wireRulesLine(body, ws);
  wireFind(body, ws);
  wireWordList(body, ws);
}
