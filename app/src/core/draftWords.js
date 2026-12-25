// Plan 8, part 1: the parts of the methods section draft where one sentence
// served a whole family of methods and was untrue for some of its kinds
// (five simulated teachers, 15 kinds). Kept apart from methodDraft.js, which
// puts the draft together.
import { groupWords, levelName } from './methods.js';
import { placesAccounts } from './accounts.js';
import { lookedAt } from './coders.js';
import { routeOf } from './route.js';
import { guidelineDecision } from './revision.js';

const number = (n) => n.toLocaleString('en-GB');
const plural = (word) => (/y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`);
const counted = (n, one, many = plural(one)) => `${number(n)} ${n === 1 ? one : many}`;

export const hasStep = (project, tool) => Boolean(project.method) && routeOf(project).some((step) => step.tool === tool);

// Kinds with a name of their own, which is not a variant of the family they
// are listed under: Malterud (2012) presents a strategy of her own, Tjora
// (2021) an alternative to grounded theory, and Mayring (2014) calls it
// deductive category assignment ("directed" is Hsieh and Shannon's word).
// Fereday and Muir-Cochrane's words are those of their title.
const OWN_NAME = {
  'qca/malterud': 'systematic text condensation (Malterud 2012)',
  'gt/tjora': 'stepwise-deductive induction (Tjora 2021)',
  'hyb/fereday': 'a hybrid approach of inductive and deductive coding and theme development (Fereday and Muir-Cochrane 2006)',
  'dca/mayringDeductive': 'qualitative content analysis with deductive category assignment (Mayring 2014)',
};
export const ownNameOf = (method) => OWN_NAME[`${method?.id}/${method?.kind}`] ?? null;

// Where each kind of grounded theory writes of a category's properties.
const PROPERTIES_FROM = { straussian: 'Strauss and Corbin 1990', classic: 'Glaser 1978; the ranges, Strauss and Corbin 1990', constructivist: 'Charmaz 2014' };
export const propertySource = (method) => PROPERTIES_FROM[method?.kind] ?? null;

// "3 main categories with 13 subcategories under them", or "5 themes" where
// there is one level or the levels share a name.
export function groupsInWords(project) {
  const book = project.categories;
  const { one, many } = groupWords(project.method);
  const all = book.categories;
  const height = Math.max(1, ...book.top.map((c) => book.heightOf(c)));
  const names = Array.from({ length: height }, (_, depth) => levelName(project.method, height, depth));
  if (height < 2 || new Set(names).size < height) return counted(all.length, one, many);
  const [top, ...below] = names.map((name, depth) => counted(all.filter((c) => book.depthOf(c) === depth).length, name));
  return `${top} with ${below.join(' and ')} under them`;
}

// Whole accounts placed in categories, where nothing is coded (Åkerlind), or
// '' for every other kind.
export function accountsPlaced(project, students) {
  const placed = placesAccounts(project.method) ? project.placedStudents().size : 0;
  if (!placed) return '';
  const left = Math.max(0, students - placed);
  // The categories describe the group: an account's place is a working aid.
  return `I read each student’s answers together, as one account, and placed ${number(placed)} of ${counted(students, 'account')} in ${counted(project.categories.categories.length, 'category of description', 'categories of description')}${left ? `; ${number(left)} ${left === 1 ? 'was' : 'were'} not placed` : ''}. The placing was a working aid: the categories describe ways of seeing in the group, not types of student. [Say how the categories changed as you reread the accounts${left ? ', and why some were not placed' : ''} (Åkerlind 2005).]`;
}

// The answers nobody has opened for coding, said wherever the draft counts
// the coded ones (round 27: 299 answers were left out in silence).
const notOpened = (project, facts) => Math.max(0, (facts.answers ?? 0) - lookedAt(project).length);
export function notOpenedLine(project, facts) {
  const left = notOpened(project, facts);
  return left ? ` ${counted(left, 'answer')} ${left === 1 ? 'is' : 'are'} not opened for coding yet.` : '';
}

// Mayring 2014, steps D5 and D6.1: what the researcher answered below the
// coding guideline when it was revised.
function afterTrialCoding(project) {
  const decision = guidelineDecision(project);
  if (!decision) return '. [Say what you changed after the trial coding, and whether you then coded all the answers again from the beginning, as Mayring (2014) asks when the changes make earlier codings wrong.]';
  const revised = '; the coding guideline was then revised. [Say what you changed, and why.]';
  if (decision.kept) return `${revised} The changes did not make earlier codings wrong, so these were kept, and the coding went on with the remaining answers (Mayring 2014).`;
  const { ids, left } = decision;
  return `${revised} The changes made earlier codings wrong, so the ${counted(ids.length, 'answer')} opened for coding by then ${ids.length === 1 ? 'was' : 'were'} listed to go through again from the beginning (Mayring 2014); ${left ? `${number(left)} of them ${left === 1 ? 'has' : 'have'} not been gone through` : 'this was done'}.`;
}

// How the coding went on after the first sample, where the method has a rule
// for it: Mayring codes everything again with the revised guideline, Glaser
// codes only for the core category, Strauss and Corbin choose what comes next.
export function afterSample(project, first, tries, facts) {
  if (!first.done) return '; the remaining answers are not coded yet.';
  if (project.method?.kind === 'mayringDeductive') return afterTrialCoding(project);
  if (hasStep(project, 'selectiveCoding') && project.relations.core && project.relations.related.length) return '.';
  const after = notOpened(project, facts) ? '; I then went on with the remaining answers.' : `; the remaining answers were then coded with ${tries ? 'it' : 'them'}.`;
  return project.method?.kind === 'straussian' ? `${after} [Say which answers you chose to code next, and why (theoretical sampling).]` : after;
}

// Whether the groups (such as study programme) were hidden, and shown where.
export function groupsHiddenLine(project, names) {
  const one = names.length === 1;
  const during = placesAccounts(project.method) ? 'while the accounts were placed' : 'while coding (blind coding)';
  return `The students' ${names.join(' and ').toLowerCase()} ${one ? 'was' : 'were'} hidden ${during}${hasStep(project, 'compare') ? ' and shown when comparing groups' : ''}.`;
}
