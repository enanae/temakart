// Constants and helpers shared by Project and its method files (core/project/).
import { sameName } from '../names.js';

export const DEID = Object.freeze({ about: 'deidentify' });
export const QUOTE = 'quote';

// Entries of the method record in the audit trail (epic H6).
export const METHOD = Object.freeze({ about: 'method' });
export const leftOut = (reason) => `The method’s authors leave this out: ${reason}`;

export const HELP = Object.freeze({ WHILE: 'while', AFTER: 'after' });
export const HELP_NAMES = Object.freeze({ while: 'While I read', after: 'After I have coded' });

// One entry per student; a code already listed for the student is not added twice.
export function noteCodes(entries, answerIds, codes) {
  const key = answerIds.join('\n');
  let entry = entries.find((e) => e.answerIds.join('\n') === key);
  if (!entry) {
    entry = { answerIds: [...answerIds], codes: [] };
    entries.push(entry);
  }
  for (const code of codes) if (!entry.codes.some((c) => sameName(c, code))) entry.codes.push(code);
}

// The version of the method routes this app draws. Saved work records it,
// so a later change to a route can move a saved step to the same tool
// (core/stepMigration.js). 1: up to 6 December 2026. 2: Åkerlind's
// phenomenography reads and codes before drafting categories. 3: grounded
// theory no longer has a Codebook step (focused coding, round 1 design).
export const ROUTES_VERSION = 23;

// Step names kept in visitedSteps and workedSteps; a renamed step keeps
// its mark (design round 39: the grounded theory saturation step also
// holds theoretical sampling).
export const RENAMED_STEPS = Object.freeze({ 'Theoretical saturation': 'Theoretical sampling and saturation', 'Outliers and surprises': 'Outliers', 'Connect codes': 'Connect codes and identify themes', 'Two coders, a sample': 'Reliability before coding (pilot)',
  'Coding agenda: definition, anchor example, coding rule': 'Coding guideline: definition, anchor example, coding rule', 'Trial coding and revision': 'Trial coding, then final coding', 'Themes and counts': 'Themes',
  // Plan 8, parts 2 and 3: names that also hold for a person who works alone.
  'Second coder': 'Coding consistency', 'Two coders code a sample': 'Test the reliability of the codes', 'Test the codes with a second coder': 'Test the reliability of the codes', 'Intercoder reliability': 'Reliability before coding (pilot)',
  'Coding comparison': 'Coding consistency', 'Pilot reliability': 'Reliability before coding (pilot)', 'Final reliability': 'Reliability after coding (final)' });
// Plan 6, week 5: familiarisation is Braun and Clarke's word. Elo and Kyngäs
// (2008) make sense of the data and the whole; Graneheim and Lundman (2004)
// read all of it through for a sense of the whole.
const RENAMED_IN_KIND = Object.freeze({
  'qca/eloKyngas': { Familiarisation: 'Making sense of the data' },
  'qca/graneheim': { Familiarisation: 'Reading for a sense of the whole' },
});
export const renamedStep = (name, method = null) => RENAMED_IN_KIND[`${method?.id}/${method?.kind}`]?.[name] ?? RENAMED_STEPS[name] ?? name;

// When a judgement was made, in milliseconds (judgements keep an ISO time).
export const timeOf = (j) => (j.at ? Date.parse(j.at) || 0 : 0);
