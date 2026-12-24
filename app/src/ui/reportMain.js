// Epic D0: a product that is not groups of codes with quotes: summative
// content analysis ends in word counts and lines in context (Hsieh and
// Shannon 2005). The framework method's matrix is in matrixView.js. Text the person wrote
// shows with its placeholders.
import { wordHeadOf } from './lexicon.js';
import { esc } from './dom.js';
import { plural } from './plural.js';
import { studiedWordTables } from '../core/studiedWords.js';

// The paragraphs as they show, for counting words.
export const shownUnits = (ws) => ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id, answerId: u.answerId }));

// The check of a search term, under its own heading: the term and its forms
// stand above it already. The methods draft has the whole sentence.
const checkLine = ({ hits, others, bar }) => `Checked on a blind random sample: ${hits.fits} of ${hits.of} answers with a hit fit it, and ${others.fits} of ${others.of} without a hit${bar ? ` (threshold: ${bar} of ${hits.of} hits)` : ''}.`;

// quotesHtml(quotes, where): the quotes, as the Report step shows them.
export function wordsHtml(ws, context, quotesHtml) {
  const tables = studiedWordTables(ws.project, shownUnits(ws), { ...context, head: wordHeadOf(ws), units: ws.corpus.units });
  if (!tables.length) {
    return `<p>No search terms yet. Open a word’s concordance (from ${esc(ws.routeNav.nameOf(['wordCounts'], 'Word frequencies'))}, or by selecting a word in an answer) and press <b>Add to search terms</b>.</p>`;
  }
  return tables.map((t, i) => {
    const groups = t.groups.length ? `<div class="satTable" tabindex="0" role="region" aria-label="Frequency by group"><table><caption class="small">Frequency by group, and per 1,000 words the group wrote</caption>
      <thead><tr><th scope="col">Group</th><th scope="col">Frequency</th><th scope="col">Students</th><th scope="col">Per 1,000 words</th></tr></thead>
      <tbody data-own>${t.groups.map((g) => `<tr><th scope="row">${esc(g.label)}</th><td>${g.uses}</td><td>${g.students} of ${g.of} (${g.share}%)</td><td>${g.per1000}</td></tr>`).join('')}</tbody></table></div>` : '';
    const uncoded = t.uncoded ? ` ${plural(t.uncoded, 'use')} not coded yet.` : '';
    const meanings = t.meanings.length
      ? `<p class="small">Codes on its uses: <span data-own>${t.meanings.map((m) => `${esc(ws.project.deid.shown(m.code, null))} (${plural(m.students, 'student')})`).join(', ')}</span>.${uncoded}</p>`
      : `<p class="small">No use of it has a code yet. The codes say what the uses mean.</p>`;
    const joined = t.joined?.length ? `; joined by the dictionary: ${t.joined.map((f) => `“${esc(f.form)}”`).join(', ')}` : '';
    const added = t.forms.length ? `; added by you: ${t.forms.map((f) => `“${esc(f)}”`).join(', ')}` : '';
    return `<section class="reportCat" aria-labelledby="word-${i}"><h4 id="word-${i}">${esc(t.name)}</h4>
      <p>Found <b>${plural(t.uses, 'time')}</b>, by <b>${t.students} of ${plural(t.of, 'student')} (${t.share}%)</b>, ${t.per1000} per 1,000 words. <span class="small">Forms counted: “${esc(t.word)}”${joined}${added}.</span></p>
      ${t.check ? `<p class="small">${checkLine(t.check)}</p>` : ''}
      ${groups}${meanings}
      <h5>Concordance lines</h5>
      ${t.lines.length ? quotesHtml(t.lines, `word-${i}`) : '<p class="small">No lines chosen yet. In the word’s concordance, press <b>Use as quote</b> on a line.</p>'}</section>`;
  }).join('');
}
