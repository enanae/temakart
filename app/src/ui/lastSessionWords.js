// Plan 6, week 3: what the last session did, in counts, for the
// project card. No code names here: the card shows before the project is opened,
// also on a shared computer.
import { plural } from './plural.js';

// "coded 206 answers and made 3 new codes", or '' when it coded nothing.
export function sessionCounts({ answersCoded, codesMade }, nouns = ['code', 'codes']) {
  const made = codesMade.length ? `made ${plural(codesMade.length, ...nouns.map((noun) => `new ${noun}`))}` : ''; // round 12: "new", so it does not read as the project's total
  const coded = answersCoded ? `coded ${plural(answersCoded, 'answer')}` : '';
  return [coded, made].filter(Boolean).join(' and ');
}
