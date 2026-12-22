// Plan 5, week 4: things a method's source asks for that a project can lack
// without any step looking unfinished. Each is said in the same words where
// the step is left (once, ui/leaveStep.js) and in the report's line of what
// the results rest on (ui/reportState.js), so the report never forgets what
// the step knew. Nothing is blocked.
import { agreementRule, AGREEMENT } from './kindRules.js';
import { reliabilitySampleSize } from './hypotheses.js';
import { subjectsOf } from './memos.js';

const MOST_NAMED = 4; // more categories than this are counted, not named
const listed = (names) => names.map((name) => `“${name}”`).join(', ');
const isKind = ({ method }, id, kind) => method?.id === id && method.kind === kind;
const hasCodes = (project) => project.codes.byAnswer.size > 0;

// Mayring (2014): the criterion and the categories are revised after 10 to
// 50 % of the material. Not said while the first sample is still coded.
function unrevised(project) {
  if (!isKind(project, 'qca', 'mayringInductive') || project.activeSample || !hasCodes(project)) return false;
  return project.selectionState === 'revise' || (project.selectionState === null && project.round === 1);
}

// Two codings that are not compared have no agreement to report.
const untested = (project) => agreementRule(project.method).use === AGREEMENT.ON && !project.coders.partner;

// The reliability sample against the least size for the file (Lacy and Riffe
// 1996), or null when it is large enough or not drawn. total: the answers it
// is drawn from.
export function smallSample(project, total) {
  const size = project.coders.sample?.ids.length;
  const least = reliabilitySampleSize(total);
  return size && size < least && agreementRule(project.method).use === AGREEMENT.ON ? { size, least } : null;
}

const WRITES_MEMOS = ['constructivist', 'straussian', 'classic'];

// Grounded theory's categories that no memo is about, and none is sorted to.
export function categoriesWithoutMemo(project) {
  if (project.method?.id !== 'gt' || !WRITES_MEMOS.includes(project.method.kind)) return [];
  const book = project.categories;
  const { memos } = project.memos;
  const about = (category) => memos.some((memo) => subjectsOf(memo).some((s) => s.kind === 'category' && s.ref === category.id) || project.relations.pileOf(memo, book) === category.id);
  return book.categories.filter((category) => !about(category)).map((category) => category.name);
}

const noLatentTheme = (project) => isKind(project, 'qca', 'graneheim') && project.categories.top.length > 0 && !project.findings.themes.length;

// What leaving a step with one of these unmet says: { words, says, go }.
const ON_LEAVING = [
  {
    tools: ['codeCards', 'readCode'],
    unmet: unrevised,
    words: 'The selection criterion and the categories are not revised yet.',
    says: 'Mayring 2014: both are revised after 10 to 50 % of the material.',
    go: 'Go on without revising',
  },
  {
    tools: ['intercoder'],
    unmet: untested,
    words: 'Agreement between two codings is not tested yet.',
    says: 'Krippendorff 2019: data are shown to be reliable before conclusions are drawn from them.',
    go: 'Go on without it',
  },
  {
    tools: ['categories'],
    unmet: noLatentTheme,
    words: 'You have categories, but no theme yet.',
    says: 'Graneheim and Lundman 2004: a theme links the categories by their underlying meaning. Name one under Themes (latent).',
    go: 'Go on without a theme',
  },
];

export function unmetOnLeaving(project, tool) {
  return ON_LEAVING.find((check) => check.tools.includes(tool) && check.unmet(project)) ?? null;
}

// The same, as facts for the report. total: the answers in the file.
export function unmetInReport(project, total) {
  const bare = categoriesWithoutMemo(project);
  const small = smallSample(project, total);
  return [
    unrevised(project) && 'selection criterion and categories not revised after a first part of the answers',
    small && `reliability sample of ${small.size} answers, under the least of ${small.least} for this file`,
    bare.length > 0 && (bare.length === project.categories.categories.length ? 'no category has a memo' : bare.length > MOST_NAMED ? `${bare.length} categories without a memo` : `without a memo: ${listed(bare)}`),
  ].filter(Boolean);
}
