// Epic D0: the products that are not groups of codes with quotes. The
// framework method ends in its framework matrix, one sheet per theme
// (Gale et al. 2013); summative content analysis in word counts
// and lines in context (Hsieh and Shannon 2005). Text the person wrote
// shows with its placeholders.
import { wordHeadOf } from './lexicon.js';
import { esc } from './dom.js';
import { plural } from './plural.js';
import { chartedWords } from './chartedWords.js';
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
  const head = ['<span class="srOnly">Student</span>', ...table.codes.map(esc)].map((h) => `<th scope="col">${h}</th>`).join('');
  // Six-week plan week 3: at real size, “(no summary yet)” filled hundreds
  // of cells with the same words; a pale dash marks the cell (data-ink), and
  // the words stay for screen readers and in the spreadsheet.
  // Week 3: the student's own words and a summary copied from the answer
  // show as they are, in the pale "not charted" look, and do not count.
  const cell = (c, state) => {
    if (state === 'own' || state === 'copied') return `<td class="notCharted"><span class="srOnly">not charted: </span>${esc(c)}${state === 'copied' ? ' <span class="small">(copied from the answer)</span>' : ''}</td>`;
    if (c === CELL.NOT_CHARTED) return '<td class="notCharted"><span aria-hidden="true">–</span><span class="srOnly">no summary yet</span></td>';
    if (c.startsWith(CELL.NOT_CHARTED)) return `<td class="notCharted"><span aria-hidden="true">– </span><span class="srOnly">no summary yet</span>${esc(c.slice(CELL.NOT_CHARTED.length).replace(/^ · /, ''))}</td>`;
    return `<td>${esc(c) || '<span class="srOnly">not indexed</span>'}</td>`;
  };
  // A student's group beside every row could point to one person in a small
  // group (plan 5, week 5); Compare groups shows groups, and the file asks
  // about small ones. The rows are the person's data (students and their
  // summaries), not words the app asks them to read (data-own, screenLoad).
  const rows = table.rows.map((r) => `<tr><th scope="row">${esc(r.student)}</th>${r.cells.map((c, k) => cell(c, r.states[k])).join('')}</tr>`).join('');
  const charted = table.rows.reduce((n, r) => n + r.states.filter((s) => s === 'charted').length, 0);
  const cells = table.rows.reduce((n, r) => n + r.states.filter(Boolean).length, 0);
  return `<section class="reportCat matrixReport" aria-labelledby="matrixTitle"><h4 id="matrixTitle">Framework matrix</h4>
    <p data-help="Framework matrix">One sheet per theme, one row per student read for coding, one column per code. An empty cell: the student’s answers have no such code. A dash: they have it, but no summary is written yet. Pale text: the student’s own words or a summary copied from the answer, not charted yet.</p>
    <p class="small">${chartedWords(table, charted, cells)} on this sheet.</p>
    ${sheets}
    <div class="satTable matrixTable" tabindex="0" role="region" aria-label="${esc(table.name)}, framework matrix"><table><caption class="small">${esc(table.name)}. One row for each student read for coding: ${plural(table.rows.length, 'row')}</caption>
    <thead><tr>${head}</tr></thead><tbody data-own>${rows}</tbody></table></div></section>`;
}

// quotesHtml(quotes, where): the quotes, as the Report step shows them.
export function wordsHtml(ws, context, quotesHtml) {
  const tables = studiedWordTables(ws.project, shownUnits(ws), { ...context, head: wordHeadOf(ws), units: ws.corpus.units });
  if (!tables.length) {
    return `<p>No search terms yet. Open a word’s concordance (from ${esc(ws.routeNav.nameOf(['wordCounts'], 'Word frequencies'))}, or by selecting a word in an answer) and press <b>Add to search terms</b>.</p>`;
  }
  return tables.map((t, i) => {
    const groups = t.groups.length ? `<div class="satTable" tabindex="0" role="region" aria-label="Frequency by group"><table><caption class="small">Frequency, students out of the students in each group, and frequency per 1,000 words the group wrote</caption>
      <thead><tr><th scope="col">Group</th><th scope="col">Frequency</th><th scope="col">Students</th><th scope="col">Per 1,000 words</th></tr></thead>
      <tbody>${t.groups.map((g) => `<tr><th scope="row">${esc(g.label)}</th><td>${g.uses}</td><td>${g.students} of ${g.of} (${g.share}%)</td><td>${g.per1000}</td></tr>`).join('')}</tbody></table></div>` : '';
    const uncoded = t.uncoded ? ` ${plural(t.uncoded, 'use')} not coded yet.` : '';
    const meanings = t.meanings.length
      ? `<p class="small">Codes on its uses: ${t.meanings.map((m) => `${esc(ws.project.deid.shown(m.code, null))} (${plural(m.students, 'student')})`).join(', ')}.${uncoded}</p>`
      : `<p class="small">No use of it has a code yet. The codes say what the uses mean.</p>`;
    const joined = t.joined?.length ? `; joined by the dictionary: ${t.joined.map((f) => `“${esc(f.form)}”`).join(', ')}` : '';
    const added = t.forms.length ? `; added by you: ${t.forms.map((f) => `“${esc(f)}”`).join(', ')}` : '';
    return `<section class="reportCat" aria-labelledby="word-${i}"><h4 id="word-${i}">${esc(t.name)}</h4>
      <p>Found <b>${plural(t.uses, 'time')}</b>, by <b>${t.students} of ${plural(t.of, 'student')} (${t.share}%)</b>, ${t.per1000} per 1,000 words. <span class="small">Forms counted: “${esc(t.word)}”${joined}${added}.</span></p>
      ${t.check ? `<p class="small">${esc(termCheckSentence(t.name, t.check.words, t.check))}</p>` : ''}
      ${groups}${meanings}
      <h5>Concordance lines</h5>
      ${t.lines.length ? quotesHtml(t.lines, `word-${i}`) : '<p class="small">No lines chosen yet. In the word’s concordance, press <b>Use as quote</b> on a line.</p>'}</section>`;
  }).join('');
}
