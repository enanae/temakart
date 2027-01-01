// How a code came on an answer without the answer being opened: the person
// applied it in a list of answers, or a machine-assisted run applied it.
// "Applied from a suggestion" said this of codes people had pressed themselves,
// and they read it as work the computer had done (29 Dec 2026).
const LIST = 'in a list of answers';
const COMPUTER = 'by the computer';

export const appliedWhere = (ws, id, code) => (ws.project.computerApplied(id, code) ? COMPUTER : LIST);

// "4 coded in a list of answers and 8 by the computer", after "of which"
export function appliedCounts(ws, code, ids) {
  const byComputer = ids.filter((id) => ws.project.computerApplied(id, code)).length;
  const inList = ids.length - byComputer;
  return [inList && `${inList} coded ${LIST}`, byComputer && `${byComputer}${inList ? '' : ' coded'} ${COMPUTER}`].filter(Boolean).join(' and ');
}

export const appliedPlaces = (ws, code, ids) => [...new Set(ids.map((id) => appliedWhere(ws, id, code)))].sort().reverse().join(' or ');
