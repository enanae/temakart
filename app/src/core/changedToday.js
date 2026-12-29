// What going back to coded answers has changed today (29 Dec 2026). Every sign
// of progress counted answers with a code, so a second code on an answer moved
// no number: half an hour of improving the coding looked like nothing done
// (Norman 2013: the gulf of evaluation). This counts the work itself, and says
// nothing about how much there is left to find, which nobody can know.

// The Read choice (project.codingPattern) that lists these answers.
export const CHANGED_TODAY = 'changedToday';

const startOfDay = (at) => new Date(at).setHours(0, 0, 0, 0);

// Coding an answer for the first time is progress, and counted as that. The
// answer is gone back to if it had a code before today, or before every answer
// had been gone through. Codes from before times were kept have none.
export function isGoingBack({ codes, codingTimes, allOpenedAt }, answerId, at) {
  const before = Math.max(startOfDay(at), allOpenedAt ?? 0);
  return codes.codesOf(answerId).some((code) => (codingTimes.at(answerId, code) ?? 0) < before);
}

// The first and the last change of that day.
export const goneBack = (earlier, at) => ({ from: earlier?.from >= startOfDay(at) ? earlier.from : at, at });

// Codes whose every answer was gone back to, and got the code then.
function codesMadeThere({ codes, codingTimes, goneBackTo }, ids) {
  const went = new Set(ids);
  const used = new Set(ids.flatMap((id) => codes.codesOf(id)));
  return [...used].filter((code) => codes.answersWith(code).every((id) => went.has(id) && codingTimes.at(id, code) >= goneBackTo[id].from));
}

// The codes added to an answer or removed from it then: { added, removed }.
function changesOn({ codes, codingChanges, goneBackTo }, id) {
  const kept = new Set(codes.codesOf(id).map((code) => code.trim().toLocaleLowerCase()));
  const changed = Object.entries(codingChanges.byAnswer[id] ?? {}).filter(([, at]) => at >= goneBackTo[id].from);
  const added = changed.filter(([code]) => kept.has(code)).length;
  return { added, removed: changed.length - added };
}

// { ids, newCodes, added, removed }: the answers gone back to, the codes made
// there, and how many codes were added and removed. null when there are none.
export function changedToday(project, now = Date.now()) {
  const since = startOfDay(now);
  const ids = Object.keys(project.goneBackTo).filter((id) => project.goneBackTo[id].at >= since);
  if (!ids.length) return null;
  const changes = ids.map((id) => changesOn(project, id));
  const sum = (what) => changes.reduce((n, change) => n + change[what], 0);
  return { ids, newCodes: codesMadeThere(project, ids), added: sum('added'), removed: sum('removed') };
}
