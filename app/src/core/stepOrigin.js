// Plan 5, week 4: whose step is it, the method's or temakart's? Teachers
// asked for this before letting students use the app (three methods, week 3).
// The list of steps marks the ones temakart adds, and each of those says so
// in words with why it is there. A step the person switched on is their own
// choice and carries no mark. Report carries none either: every method ends
// in one, whatever its authors call it (four of five method experts).
import { presetFor } from './methods.js';

// tool -> the methods ("id" or "id/kind") whose authors have this step
// themselves. Every other method gets the step from temakart.
const METHODS_OWN = {
  deidentify: [],
  // Counting per group is what a priori and emergent coding end in
  // (Neuendorf 2017). Gale, Nelson, Fereday and Muir-Cochrane, and
  // Timmermans and Tavory compare inside other steps.
  compare: ['quant'],
};

// tool -> the only methods where temakart, not the method, adds the step.
const ADDED_IN = {
  intercoder: ['dca/hsiehShannon'],
  noCodeFits: ['dca/mayringDeductive'],
  negativeCases: ['dca/hsiehShannon', 'dca/mayringDeductive'],
  outliers: ['abd/timmermans'],
  growTheme: ['ta/codebook', 'ta/reliability'],
};

const WHY = {
  deidentify: 'to replace names and other identifying words before you quote them',
  compare: 'to compare what groups of students said',
  intercoder: 'to check your coding with a second coder',
  noCodeFits: 'to find gaps in your codebook',
  negativeCases: 'to look for answers that do not fit your codes',
  growTheme: 'to find answers you may have missed',
  outliers: 'to find answers unlike the others',
};

const names = (list, { id, kind }) => list.includes(id) || list.includes(`${id}/${kind}`);

const isAdded = (method, tool) => {
  if (METHODS_OWN[tool]) return !names(METHODS_OWN[tool], method);
  return names(ADDED_IN[tool] ?? [], method);
};

const inAddedMethod = (method, tool) => (method.added ?? []).some(([id, kind]) => presetFor(id, kind).steps.some(([, t]) => t === tool));

// Why temakart adds this step to the method ({ id, kind, tools, added }), as
// the end of a sentence, or null when the step is the method's own or the
// person's choice.
export function whyAdded(method, tool) {
  if (!method || !isAdded(method, tool)) return null;
  const ownChoice = tool !== 'deidentify' && (method.id === 'own' || method.tools?.[tool] === true || inAddedMethod(method, tool));
  return ownChoice ? null : WHY[tool];
}
