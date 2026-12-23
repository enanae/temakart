// Plan 5, week 4: things a method's source asks for that a project can lack
// without any step looking unfinished. Each is said in the same words where
// the step is left (once, ui/leaveStep.js) and in the report's line of what
// the results rest on (ui/reportState.js), so the report never forgets what
// the step knew. Nothing is blocked.
import { agreementRule, AGREEMENT } from './kindRules.js';
import { reliabilitySampleSize } from './hypotheses.js';
import { subjectsOf } from './memos.js';
import { decidesOnThemes, reviewOf, THEME_REVIEW, THEME_REVIEW_NAMES } from './themeReviews.js';
import { REVISION_STATE, revisionState } from './revision.js';
import { codesEveryAnswer, isReadForCoding } from './readForCoding.js';
import { FINAL_TEST, testsFinalCoding } from './finalTest.js';

const MOST_NAMED = 4; // more categories than this are counted, not named
const listed = (names) => names.map((name) => `“${name}”`).join(', ');
const isKind = ({ method }, id, kind) => method?.id === id && method.kind === kind;
const hasCodes = (project) => project.codes.byAnswer.size > 0;

export const needsCriterion = (project) => isKind(project, 'qca', 'mayringInductive') && !project.selection?.criterion?.trim();

// Mayring (2014): the criterion and the categories are revised after 10 to
// 50 % of the material. Not said while the first sample is still coded.
function unrevised(project) {
  return !needsCriterion(project) && hasCodes(project) && [REVISION_STATE.REVISE, REVISION_STATE.DUE].includes(revisionState(project));
}

// Two codings that are not compared have no agreement to report.
const untested = (project) => agreementRule(project.method).use === AGREEMENT.ON && !project.coders.partner;

// Plan 7: the test on the final coding, where the method has one.
const finalUntested = (project) => testsFinalCoding(project.method) && !project.finalCoders.partner;
const finalDrawn = ({ finalCoders }) => Boolean(finalCoders.sample);

// The reliability sample against the least size for the file (Lacy and Riffe
// 1996), or null when it is large enough or not drawn. total: the answers it
// is drawn from.
export function smallSample(project, total) {
  const size = project.coders.sample?.ids.length;
  const least = reliabilitySampleSize(total);
  return size && size < least && agreementRule(project.method).use === AGREEMENT.ON ? { size, least } : null;
}

const MEMO_SOURCES = { constructivist: 'Charmaz 2014', straussian: 'Strauss and Corbin 1990', classic: 'Glaser 1978' };

// Whether the method writes memos on its categories throughout.
export const writesMemosOnCategories = (method) => method?.id === 'gt' && Boolean(MEMO_SOURCES[method.kind]);

// Grounded theory's categories that no memo is about, and none is sorted to.
export function categoriesWithoutMemo(project) {
  if (!writesMemosOnCategories(project.method)) return [];
  const book = project.categories;
  const { memos } = project.memos;
  const about = (category) => memos.some((memo) => subjectsOf(memo).some((s) => s.kind === 'category' && s.ref === category.id) || project.relations.pileOf(memo, book) === category.id);
  return book.categories.filter((category) => !about(category)).map((category) => category.name);
}

const noMemoOnCategories = (project) => {
  const bare = categoriesWithoutMemo(project);
  return bare.length > 0 && bare.length === project.categories.categories.length;
};

// Reflexive thematic analysis: how many themes are held against the whole
// dataset, once that is begun (before, the step itself is not started).
function themeReviewCount(project) {
  const themes = decidesOnThemes(project.method) ? project.categories.top : [];
  const reviewed = themes.filter((theme) => reviewOf(project, theme).choice).length;
  return { reviewed, left: reviewed ? themes.length - reviewed : 0, of: themes.length };
}

function unreviewedThemes(project) {
  const { reviewed, left, of } = themeReviewCount(project);
  return left ? `${reviewed} of ${of} themes reviewed against the whole dataset` : '';
}

// The changes decided on when the themes were reviewed; they are made where
// themes are made, so until then the report shows the themes as they were.
function themesToChange(project) {
  const themes = decidesOnThemes(project.method) ? project.categories.top : [];
  return themes.map((theme) => ({ theme, choice: reviewOf(project, theme).choice })).filter(({ choice }) => choice && choice !== THEME_REVIEW.KEEP);
}

function unchangedThemes(project) {
  const marked = themesToChange(project);
  return marked.length ? `still in the report as before: ${marked.map(({ theme, choice }) => `“${theme.name}” (marked ${THEME_REVIEW_NAMES[choice]})`).join(', ')}` : '';
}

// Answers nobody has opened while coding. Where every answer needs a code,
// the count of coded answers says it already.
function unreadAnswers(project, answers) {
  if (codesEveryAnswer(project.method)) return '';
  const left = answers.filter(({ id }) => !isReadForCoding(project, id)).length;
  return left ? `${left.toLocaleString('en-GB')} answer${left === 1 ? '' : 's'} not opened for coding` : '';
}

const noLatentTheme = (project) => isKind(project, 'qca', 'graneheim') && project.categories.top.length > 0 && !project.findings.themes.length;

