// Expert review Q10 (8 Dec 2026): in quantitative content analysis the
// Report step opens with the results as a thesis prints them: one
// frequency table per variable, for one question at a time so each answer
// is counted once (Neuendorf 2017, ch. 8; Riffe, Lacy, Watson and Fico
// 2019, ch. 9). Each table has the value number, n and % of the answers
// with a value, a total, and the answers with no value outside the %
// (APA 7 table form). Tables by group and the tests stay on the step that
// counts by group (one way per job).
import { esc } from './dom.js';
import { measures, crossTab, appliesTo } from '../core/variables.js';
import { questionsOf, questionOf, ALL } from './coding/variablesView.js';

const percent = (n, total) => (total ? ((100 * n) / total).toFixed(1) : '');

function tableHtml(ws, measure, tab, question) {
  const total = tab.totals[0];
  const rows = tab.rows.map((r) => `<tr><th scope="row">${measure.yesNo ? '' : `<span class="valueNo">${r.number}</span> `}${esc(r.label)}</th><td>${r.counts[0]}</td><td>${percent(r.counts[0], total)}</td></tr>`).join('');
  const empty = tab.noValue?.[0] ? `<tr class="noValueRow"><th scope="row">No value <span class="small">(not in the %)</span></th><td>${tab.noValue[0]}</td><td></td></tr>` : '';
  const caption = `${esc(measure.name)}${measure.yesNo ? ' (code, present or absent)' : measure.ordinal ? ' (ordinal, lowest first)' : ' (nominal)'}${question !== null ? ` · ${esc(ws.corpus.questionName(question) || String(question))}` : ''}`;
  return `<table class="freqTable"><caption>${caption}</caption>
    <thead><tr><th scope="col">${measure.yesNo ? 'Code' : 'Value'}</th><th scope="col">n</th><th scope="col">%</th></tr></thead>
    <tbody>${rows}</tbody><tfoot><tr><th scope="row">${measure.yesNo ? 'Answers read' : 'Total'}</th><td>${total}</td><td>${total ? '100.0' : ''}</td></tr>${empty}</tfoot></table>`;
}

export function frequencyTablesHtml(ws) {
  const list = measures(ws.project);
  if (!list.length) return '<p class="small">Each variable’s table of values shows here once the codebook has variables.</p>';
  const questions = questionsOf(ws);
  const question = questionOf(ws);
  const isRead = (id) => ws.project.readAnswers?.has(id) || ws.project.codes.codesOf(id).length > 0;
  const everyone = [{ students: [...new Set(ws.answers.map((a) => a.personId))], values: ['All'] }];
  const ask = questions.length > 1 ? `<div class="seg" role="group" data-arrows aria-label="Question"><button class="${question === null ? 'on' : ''}" aria-pressed="${question === null}" data-question="${ALL}" data-focus="question-all">All questions</button>${questions.map((q) => {
    const on = String(q) === String(question);
    return `<button class="${on ? 'on' : ''}" aria-pressed="${on}" data-question="${esc(String(q))}" data-focus="question-${esc(String(q))}">${esc(ws.corpus.questionName(q) || String(q))}</button>`;
  }).join('')}</div>` : '';
  const note = question === null && questions.length > 1 ? '<p class="small warn">Across all questions a student can count in more than one row: choose one question for the tables you report.</p>' : '';
  // Design round 59: a variable's table only for the questions it applies to.
  const tables = list.filter((m) => question === null || appliesTo(m, question)).map((m) => tableHtml(ws, m, crossTab(ws.project, m, { answers: ws.answers, groups: everyone, isRead, question }), question)).join('');
  return `${ask}${note}<div class="freqTables">${tables}</div>`;
}
