// Which of a method's own steps can be left out (backlog 29.1, 29 Dec 2026).
// The list of steps said Optional only where temakart adds a step, so a
// student could not tell a step not done yet from one not needed. Only what a
// source was read to say stands here; a step with no entry says nothing about
// it, as an author must never be credited with a guess.
import { presetFor } from './methods.js';
import { whyAdded } from './stepOrigin.js';

const at = (table, tool, { id, kind }) => table[tool]?.[`${id}/${kind}`] ?? table[tool]?.[id] ?? '';

// Steps the source itself lets the researcher leave out, in its own terms.
// Mayring 2014, p. 83 (I6.1): main categories "if useful for answering the
// research question". His deductive steps say "if possible" (p. 97), which
// asks for a try, so that one is not optional.
const OPTIONAL_IN = {
  categories: { 'qca/mayringInductive': 'Optional. Mayring 2014: if useful for your research question.' },
};

export const whyOptional = (method, tool) => (method ? at(OPTIONAL_IN, tool, method) : '');

// What the source says about doing the step, for a person about to leave it
// with nothing done.
const MAYRING_CHECK = 'Mayring 2014 asks for this check, on part of the answers at least. You can code them a second time yourself, under On my own.'; // p. 111-114
const SAYS = {
  intercoder: {
    'qca/mayringInductive': MAYRING_CHECK,
    'dca/mayringDeductive': MAYRING_CHECK,
    'hyb/fereday': 'Fereday and Muir-Cochrane 2006: testing the codes is an essential step.',
  },
  categories: { 'dca/mayringDeductive': 'Mayring 2014: group the categories into main categories if possible.' },
  // Gale et al. 2013, stage 3: in purely deductive studies coding may not be
  // strictly necessary, but open coding of a few transcripts helps.
  preliminaryCoding: { fw: 'Gale et al. 2013: if your codes are set in advance you may not need this step, but coding a few answers openly still helps.' },
  negativeCases: { 'gt/computational': 'Nelson 2020: this step is an essential check on the first two.' },
  relate: { 'ta/reflexive': 'Braun and Clarke 2006: you move on from reviewing the themes once the thematic map works.' },
};

export const sourceOnStep = (method, tool) => (method ? at(SAYS, tool, method) : '');

// Steps of the method that the person switched off in the Method panel.
export function stepsSwitchedOff({ method }) {
  if (!method) return [];
  return presetFor(method.id, method.kind).steps
    .filter(([, tool]) => method.tools?.[tool] === false && !whyAdded(method, tool) && !whyOptional(method, tool))
    .map(([label]) => label);
}
