// Epic D0: the products that are not groups of codes with quotes. The
// framework method ends in its framework matrix, one sheet per theme
// (Gale and colleagues 2013); summative content analysis in word counts
// and lines in context (Hsieh and Shannon 2005). Text the person wrote
// shows with its placeholders.
import { wordHeadOf } from './lexicon.js';
import { esc } from './dom.js';
import { plural } from './plural.js';
import { matrixTables, CELL } from '../core/frameworkMatrix.js';
import { studiedWordTables } from '../core/studiedWords.js';
import { termCheckSentence } from '../core/termCheck.js';

// The paragraphs as they show, for counting words.
export const shownUnits = (ws) => ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id), personId: u.personId, id: u.id, answerId: u.answerId }));

export function matrixHtml(ws, context) {
  const own = (text) => ws.project.deid.shown(text, null);
  const tables = matrixTables(ws.project, context, own);
  if (!tables.length) {
    const charting = ws.routeNav.nameOf(['frameworkMatrix'], 'the charting step');
    return `<section class="reportCat"><h4>Framework matrix</h4><p class="small">No codes yet. The matrix fills in as you chart summaries in ${esc(charting)}.</p></section>`;
  }
  const at = Math.min(ws.reportSheet ?? 0, tables.length - 1);
  const table = tables[at];
  const sheets = tables.length > 1 ? `<div class="seg sheetSwitch" role="group" data-arrows aria-label="Sheet">${tables.map((t, i) => `<button class="${i === at ? 'on' : ''}" data-sheet="${i}" data-focus="sheet-${i}" aria-pressed="${i === at}">${esc(t.name)}</button>`).join('')}</div>` : '';
  const head = ['<span class="srOnly">Student</span>', ...context.groupNames.map(esc), ...table.codes.map(esc)].map((h) => `<th scope="col">${h}</th>`).join('');
  const rows = table.rows.map((r) => `<tr><th scope="row">${esc(r.student)}</th>${r.groups.map((g) => `<td>${esc(g)}</td>`).join('')}${r.cells.map((c) => (c === CELL.NOT_CHARTED ? `<td class="small notCharted">${esc(c)}</td>` : `<td>${esc(c) || '<span class="srOnly">not indexed</span>'}</td>`)).join('')}</tr>`).join('');
  const charted = table.rows.reduce((n, r) => n + r.cells.filter((c) => c && c !== CELL.NOT_CHARTED).length, 0);
  const cells = table.rows.reduce((n, r) => n + r.cells.filter(Boolean).length, 0);
  return `<section class="reportCat matrixReport" aria-labelledby="matrixTitle"><h4 id="matrixTitle">Framework matrix</h4>
    <p data-help="Framework matrix">One sheet per theme, one row per student with a code of the theme, one column per code. An empty cell: the student’s answers have no such code. “No summary yet”: they have it, but it is not charted.</p>
    <p class="small">${charted} of ${plural(cells, 'coded cell')} on this sheet have a summary.</p>
    ${sheets}
    <div class="satTable matrixTable"><table><caption class="small">${esc(table.name)}: ${plural(table.rows.length, 'student')}</caption>
    <thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></section>`;
}

// quotesHtml(quotes, where): the quotes, as the Report step shows them.
export function wordsHtml(ws, context, quotesHtml) {
  const tables = studiedWordTables(ws.project, shownUnits(ws), { ...context, head: wordHeadOf(ws) });
  if (!tables.length) {
    return `<p>No search terms yet. Open a word’s concordance (from ${esc(ws.routeNav.nameOf(['wordCounts'], 'Word frequencies'))}, or by selecting a word in an answer) and press <b>Add to search terms</b>.</p>`;
  }
  return tables.map((t, i) => {
    const groups = t.groups.length ? `<div class="satTable"><table><caption class="small">Frequency, and students out of the students in each group</caption>
      <thead><tr><th scope="col">Group</th><th scope="col">Frequency</th><th scope="col">Students</th></tr></thead>
      <tbody>${t.groups.map((g) => `<tr><th scope="row">${esc(g.label)}</th><td>${g.uses}</td><td>${g.students} of ${g.of}</td></tr>`).join('')}</tbody></table></div>` : '';
    const meanings = t.meanings.length
      ? `<p class="small">Codes applied to the answers that use it: ${t.meanings.map((m) => `${esc(ws.project.deid.shown(m.code, null))} (${plural(m.students, 'student')})`).join(', ')}.</p>`
      : `<p class="small">No answer that uses it has a code yet. The codes say what the uses mean.</p>`;
    return `<section class="reportCat" aria-labelledby="word-${i}"><h4 id="word-${i}">${esc(t.name)}</h4>
      <p><b>${plural(t.uses, 'use')}</b> by <b>${plural(t.students, 'student')}</b>. <span class="small">Forms counted: ${[t.word, ...t.forms].map((f) => `“${esc(f)}”`).join(', ')}, and longer words that start with them.</span></p>
      ${t.check ? `<p class="small">${esc(termCheckSentence(t.name, t.check.words, t.check))}</p>` : ''}
      ${groups}${meanings}
      <h5>Concordance lines</h5>
      ${t.lines.length ? quotesHtml(t.lines, `word-${i}`) : '<p class="small">No lines chosen yet. In the word’s concordance, press <b>Use as quote</b> on a line.</p>'}</section>`;
  }).join('');
}
