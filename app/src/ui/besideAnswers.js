// What stands beside the answers in the file that is open, as the screens and
// the saved files ask for it. On the researcher's own screens the groups keep
// their real values, so that comparing means something (8 of 11 simulated
// users with a view); the report and the files show what a reader gets. An id
// that names the student is shown nowhere.
import { esc } from './dom.js';
import { answersForReaders, columnsToCheck, idsNameStudents } from '../core/besideAnswers.js';

// The background columns named beside a quote.
export const groupNamesOf = (ws) => ws.hidden ?? ws.shown ?? [];

// Worked out once for a file and the columns chosen in it.
const known = new WeakMap();
function besideOf(ws) {
  const names = groupNamesOf(ws);
  const key = names.join('\n');
  let kept = known.get(ws.corpus);
  if (kept?.key !== key) {
    const { units } = ws.corpus;
    kept = { key, columns: columnsToCheck(units, names), idsNamed: idsNameStudents(units) };
    known.set(ws.corpus, kept);
  }
  return kept;
}

export const columnsOf = (ws) => besideOf(ws).columns;
export const idsNamed = (ws) => besideOf(ws).idsNamed;
export const columnsLeft = (ws) => columnsOf(ws).filter(({ name }) => !ws.project.deid.columns.isChecked(name));

// The id from the data file, where it may be shown, or null.
export const shownId = (ws, personId) => (idsNamed(ws) ? null : String(personId));

const forReaders = (ws) => ws.project.deid.columns.withUncheckedCovered(columnsOf(ws));
export const answersShown = (ws, answers) => answersForReaders(answers, forReaders(ws));

// The groups under a quote in the report: ["Studiested: [group 1]"], as HTML.
export function groupsBeside(ws, answer) {
  const columns = forReaders(ws);
  return groupNamesOf(ws).map((name) => `${esc(name)}: ${esc(columns.shown(name, answer.background?.[name]) || '(none)')}`);
}
