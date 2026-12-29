// Plan 6, week 3: what the last session did, in counts, for the
// project card. No code names here: the card shows before the project is opened,
// also on a shared computer.
import { plural } from './plural.js';

// "coded 206 answers and made 3 new codes", or '' when it coded nothing.
// "coded 3 answers and added codes to 28 answers coded before": without the
// second part, half an hour of improving read as 28 answers coded for the first
// time, beside a total that had not moved.
export function codedCounts({ answersCoded, answersAgain = 0, lastCodes = [] }, [one, many] = ['code', 'codes']) {
  const first = answersCoded - answersAgain;
  const added = answersCoded === 1 && lastCodes.length === 1 ? `a ${one}` : many;
  return [first && `coded ${plural(first, 'answer')}`, answersAgain && `added ${added} to ${plural(answersAgain, 'answer')} coded before`].filter(Boolean).join(' and ');
}

export function sessionCounts({ answersCoded, answersAgain, codesMade, lastCodes }, nouns = ['code', 'codes']) {
  const made = codesMade.length ? `made ${plural(codesMade.length, ...nouns.map((noun) => `new ${noun}`))}` : ''; // round 12: "new", so it does not read as the project's total
  return [codedCounts({ answersCoded, answersAgain, lastCodes }, nouns), made].filter(Boolean).join(answersAgain && answersAgain < answersCoded ? ', and ' : ' and ');
}
