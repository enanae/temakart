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
import { $, esc } from '../dom.js';
import { countsView, wireCounts, besidePane, wireWordList, rulesLine, wireRulesLine, findForm, wireFind, wordButton, shownTexts, leftOut } from './corpusViews.js';
import { paneWord } from '../concordancePanel.js';
import { corpusToolOn } from '../../core/route.js';
import { wordFrequencies } from '../../core/wordCounts.js';
import { mainOf, MAIN } from '../../core/report.js';
import { keywordInContext } from '../../core/concordance.js';

const PICKS = 24;
const PANE = 'words';

// The list for Words in context: the words studied for the report first,
// then the most used words as a start.
function contextList(ws) {
  const chosen = paneWord(PANE);
  const studying = mainOf(ws.project) === MAIN.WORDS;
  const texts = studying ? ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id })) : [];
  const studied = studying
    ? `<h3 id="studiedHead">Words you study</h3>${ws.project.studiedWords.length
      ? `<ul class="studiedWords" aria-labelledby="studiedHead">${ws.project.studiedWords.map((w) => {
        const found = keywordInContext(texts, w, ws.project.formsOf(w));
        return `<li>${wordButton(ws, w, esc(w), chosen)}<span class="small">${found.uses} uses, ${found.students} students</span></li>`;
      }).join('')}</ul>`
      : '<p class="small">None yet. Choose “Study this word in the report” beside a word’s lines, here or in Word frequencies.</p>'}`
    : '';
  const { words } = wordFrequencies(shownTexts(ws), { stopWords: leftOut(ws) });
  const picks = words.slice(0, PICKS).map((w) => wordButton(ws, w.word, `${esc(w.word)} <small>${w.uses}</small>`, chosen)).join('');
  return `${studied}${findForm()}<h3>Most used words</h3><div class="wordPicks">${picks}</div>`;
}

export function renderWordsTab(body, ws) {
  const counts = corpusToolOn(ws.project, 'wordCounts');
  const kwic = corpusToolOn(ws.project, 'concordance');
  if (!counts && !kwic) {
    body.innerHTML = '<div class="empty"><p>Word frequencies and the concordance are switched off. Switch them on in the Method panel.</p></div>';
    return;
  }
  // The Words in context step of summative content analysis; or the
  // concordance alone, with word frequencies switched off.
  const context = !counts || (ws.wordsView === 'search' && kwic);
  const groupsNote = '<p class="small">Groups stay hidden here. Counts for each group, and keywords, are in Compare groups.</p>';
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
