// What stands beside the answers in the file that is open, as the screens and
// the saved files ask for it. On the researcher's own screens the groups keep
// their real values, so that comparing means something (8 of 11 simulated
// users with a view); the report and the files show what a reader gets. An id
// that names the student is shown nowhere.
import { esc } from './dom.js';
import { LEFT_OUT, columnsTogether, groupTexts, groupsToLeaveOut, isShownAnyway, smallWithout } from '../core/columnsTogether.js';
import { answersForReaders, columnsBeside, columnsToCheck, idsNameStudents } from '../core/besideAnswers.js';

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
    kept = { key, all: columnsBeside(units, names), columns: columnsToCheck(units, names), idsNamed: idsNameStudents(units) };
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

// What the columns say together, as a reader can read them now, and how many
// students would be left in small groups without each column. Worked out again
// only when a decision changes.
const together = new WeakMap();
export function togetherOf(ws) {
  const names = groupNamesOf(ws);
  const columns = forReaders(ws);
  const key = JSON.stringify([names, columns]);
  const kept = together.get(ws.corpus);
  if (kept?.key === key) return kept.found;
  const { units } = ws.corpus;
  const found = columnsTogether(units, names, columns);
  found.without = new Map(found.small ? found.names.map((name) => [name, smallWithout(units, names, columns, name)]) : []);
  together.set(ws.corpus, { key, found });
  return found;
}
// The columns on the card in De-identify: those to decide on, those that make
// small groups together, and those already replaced for that reason. Those to
// decide on come first.
export function columnsOnCard(ws) {
  const asked = new Set(columnsOf(ws).map(({ name }) => name));
  const { without } = togetherOf(ws);
  const others = besideOf(ws).all.filter(({ name }) => !asked.has(name) && (without.has(name) || ws.project.deid.columns.isChecked(name)));
  return [...columnsOf(ws), ...others];
}

export const smallGroupsShown = (ws) => isShownAnyway(ws.project.report.shownTogether, togetherOf(ws));

// The groups the report and the files leave out, as groupKeyOf writes them.
// answers: as in the data file.
export function leftOutGroups(ws, answers) {
  const found = togetherOf(ws);
  if (!found.small || smallGroupsShown(ws)) return new Set();
  return groupsToLeaveOut(answers, answersShown(ws, answers), groupNamesOf(ws), found, ws.project.report.smallGroups);
}

// The groups under a quote in the report: ["Studiested: [group 1]"], as HTML.
export function groupsBeside(ws, answer) {
  const columns = forReaders(ws);
  const isLeftOut = leftOutGroups(ws, [answer]).size > 0;
  return groupTexts(groupNamesOf(ws).map((name) => [name, isLeftOut ? LEFT_OUT : columns.shown(name, answer.background?.[name]) || '(none)'])).map(esc);
}
