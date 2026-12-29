// Expert review Q10 (8 Dec 2026): in quantitative content analysis the
// Report step opens with the results as a thesis prints them: one
// frequency table per variable, for all questions or one; each answer is
// counted once (Neuendorf 2017, ch. 8; Riffe, Lacy, Watson and Fico
// 2019, ch. 9). Each table has the value number, n and % of the answers
// with a value, a total, and the answers with no value outside the %
// (APA 7 table form). Tables by group and the tests stay on the step that
// counts by group (one way per job).
import { esc } from './dom.js';
import { ownHtml } from './shownText.js';
import { isReadForCoding } from '../core/readForCoding.js';
import { measures, crossTab, appliesTo } from '../core/variables.js';
import { questionsOf, questionOf, questionPickHtml } from './coding/variablesView.js';

const percent = (n, total) => (total ? ((100 * n) / total).toFixed(1) : '');
// What a percentage is out of stands with it (plan 5, week 5: one coded
// answer read as 50 % of the file).
const percentHead = (total) => (total ? `% of ${total.toLocaleString('en-GB')}` : '%');
const overNote = (what) => `<span class="small overNote">An answer can have more than one ${what}, so the % add to more than 100.</span>`;

function tableHtml(ws, measure, tab, question) {
  const total = tab.totals[0];
  const rows = tab.rows.map((r) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${ownHtml(ws, r.label)}</th><td>${r.counts[0]}</td><td>${percent(r.counts[0], total)}</td></tr>`).join('');
  // Plan 4, week 3 (quant teacher, two rounds): where an answer has more
  // than one value of a variable, the shares add to more than 100 %; said
  // under the table (Neuendorf 2017: multiple-response variables).
  const sum = tab.rows.reduce((n, r) => n + r.counts[0], 0);
  // Re-measure: said in the caption, where it is seen before the shares.
  const over = !measure.yesNo && total && sum > total ? overNote('value') : '';
  const empty = tab.noValue?.[0] ? `<tr class="noValueRow"><th scope="row">No value <span class="small">(not in the %)</span></th><td>${tab.noValue[0]}</td><td></td></tr>` : '';
  const caption = `${ownHtml(ws, measure.name)}${measure.yesNo ? ' (code, present or absent)' : measure.ordinal ? ' (ordinal, lowest first)' : ' (nominal)'}${question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : ''}`;
  // The rows are the person's values and their counts, read by position
  // (data-own, screenLoad; week 3: the Report's tables at real size).
  return `<table class="freqTable"><caption>${caption}${over}</caption>
    <thead><tr><th scope="col">${measure.yesNo ? 'Code' : 'Value'}</th><th scope="col">n</th><th scope="col">${percentHead(total)}</th></tr></thead>
    <tbody data-own>${rows}</tbody><tfoot><tr><th scope="row">${measure.yesNo ? 'Coded answers' : 'Total'}</th><td>${total}</td><td>${over ? '' : total ? '100.0' : ''}</td></tr>${empty}</tfoot></table>`;
}

// Plan 4, week 3 (real size: 60 one-code tables, 11 screens): codes that
// are present or absent go in one table, a row per code with the answers
// that have it, as a thesis prints binary codes (Neuendorf 2017, ch. 8).
// The total is the coded answers, the same for every row.
function codesTableHtml(ws, list, tabs, question) {
  const total = tabs[0]?.totals[0] ?? 0;
  const rows = list.map((m, k) => {
    const n = tabs[k].rows[0].counts[0];
    return `<tr><th scope="row">${ownHtml(ws, m.name)}</th><td>${n}</td><td>${percent(n, total)}</td></tr>`;
  }).join('');
  const sum = list.reduce((n, m, k) => n + tabs[k].rows[0].counts[0], 0);
  const caption = `Codes, present or absent${question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : ''}${sum > total ? overNote('code') : ''}`;
  return `<table class="freqTable"><caption>${caption}</caption>
    <thead><tr><th scope="col">Code</th><th scope="col">n</th><th scope="col">${percentHead(total)}</th></tr></thead>
    <tbody data-own>${rows}</tbody><tfoot><tr><th scope="row">Coded answers</th><td>${total}</td><td></td></tr></tfoot></table>`;
}

export function frequencyTablesHtml(ws) {
  const list = measures(ws.project);
  if (!list.length) return '<p class="small">Each variable’s table of values shows here once the codebook has variables.</p>';
  const questions = questionsOf(ws);
  const question = questionOf(ws);
  const isRead = (id) => isReadForCoding(ws.project, id);
  const everyone = [{ students: [...new Set(ws.answers.map((a) => a.personId))], values: ['All'] }];
  const ask = questionPickHtml(ws, questions, question);
  const note = question === null && questions.length > 1 ? '<p class="small">Counted in answers, across all questions. Choose a question to count only its answers.</p>' : '';
  // Design round 59: a variable's table only for the questions it applies to.
  const shown = list.filter((m) => question === null || appliesTo(m, question));
  const tabOf = (m) => crossTab(ws.project, m, { answers: ws.answers, groups: everyone, isRead, question });
  const variables = shown.filter((m) => !m.yesNo).map((m) => tableHtml(ws, m, tabOf(m), question)).join('');
  const codes = shown.filter((m) => m.yesNo);
  const codesTable = codes.length ? codesTableHtml(ws, codes, codes.map(tabOf), question) : '';
  return `${ask}${note}<div class="freqTables">${variables}${codesTable}</div>`;
}
