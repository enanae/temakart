// What the background columns say together, on the card in De-identify and in
// the check before saving a file (backlog 32.1 and 32.3, 29 Dec 2026; six
// sketches walked with 19 simulated users). The columns are left out for the
// students in small groups unless the person says otherwise, so a person in a
// hurry does not save them by oversight. Both places say so and have the same
// button. The bars stand on one scale, so what each column would change is seen
// before pressing (position on a common scale, Cleveland and McGill 1984).
import { $$, esc } from './dom.js';
import { plural } from './plural.js';
import { smallGroupsShown, togetherOf } from './besideAnswers.js';
import { listedNames } from '../core/columnsTogether.js';
import { FEW_STUDENTS } from '../core/besideAnswers.js';

const barHtml = (n, of) => `<span class="smallBar" aria-hidden="true"><i style="width:${(100 * n) / of}%"></i></span>`;

const buttonHtml = (isShown) => `<button class="btn small ${isShown ? 'away' : 'show'}" data-small-groups="${isShown ? 'leave' : 'show'}" data-focus="smallGroups">${isShown ? 'Leave the columns out for these students' : 'Show the columns for these students too'}</button>`;

const aloneWords = ({ alone }) => (alone ? ` ${alone} of them ${alone === 1 ? 'is' : 'are'} alone in the group.` : '');

const sameValues = (names) => `the same ${names.length === 1 ? 'value' : 'values'}`;

const WORDS_SHOW_TOO = 'The words of a quote can still show who it is.';

// Once no small group is left: the count does not go without a word, since
// people looked for it again when asked what the file shows.
const largeGroupsHtml = ({ names, fewest }) => (names.length && fewest >= FEW_STUDENTS ? `<div class="smallGroups"><p>A reader of a quote can read <span data-own>${esc(listedNames(names))}</span>. At least five students have ${sameValues(names)}. ${WORDS_SHOW_TOO}</p></div>` : '');

// In De-identify: how many students, and what stands beside their quotes.
export function smallGroupsHtml(ws, together) {
  if (!together.small) return largeGroupsHtml(together);
  const isShown = smallGroupsShown(ws);
  const columns = esc(listedNames(together.names));
  return `<div class="smallGroups"><p><b>${together.small} of ${together.total} students can be recognised more easily:</b> fewer than five have the same <span data-own>${columns}</span>.${aloneWords(together)}</p>
    ${barHtml(together.small, together.total)}
    <p class="small">${isShown ? 'The columns stand beside their quotes too.' : 'The columns are left out beside their quotes, in the report and in the files you save from it.'} ${WORDS_SHOW_TOO}</p>
    <div class="nav">${buttonHtml(isShown)}</div></div>`;
}

// Under a column: what replacing it would change.
export function effectHtml(together, name) {
  if (!together.without.has(name)) return '';
  const left = together.without.get(name);
  return `<p class="small smallEffect">${barHtml(left, together.total)}<span>If you replace this column, ${left ? `${plural(left, 'student')} ${left === 1 ? 'is' : 'are'}` : 'no student is'} left in such a group.</span></p>`;
}

// One column stands beside a student, several stand there.
const standing = (names, shown) => {
  const isOne = names.length === 1;
  if (shown) return isOne ? 'stands beside' : 'stand beside';
  return isOne ? 'is left out for' : 'are left out for';
};

// In the check before saving: the students this file is about. small: from
// checkOf, or null.
export function smallGroupsInFileHtml(small) {
  if (!small) return '';
  const { names, students, of, shown } = small;
  return `<div class="smallGroups"><p class="small"><b>${esc(listedNames(names))} ${standing(names, shown)} ${students} of ${plural(of, 'student')} in this file.</b> Fewer than five students have ${sameValues(names)}.</p>
    <div class="nav">${buttonHtml(shown)}</div></div>`;
}

// done(said): draws the place again, with the focus on the same button.
export function wireSmallGroups(body, ws, done) {
  for (const button of $$('[data-small-groups]', body)) {
    button.onclick = () => {
      const show = button.dataset.smallGroups === 'show';
      if (show) ws.project.showSmallGroups(togetherOf(ws));
      else ws.project.leaveOutSmallGroups();
      done(show ? 'The columns show for every student, in the report and in the files you save from it.' : 'The columns are left out for the students in small groups.');
    };
  }
}
