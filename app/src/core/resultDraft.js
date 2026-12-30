// Plan 8 part 3: the methods section draft says what the method's own steps
// came to, from the records only (five simulated teachers: the drafts told how
// the coding went, and left out the core category, the test of an explanation
// or the condensates). Counts and the researcher's own names; the reasons are
// theirs to write, so those are asked for in [brackets]. methodDraft.js puts
// the lines in the draft.
import { evidenceFor, relationLabel } from './evidence.js';
import { hasCoreCategory } from './relations.js';
import { condensable } from './categoryHolds.js';
import { triedOn, OUTCOME } from './explanations.js';
import { PATTERN_CHOICE } from './patterns.js';
import { groupWords } from './methods.js';
import { hasStep } from './draftWords.js';
import { count, wasWere } from './counted.js';
import { lacksOf, MOVES } from './notSaturated.js';

// say as in methodDraft.js.
export function resultLines(project, say) {
  if (hasCoreCategory(project.method) && project.method.kind !== 'computational') groundedTheory(project, say);
  explanations(project, say);
  patternDecisions(project, say);
  condensates(project, say);
  codingGuideline(project, say);
  concepts(project, say);
  dimensionsOfVariation(project, say);
  checksAgainstData(project, say);
  if (project.method?.kind === 'codebook' && project.rounds.length) say('[Say what you added, moved, redefined or removed in the template between the rounds, and why.]', [], ['categories']);
}

const nameOf = (project, { kind, ref }) => (kind === 'category' ? project.categories.byId(ref)?.name ?? 'a category since removed' : ref);

function groundedTheory(project, say) {
  const { relations } = project;
  const axial = project.method.kind === 'straussian';
  if (relations.core) say(`The core category was “${nameOf(project, relations.core)}”. [Say why: how it relates to the other ${groupWords(project.method).many} and what it explains${axial ? ', and tell the storyline (Strauss and Corbin 1990)' : ''}.]`, [26], ['relate', 'selectiveCoding']);
  if (relations.core && hasStep(project, 'selectiveCoding') && (relations.related.length || relations.notRelevant.size)) {
    say(`Then I coded only for the core category and ${count(relations.related.length, 'code')} related to it${relations.notRelevant.size ? `; ${count(relations.notRelevant.size, 'answer')} ${wasWere(relations.notRelevant.size)} not about it` : ''}.`, [26], ['selectiveCoding']);
  }
  if (relations.relations.length) {
    const marked = relations.relations.map((r) => evidenceFor(project, relationLabel(r.id)));
    const total = (role) => marked.reduce((n, evidence) => n + evidence[role].length, 0);
    const checked = total('supports') || total('contradicts');
    say(`${axial ? 'In axial coding, ' : ''}I wrote ${count(relations.relations.length, 'relation')} between ${groupWords(project.method).many} or codes${checked ? `, and compared them with the answers: ${total('supports')} marked as supporting a relation, ${total('contradicts')} as contradicting one` : ''}${axial ? ' (the paradigm of conditions, actions and consequences; Corbin and Strauss 2015)' : ''}.${checked && !total('contradicts') ? ' [Say where you looked for answers that contradict a relation.]' : ''}`, [26], ['relate']);
  }
  const all = project.categories.categories;
  const saturated = all.filter((c) => project.saturated[c.id]).length;
  if (saturated) say(`I judged ${saturated} of ${count(all.length, 'category', 'categories')} saturated. [Say what you based this on.]`, [], ['newCodesCurve']);
  notSaturatedYet(project, say);
  const memos = project.memos.memos.length;
  if (memos) say(`I wrote ${count(memos, 'memo')} during the analysis.`, [], ['memos']);
}

// The person's own words on what is missing stand in the report; here is what
// was done about it, by name.
function notSaturatedYet(project, say) {
  const lacks = lacksOf(project);
  if (!lacks.length) return;
  const names = (some) => some.map(({ category }) => `“${category.name}”`).join(', ');
  const [searched, asked, limited] = [lacks.filter((lack) => lack.searched), lacks.filter((lack) => lack[MOVES.INTERVIEWS]), lacks.filter((lack) => lack[MOVES.LIMITATION])];
  const added = new Set(searched.flatMap((lack) => lack.added)).size;
  const done = [
    searched.length ? ` For ${names(searched)} I searched the answers for what was missing and added ${added ? count(added, 'answer') : 'none'}.` : '',
    asked.length ? ` For ${names(asked)} I wrote what to ask in new interviews.` : '',
    limited.length ? ` For ${names(limited)} I state what is missing as a limitation.` : '',
  ].join('');
  say(`I judged ${names(lacks)} not saturated yet.${done}${done ? '' : ' [Say what this means for what you can conclude.]'}`, [], ['newCodesCurve']);
}

function explanations(project, say) {
  const all = project.explanations.explanations;
  if (!all.length) return;
  const explained = new Set(all.flatMap((e) => e.from)).size;
  const tried = all.map((e) => triedOn(project, e));
  const sum = (role) => tried.reduce((n, t) => n + t[role].length, 0);
  const tests = sum('supports') + sum('contradicts') + sum('unclear');
  const outcome = (which) => all.filter((e) => e.outcome === which).length;
  const outcomes = [[outcome(OUTCOME.KEPT), 'kept'], [outcome(OUTCOME.DROPPED), 'dropped'], [all.filter((e) => e.revised).length, 'changed along the way']].filter(([n]) => n).map(([n, word]) => `${n} ${wasWere(n)} ${word}`);
  say(`I wrote ${count(all.length, 'possible explanation')} for ${count(explained, 'surprising answer')}.${tests
    ? ` I then looked for negative cases among other answers, not counting those an explanation was made from: in ${count(tests, 'comparison')} of an answer with an explanation, ${sum('supports')} fit${sum('unclear') ? ',' : ' and'} ${sum('contradicts')} contradicted it${sum('unclear') ? `, and for ${sum('unclear')} I could not tell` : ''}.`
    : ' They were not tested on other answers.'}${outcomes.length ? ` Of the explanations, ${outcomes.join(', ')}.` : ''} [Say what each explanation is, why you kept, changed or dropped it, and what this changes in the theories you brought.]`, [26], ['explanations']);
}

