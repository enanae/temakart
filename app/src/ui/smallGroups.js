// What the background columns say together, on the card in De-identify and in
// the check before saving a file (backlog 32.1 and 32.3, 29 Dec 2026). The
// columns are left out for the students in small groups unless the person says
// otherwise, so a person in a hurry does not save them by oversight. Both
// places have the same tick, and beside it stands the very line a reader gets,
// which changes with the tick: it took the place of sentences about what is
// shown (30 Dec 2026; explorable explanation, Victor 2011). The bars stand on
// one scale, and black means the same in all of them: students in groups of
// fewer than five (Cleveland and McGill 1984).
import { $, esc } from './dom.js';
import { plural } from './plural.js';
import { groupsBeside, shownId, smallGroupsShown, togetherOf } from './besideAnswers.js';
import { studentLine } from './quoteSource.js';
import { listedNames } from '../core/columnsTogether.js';
import { FEW_STUDENTS } from '../core/besideAnswers.js';

const barHtml = (n, of) => `<span class="smallBar" aria-hidden="true"><i style="width:${(100 * n) / of}%"></i></span>`;

// what: which columns, for whom (HTML).
const tickHtml = ({ isLeftOut, what }) => `<label class="toggle"><input type="checkbox" switch data-small-groups data-focus="smallGroups"${isLeftOut ? ' checked' : ''}><span>Leave out ${what}</span></label>`;
const namesHtml = (names) => `<span data-own>${esc(listedNames(names))}</span>`;

const WORDS_SHOW_TOO = 'The words of a quote can still show who it is.';

// What stands under a quote by this student.
const readerLineHtml = (ws, label, unit) => `<p class="small readerLine">${label}: <span data-own>${[studentLine(ws.numbers.get(unit.personId), shownId(ws, unit.personId)), ...groupsBeside(ws, unit)].join(' · ')}</span></p>`;

// With no small group the count does not go without a word, since people
// looked for it again when asked what the file shows.
function noSmallGroupsHtml(ws, { names, fewest }) {
  const [first] = ws.corpus.units;
  const isCounted = names.length > 0 && fewest >= FEW_STUDENTS;
  return `${readerLineHtml(ws, 'Under a quote in the report', first)}${isCounted ? `<p class="small">At least five students have the same ${names.length === 1 ? 'value' : 'values'}. ${WORDS_SHOW_TOO}</p>` : ''}`;
}

// In De-identify: how many students, and what stands beside their quotes.
export function smallGroupsHtml(ws, together) {
  if (!together.small) return noSmallGroupsHtml(ws, together);
  const { small, alone, total, names } = together;
  return `<div class="smallGroups"><p>${barHtml(small, total)} <b>${small} of ${total} students:</b> fewer than five have the same ${namesHtml(names)}${alone ? `, and ${alone} ${alone === 1 ? 'is' : 'are'} alone` : ''}.</p>
    ${tickHtml({ isLeftOut: !smallGroupsShown(ws), what: 'the columns for these students, in the report and in the files you save from it' })}
    ${readerLineHtml(ws, 'Under their quotes', ws.corpus.units.find(together.isSmall))}
    <p class="small">${WORDS_SHOW_TOO}</p></div>`;
}

// Beside the button that replaces a column: what pressing it would change.
export function effectHtml(together, name) {
  if (!together.without.has(name)) return '';
  const left = together.without.get(name);
  return `<span class="small smallEffect">${barHtml(left, together.total)}<span aria-hidden="true">${together.small} → ${plural(left, 'student')}</span><span class="srOnly">If you replace this column, ${left ? `${plural(left, 'student')} ${left === 1 ? 'is' : 'are'}` : 'no student is'} left in groups of fewer than five students.</span></span>`;
}

// In the check before saving: the students this file is about. small: from
// checkOf, or null.
export function smallGroupsInFileHtml(small) {
  if (!small) return '';
  const { names, students, of, shown } = small;
  return `<div class="smallGroups">${tickHtml({ isLeftOut: !shown, what: `${namesHtml(names)} for ${students} of ${plural(of, 'student')} (groups of fewer than five students)` })}</div>`;
}

// done(said): draws the place again, with the focus on the same tick.
export function wireSmallGroups(body, ws, done) {
  const tick = $('[data-small-groups]', body);
  if (!tick) return;
  tick.onchange = () => {
    if (tick.checked) ws.project.leaveOutSmallGroups();
    else ws.project.showSmallGroups(togetherOf(ws));
    done(tick.checked ? 'The columns are left out for the students in small groups.' : 'The columns show for every student, in the report and in the files you save from it.');
  };
}