// What leaving a step with one of these unmet says: { words, says, go, fix }.
// fix: a button that opens the step where it is put right, with the field to
// start in (plan 6, week 4: a prompt that names a fault leads to its remedy).
const ON_LEAVING = [
  {
    tools: ['codeCards', 'readCode'],
    unmet: needsCriterion,
    words: 'No selection criterion written yet.',
    says: 'Mayring 2014: categories are formed by applying the criterion, so it comes first. A first version is enough; you revise it after the first sample.',
    go: 'Go on without it',
  },
  {
    tools: ['codeCards', 'readCode'],
    unmet: unrevised,
    words: 'The selection criterion and the categories are not revised yet.',
    says: 'Mayring 2014: both are revised after 10 to 50 % of the material.',
    fix: { label: 'Revise now', tool: 'codeCards', focus: 'selCriterion' },
    go: 'Go on without revising',
  },
  {
    tools: ['intercoder'],
    unmet: (project) => untested(project) && project.coders.recode,
    words: 'Your second coding is not compared with the first yet.',
    says: 'What is left is comparing them, on this step.',
    go: 'Go on without comparing',
  },
  {
    tools: ['intercoder'],
    unmet: untested,
    words: 'Agreement between two codings is not tested yet.',
    says: ({ method }) => (method.kind === 'mayringInductive' ? 'Mayring 2019: agreement between coders is checked on the categories’ meaning, as their words can differ.' : 'Krippendorff 2019: data are shown to be reliable before conclusions are drawn from them.'),
    go: 'Go on without it',
  },
  {
    tools: [FINAL_TEST],
    unmet: (project) => finalUntested(project) && finalDrawn(project),
    words: 'The final test’s sample is not compared yet.',
    says: 'What is left is coding the sample a second time and comparing the two codings, on this step.',
    go: 'Go on without comparing',
  },
  {
    tools: [FINAL_TEST],
    unmet: finalUntested,
    words: 'Agreement on the final coding is not tested yet.',
    says: 'Lombard, Snyder-Duch and Bracken 2002: after the pilot test, agreement is tested on a sample of the full coding, and those levels are the ones to report.',
    go: 'Go on without it',
  },
  {
    tools: ['categories'],
    unmet: noLatentTheme,
    words: 'You have categories, but no theme yet.',
    says: 'Graneheim and Lundman 2004: a theme links the categories by their underlying meaning. Name one under Themes (latent).',
    go: 'Go on without a theme',
  },
  {
    tools: ['categories'],
    unmet: noMemoOnCategories,
    words: 'No category has a memo yet.',
    says: ({ method }) => `${MEMO_SOURCES[method.kind]}: memos are written on the categories throughout the analysis.`,
    go: 'Go on without a memo',
  },
];

const counted = (n, one, many = `${one}s`) => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;
const countedOr = (n, words) => (n ? words(n) : '');

// Plan 6, week 3: the same things in the few words the list of steps has room
// for, each on the one step where it is done. A step with one of these left
// is not finished, whatever its own count says (ui/stepProgress.js).
const LEFT_ON_STEP = {
  codeCards: [(project) => needsCriterion(project) && 'No selection criterion', (project) => unrevised(project) && 'Not revised yet'],
  intercoder: [(project) => untested(project) && project.coders.recode && 'Not compared yet'],
  [FINAL_TEST]: [(project) => finalUntested(project) && finalDrawn(project) && 'Not compared yet'],
  categories: [
    (project) => noLatentTheme(project) && 'No theme yet',
    (project) => countedOr(categoriesWithoutMemo(project).length, (n) => `${counted(n, 'category', 'categories')} without a memo`),
  ],
  reviewThemes: [
    (project) => countedOr(themeReviewCount(project).left, (n) => `${counted(n, 'theme')} to review`),
    (project) => countedOr(themesToChange(project).length, (n) => `${counted(n, 'theme')} to change`),
  ],
};

// The first of them for a step's tool, or ''.
export function unmetOnStep(project, tool) {
  for (const says of LEFT_ON_STEP[tool] ?? []) {
    const words = says(project);
    if (words) return words;
  }
  return '';
}

export function unmetOnLeaving(project, tool) {
  const check = ON_LEAVING.find(({ tools, unmet }) => tools.includes(tool) && unmet(project));
  if (!check) return null;
  return typeof check.says === 'function' ? { ...check, says: check.says(project) } : check;
}

// The same, as facts for the report. answers: all of them in the file.
export function unmetInReport(project, answers) {
  const bare = categoriesWithoutMemo(project);
  // Once the final test is compared, its levels are the ones reported, and the
  // pilot test may be small.
  const finalCompared = finalDrawn(project) && !finalUntested(project);
  const small = finalCompared ? null : smallSample(project, answers.length);
  return [
    unreadAnswers(project, answers),
    needsCriterion(project) && 'no selection criterion written',
    unrevised(project) && 'selection criterion and categories not revised after a first part of the answers',
    unreviewedThemes(project),
    unchangedThemes(project),
    small && `reliability sample of ${small.size} answers, under the least of ${small.least} for this file`,
    finalUntested(project) && finalDrawn(project) && 'sample for the final reliability test not compared yet',
    bare.length > 0 && (bare.length === project.categories.categories.length ? 'no category has a memo' : bare.length > MOST_NAMED ? `${bare.length} categories without a memo` : `without a memo: ${listed(bare)}`),
  ].filter(Boolean);
}