function patternDecisions(project, say) {
  const patterns = project.computerTools?.patterns ?? [];
  const tested = patterns.filter((p) => p.test);
  const passed = tested.filter((p) => p.test.pass).length;
  if (tested.length) say(`I tested whether a classifier, a logistic regression on the answers’ embeddings, could find each pattern from my coding (5-fold cross-validation; Krippendorff’s alpha of at least 0.80 on answers it had not learned from): it could for ${passed} of the ${count(tested.length, 'pattern')} tested (${tested.map((p) => `“${p.name}” alpha ${p.test.alpha === null ? 'not computable' : p.test.alpha.toFixed(2)} on ${count(p.test.n, 'answer')}`).join('; ')}).`, [27], ['negativeCases']);
  const decided = patterns.filter((p) => p.decision);
  if (!decided.length) return;
  const named = (choice, words) => {
    const those = decided.filter((p) => p.decision.choice === choice);
    return those.length ? `${those.length} ${words} (${those.map((p) => `“${p.name}”`).join(', ')})` : '';
  };
  const untested = decided.filter((p) => !p.test);
  const parts = [named(PATTERN_CHOICE.CONFIRMED, 'confirmed'), named(PATTERN_CHOICE.READING, 'found by reading, not confirmed'), named(PATTERN_CHOICE.REJECTED, 'rejected')].filter(Boolean);
  say(`Of the ${count(patterns.length, 'pattern')}, I judged ${parts.join(', ')}. ${untested.length ? `The computational test was not run for ${untested.map((p) => `“${p.name}”`).join(', ')}. ` : ''}[Say why you decided so, for each.]`, [26], ['negativeCases']);
}

function condensates(project, say) {
  if (!hasStep(project, 'condensation')) return;
  const groups = condensable(project);
  const written = groups.filter((c) => c.condensate?.trim()).length;
  if (written) say(`I wrote a condensate for ${written} of ${count(groups.length, 'subgroup')} (Malterud 2012). [Say how you checked the analytic text against all the answers, and what contradicted it.]`, [26], ['condensation']);
}

// Mayring (2014): each category of the coding guideline has a definition, an
// anchor example and a coding rule.
function codingGuideline(project, say) {
  if (project.method?.kind !== 'mayringDeductive') return;
  const codes = project.codeNames();
  if (!codes.length) return;
  const having = (part) => codes.filter((code) => Boolean(project.codeCards.of(code)[part])).length;
  say(`Of the ${count(codes.length, 'category', 'categories')} in the coding guideline, ${having('definition')} had a definition, ${having('example')} an anchor example and ${having('rule')} a coding rule (Mayring 2014).`, [25], ['codeCards']);
  const added = codes.filter((code) => !project.codeCards.of(code).fromCodebook).length;
  if (added) say(`[${count(added, 'category was', 'categories were')} added from the data: say when, and whether the answers coded before were coded again.]`, [], ['readCode']);
}

// Tjora (2021): the concepts are the result, and the group's name is not one.
function concepts(project, say) {
  if (project.method?.kind !== 'tjora') return;
  const written = project.categories.categories.filter((c) => c.difference?.trim()).length;
  if (written) say(`From the code groups I developed ${count(written, 'concept')}. [Say what each concept is, and how you tested the codes, the code groups and the concepts, each against the stage before it (Tjora 2021).]`, [26], ['defineCategories']);
}

function dimensionsOfVariation(project, say) {
  const named = project.categories.dimensions.map((d) => `“${d.name}”`);
  if (project.method?.kind === 'akerlind' && named.length) say(`I described how the categories differ along ${count(named.length, 'dimension')} of variation: ${named.join(', ')} (Åkerlind 2005).`, [26], ['outcomeSpace']);
}

// Phenomenography tests its categories against the answers (Marton 1986);
// Fereday and Muir-Cochrane (2006, stage 6) corroborate their themes.
const CHECKS_ANSWERS = Object.freeze({ marton: 'Marton 1986', fereday: 'Fereday and Muir-Cochrane 2006, stage 6' });

function checksAgainstData(project, say) {
  const source = CHECKS_ANSWERS[project.method?.kind];
  if (!source) return;
  const { one, many } = groupWords(project.method);
  const checked = project.categories.top.map((c) => ({ all: project.checkedIn(c.id).size, borderline: project.borderlineOf(c.id).length })).filter(({ all }) => all);
  if (!checked.length) return;
  const sizes = checked.map(({ all }) => all);
  const [least, most] = [Math.min(...sizes), Math.max(...sizes)];
  const borderline = checked.reduce((n, c) => n + c.borderline, 0);
  say(`I went back to the answers and checked ${least === most ? count(least, 'answer') : `${least} to ${most} answers`} in ${checked.length === 1 ? `one ${one}` : `each of ${checked.length} ${many}`} (${source})${borderline ? `; ${borderline} ${wasWere(borderline)} borderline` : ''}. [Say what you moved, removed or renamed.]`, [26], ['reviewThemes']);
}
