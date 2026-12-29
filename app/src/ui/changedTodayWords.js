// "Today: codes added to 28 coded answers, 2 new codes": the work done by going back
// to coded answers, beside the count it does not move (core/changedToday.js).
import { plural } from './plural.js';

const change = ({ added, removed }) => (!removed ? 'added to' : !added ? 'removed from' : 'changed on');

export function changedTodayWords(ws) {
  const changed = ws.changedToday?.();
  if (!changed) return '';
  const [one, many] = ws.project.codeNoun;
  const { ids, newCodes, added, removed } = changed;
  const codes = added + removed === 1 ? `a ${one}` : many;
  const made = newCodes.length ? `, ${plural(newCodes.length, `new ${one}`, `new ${many}`)}` : '';
  return `Today: ${codes} ${change(changed)} ${plural(ids.length, 'coded answer')}${made}`;
}
