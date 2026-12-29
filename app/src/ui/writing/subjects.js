// What is written in the report step: each category or theme, and the
// findings of the kind, all with the same tool.
import { condensable } from '../../core/categoryHolds.js';
import { findingSubjects } from '../../core/findings.js';
import { wordCount } from '../../core/analysis.js';
import { mayIdentify } from '../shownText.js';

// Malterud's step 3 (Condensation): the same page shows only the
// condensates, one per code group, beside the group's coded answers.
export const condensing = (ws) => ws.routeNav?.step?.tool === 'condensation';

// Design round 55, part 2: besides its categories, a kind writes about its
// own unit (core/findings.js): the storyline, each theory's surprises, the
// matrix's interpretation, each search term's meaning. These holders are
// written with the same tool and lead the report.
export function findingHolders(ws) {
  return findingSubjects(ws.project).map((s) => ({ subject: s, holder: ws.project.findings.holder(s.id, headingOf(ws, s)) }));
}
// A search term that may identify a student stands in its heading as a name
// is written, so the heading gets the same placeholder as the text under it.
const headingOf = (ws, { name, word }) => (word && mayIdentify(ws, word) ? name.replace(`“${word}”`, `“${word[0].toUpperCase()}${word.slice(1)}”`) : name);
export const holderOf = (ws, id) => ws.project.categories.byId(id) ?? findingHolders(ws).find((f) => f.subject.id === id)?.holder ?? null;
export const subjectOf = (ws, id) => findingHolders(ws).find((f) => f.subject.id === id)?.subject ?? null;

// The theme whose evidence the side panel shows: the one last written in,
// or the first not written yet, or the first.
export function focusOf(ws) {
  const ordered = condensing(ws) ? condensable(ws.project) : [...findingHolders(ws).map((f) => f.holder), ...ws.project.categories.ordered()];
  const notWritten = ordered.find((h) => !(condensing(ws) ? String(h.condensate ?? '').trim() : wordCount(h)));
  const focused = ws.themeInWork ? holderOf(ws, ws.themeInWork) : null;
  // Condensing: a group open in the report may only hold subgroups.
  if (!focused || (condensing(ws) && !ordered.includes(focused))) ws.themeInWork = (notWritten ?? ordered[0])?.id ?? null;
  return ws.themeInWork ? holderOf(ws, ws.themeInWork) : null;
}
