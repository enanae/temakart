// Method variants report, item 4 (8 Dec 2026): the question a structural
// topic model answers for open survey answers ("do humanities students
// talk about this more?", Roberts and colleagues 2014) needs only the kept
// clustering or topic run counted by group. Rows are the run's clusters or
// topics, in the order Computer tools shows them, named where the person
// named them; columns the groups; each cell counts students with an answer
// in it, out of the students in that group the run covered. The computer
// formed the rows, so they are patterns to read, not findings (Nelson
// 2020); a row that changed on a rerun says so.
import { esc } from '../dom.js';
import { plural } from '../plural.js';
import { shownGroups, GROUP_KINDS } from '../../core/groupRuns.js';
import { patternsOfRun } from '../../core/patterns.js';
import { itemsFor, itemsOfQuestion } from '../computerTools/items.js';
import { stripHtml, studentWidth } from '../groupStrip.js';

const NOUN = { [GROUP_KINDS.CLUSTER]: 'cluster', [GROUP_KINDS.TOPIC]: 'topic' };

// The kept run, or null.
export const keptRun = (project) => project.computerTools?.groups ?? null;

// The view's name in the Show switch: "Clusters by group" or "Topics by group".
export const clustersViewLabel = (run) => `${NOUN[run.kind] === 'topic' ? 'Topics' : 'Clusters'} by group`;

// Rows: [{ name, named, stable, students: Set of personIds }], and the
// students the run covered.
export function clusterRows(ws, run) {
  const what = itemsOfQuestion(itemsFor(ws.corpus, ws.project, run.unit), run.question, run.left);
  const patterns = patternsOfRun(ws.project.computerTools.patterns ?? [], run);
  const noun = NOUN[run.kind];
  const covered = new Set(what.items.map((item) => item.personId));
  const rows = shownGroups(run).map((g, n) => {
    const pattern = patterns.find((p) => p.k === g.k);
    const students = new Set(g.indexes.map((i) => what.items[i]?.personId).filter(Boolean));
    return { name: pattern?.name ?? `${noun.charAt(0).toUpperCase()}${noun.slice(1)} ${n + 1}`, named: Boolean(pattern), stable: g.stable, students };
  });
  return { rows, covered, noun };
}

export function clustersView(ws, groups) {
  const run = keptRun(ws.project);
  if (!run) return '';
  const { rows, covered, noun } = clusterRows(ws, run);
  const inRun = groups.map((g) => g.students.filter((id) => covered.has(id)));
  const unit = studentWidth(Math.max(1, ...inRun.map((list) => list.length)));
  const head = `<tr><th scope="col" class="rowName"><span class="srOnly">${noun === 'topic' ? 'Topic' : 'Cluster'}</span></th>${groups.map((g, k) => `<th scope="col">${g.values.map(esc).join('<br>')}<small>${plural(inRun[k].length, 'student')}</small></th>`).join('')}</tr>`;
  const body = rows.map((row) => `<tr><th scope="row" class="rowName">${esc(row.name)}${row.stable ? '' : ' <span class="small">(changed on a rerun)</span>'}</th>${inRun.map((list) => {
    const count = list.filter((id) => row.students.has(id)).length;
    return `<td class="${count ? '' : 'z'}">${count} of ${list.length}${stripHtml({ count, read: list.length, size: list.length }, unit, '--lblue')}</td>`;
  }).join('')}</tr>`).join('');
  const scope = run.questionLabel ? ` in ${esc(run.questionLabel)}` : '';
  return `<div class="cmpTop"><div><h2>${clustersViewLabel(run)}</h2><span class="small">Students with an answer in each ${noun}${scope}, out of the students in each group</span></div></div>
    <div class="gridWrap" tabindex="0" role="region" aria-label="Students per ${noun}, by group"><table class="cmp"><caption class="srOnly">Students with an answer in each ${noun}, out of the students in each group</caption>${head}${body}</table></div>
    ${run.question === null ? `<p class="small">A student with answers in more than one ${noun} counts in each of them.</p>` : ''}
    <p class="small">The computer formed these ${noun}s: each is a pattern to read, not a finding (Nelson 2020). Code the answers to count what they mean.</p>`;
}
