// Plan 8, part 1: the later steps of 15 method variants, done as the
// method asks, for the returning project of lib/returning.mjs. The project
// that stops three quarters of the way through coding never reached them,
// so nobody could see whether the app takes the method to its result.
// Each variant adds only the work its own steps ask for. The words are in
// lib/methodWorkTexts.mjs. Pure, and the same on every run.
import { markRelevance, wholeUnit, REASONS, UNIT_ROLES } from '../../src/core/meaningUnits.js';
import { sentenceRanges } from '../../src/core/closestSentence.js';
import { placeQuote, setText } from '../../src/core/analysis.js';
import { snapshotOf } from '../../src/core/rounds.js';
import { bringInPartner, setSample } from '../../src/core/coders.js';
import { ROLES } from '../../src/core/judgements.js';
import { PRIMARY } from '../../src/core/accounts.js';
import { MODES } from '../../src/core/familiarisation.js';
import { drawTermSample } from '../../src/core/termCheck.js';
import { HIGHLIGHTERS } from '../../src/core/themes.js';
import { blindNumbers } from '../../src/core/answers.js';
import { shownGroups } from '../../src/core/groupRuns.js';
import { codesFor, MADE_UP_CODES } from './madeUpCodes.mjs';
import { EVIDENCE, OUTCOME } from '../../src/core/explanations.js';
import { PATTERN_CHOICE } from '../../src/core/patterns.js';
import * as words from './methodWorkTexts.mjs';

const DAY = 864e5;
const MIN = 6e4;
const SECOND_CODER = 'KM';
const SAMPLE = 100; // over the least the app asks for with this file (92)
const CODES_PER_ANSWER = 3;

const nameOf = (method) => `${method?.id}/${method?.kind}`;

// ---- which codes an answer gets ----

const fromData = (text) => codesFor(text, CODES_PER_ANSWER).filter((c) => !words.NON_ANSWERS.includes(c.code));

const THEORY_OF = new Map([...words.THEORY_CODES, ...words.FOUND_CODES].flatMap((t) => t.from.map((code) => [code, t])));
// The theory's codes, and what the theory does not name; the rest of the
// answer is not about the research question.
const fromTheory = (text) => {
  const found = codesFor(text, MADE_UP_CODES.length).filter((c) => THEORY_OF.has(c.code))
    .map((c) => { const t = THEORY_OF.get(c.code); return { code: t.code, theme: t.mechanism, cue: c.cue, condensed: c.condensed }; });
  return found.filter((c, k) => found.findIndex((other) => other.code === c.code) === k).slice(0, CODES_PER_ANSWER);
};
const nothing = () => [];
// Only what the codebook's themes are about.
const inThemes = (text) => fromData(text).filter((c) => words.RELIABILITY.includes(words.topicOf(c)));

// codesFor: the codes of an answer. onParts: codes sit on the sentence that
// says them, not on the whole answer. work: the steps after coding.
const VARIANTS = {
  'qca/eloKyngas': { codesFor: fromData, onParts: true, work: eloKyngas },
  'qca/malterud': { codesFor: fromData, onParts: true, work: malterud },
  'dca/hsiehShannon': { codesFor: fromTheory, work: directed },
  'dca/mayringDeductive': { codesFor: fromTheory, work: mayringDeductive },
  'ta/codebook': { codesFor: fromData, work: templateAnalysis },
  'ta/reliability': { codesFor: inThemes, work: codingReliability },
  'hyb/fereday': { codesFor: fromTheory, work: fereday },
  'gt/classic': { codesFor: fromData, onParts: true, work: classic },
  'gt/straussian': { codesFor: fromData, onParts: true, work: straussian },
  'gt/tjora': { codesFor: fromData, onParts: true, work: tjora },
  'gt/computational': { codesFor: fromData, work: computational },
  'phen/marton': { codesFor: fromData, work: marton },
  'phen/akerlind': { codesFor: nothing, work: akerlind },
  'sum/hsiehShannon': { codesFor: nothing, work: summative },
  'abd/timmermans': { codesFor: fromData, work: abductive },
};

// The variant's own work, or null for a method whose project stops earlier.
export const workOf = (method) => VARIANTS[nameOf(method)] ?? null;

// ---- tools shared by the variants ----

const sentencesOf = (text) => sentenceRanges(text).map(({ start, end }) => ({ from: start, to: end }));
const sentenceWith = (text, cue) => sentencesOf(text).find(({ from, to }) => cue.test(text.slice(from, to))) ?? null;

// Everything a variant works with. job, from buildReturning: { project,
// ids (in file order), texts, students, questions { id: number }, codes { id: [code] },
// found { id: [entry with cue] }, made (Map code -> entry), sessions,
// log(entry) }. The last week is for the steps after coding.
function deskOf(job) {
  const start = job.sessions.at(-1) + 3 * DAY;
  let minutes = 0;
  const numbers = blindNumbers(Object.values(job.students));
  return { ...job, clock: () => start + (minutes += 2) * MIN, numberOf: (id) => Number(numbers.get(job.students[id])) || '' };
}

// The steps after coding, done to the end.
export function workToTheEnd(variant, job) { variant.work(deskOf(job)); }

// Does something through the project's own methods, dated `at`: they stamp
// the present time, and a test project must be the same on every run.
function dated(desk, at, work) {
  const { project } = desk;
  const entries = project.history.entries.length;
  const judged = project.judgements.list.length;
  const { now } = Date;
  Date.now = () => at;
  try { work(); } finally { Date.now = now; }
  for (const j of project.judgements.list.slice(judged)) j.at = new Date(at).toISOString();
  for (const entry of project.history.entries.slice(entries)) desk.log({ ...entry, at });
}
const act = (desk, work) => dated(desk, desk.clock(), work);

const thing = (id) => ({ kind: 'category', ref: id });
const quoted = (project) => (one) => `“${project.categories.byId(one.ref).name}”`;
const answersWith = (desk, codes) => desk.ids.filter((id) => (desk.codes[id] ?? []).some((c) => codes.includes(c)));

// Puts codes on the sentence that says them, with the time they were given.
export function codeParts(project, id, text, found) {
  for (const { code, cue } of found) {
    const at = sentenceWith(text, cue);
    if (at) project.codes.addToSegment(id, at.from, at.to, code);
    else project.codes.add(id, code);
  }
}

// The codes of some topics that the project has.
const codesOfTopics = (desk, topics) => [...desk.made.values()].filter((c) => topics.includes(words.topicOf(c))).map((c) => c.code);

// A property is written down while coding, in the second or third coding
// session; one the person still finds new ones for, in the last days.
const foundAt = (desk, spec, k) => (spec.open ? desk.sessions.at(-1) + DAY : desk.sessions[2 + (k % 2)] - DAY);

// Adds a category as the app keeps it. spec: from methodWorkTexts.mjs.
function addCategory(desk, spec, { codes = [], parent = null, colour = null } = {}) {
  const book = desk.project.categories;
  const top = book.categories.filter((c) => !c.parent).length;
  const category = {
    id: `c${book.next++}`, name: spec.name, colour: colour ?? parent?.colour ?? HIGHLIGHTERS[top % HIGHLIGHTERS.length], codes, difference: spec.difference ?? '', parent: parent?.id ?? null,
    ...(spec.structural ? { structural: spec.structural, added: spec.added } : {}),
    ...(spec.properties?.length ? { properties: spec.properties.map((p, k) => ({ id: `p${k + 1}`, ...p, at: foundAt(desk, spec, top + k) })) } : {}),
  };
  book.categories.push(category);
  desk.log({ at: desk.clock(), text: parent ? `Made “${spec.name}” under “${parent.name}”` : `Made the category “${spec.name}”` });
  return category;
}

// Quotes that say what the category is about: the sentence with one of its
// codes, each from another student, passing over students quoted before.
function quotesFor(desk, codes, most) {
  desk.quotedStudents ??= new Set();
  const found = [];
  for (const id of answersWith(desk, codes)) {
    const who = desk.students[id];
    if (!who || desk.quotedStudents.has(who)) continue;
    const made = desk.found[id].find((c) => codes.includes(c.code));
    const at = made && sentenceWith(desk.texts[id], made.cue);
    if (!at || at.to - at.from < 45) continue;
    desk.quotedStudents.add(who);
    found.push(desk.project.quotes.add({ answerId: id, personId: who, ...at }, desk.clock()));
    if (found.length === most) break;
  }
  return found;
}

// Writes the analysis of a holder (a category or a finding): paragraphs
// with a quote between each.
function write(desk, holder, paragraphs, codes) {
  setText(holder, 0, paragraphs[0]);
  const quotes = quotesFor(desk, codes, Math.max(1, paragraphs.length - 1));
  let k = 0;
  quotes.forEach((quote, n) => { k = placeQuote(holder, quote.id, k); if (paragraphs[n + 1]) setText(holder, k, paragraphs[n + 1]); });
  if (!quotes.length && paragraphs[1]) setText(holder, 0, paragraphs.join('\n\n'));
  desk.log({ at: desk.clock(), text: `Wrote about “${holder.name}”` });
}

function memoOn(desk, category, text) {
  if (text) act(desk, () => desk.project.writeMemo(thing(category.id), text, `“${category.name}”`));
}

function define(desk, defs) {
  const { project } = desk;
  const at = desk.sessions[0] + 30 * MIN;
  for (const { code, definition, rule = '', source = '', fromCodebook = false } of defs) {
    const example = answersWith(desk, [code])[0] ?? null;
    for (const [field, value] of Object.entries({ definition, rule, source, fromCodebook, example })) if (value) project.codeCards.set(code, field, value);
    project.codeCards.commit(code, at);
  }
}

// Main categories with a category for each topic below them.
function twoLevels(desk, trees, { condensates = false } = {}) {
  for (const spec of trees) {
    const parent = addCategory(desk, spec);
    const below = spec.topics.map((topic) => [words.TOPICS[topic], codesOfTopics(desk, [topic])]).filter(([, codes]) => codes.length)
      .map(([topic, codes]) => ({ topic, codes, category: addCategory(desk, topic, { codes, parent }) }));
    for (const { topic, codes, category } of below) {
      if (condensates) act(desk, () => { desk.project.writeCondensate(category, topic.condensate); desk.project.noteCondensate(category); });
      write(desk, category, topic.analysis, codes);
    }
    write(desk, parent, spec.analysis, below.flatMap((b) => b.codes));
  }
}

// The answers the codebook was made from, where the method codes some first.
function codedFirstIn({ project, ids, codes }) {
  if (!project.laterAnswers.size) return new Set();
  return new Set(ids.filter((id) => codes[id] && !project.laterAnswers.has(id)));
}

// A second coder's file for the sample: as this coder's, but every fifth
// answer coded a little differently.
// testedLast: the method tests agreement after the coding, so all of it was
// there when the file came in.
function secondCoder(desk, at, { testedLast = false } = {}) {
  const { project } = desk;
  const mine = { whole: new Map(project.codes.whole), read: project.readAnswers };
  // As the app draws it: without the answers the codebook was drafted on.
  const drafted = codedFirstIn(desk);
  const sample = desk.ids.filter((id) => desk.codes[id] && !drafted.has(id)).slice(0, SAMPLE);
  setSample(project, sample, sample.length, { drafted: { ids: [...drafted], leftOut: true } });
  const theirs = Object.fromEntries(project.coders.sample.ids.map((id, k) => [id, otherReading(desk, desk.codes[id], k)]));
  // Otherwise only the sample was coded, and what the codebook was made from
  // where the method codes some answers first.
  if (!testedLast) {
    project.codes.whole = new Map([...mine.whole].filter(([id]) => id in theirs || drafted.has(id)));
    project.codes.changed();
    project.readAnswers = new Set([...Object.keys(theirs), ...drafted]);
  }
  dated(desk, at, () => bringInPartner(project, { coder: SECOND_CODER, coding: theirs, book: null }, `coding ${SECOND_CODER}.xlsx`, at));
  project.codes.whole = mine.whole;
  project.codes.changed();
  project.readAnswers = mine.read;
}

function otherReading(desk, codes, k) {
  if (k % 5 !== 2) return [...codes];
  if (codes.length > 1) return codes.slice(1);
  const near = [...desk.made.values()].find((c) => c.theme === desk.made.get(codes[0]).theme && c.code !== codes[0]);
  return near ? [near.code] : [];
}

// The answers no code fits, each looked at once.
function settleUncoded(desk) {
  const at = new Date(desk.clock()).toISOString();
  for (const id of desk.ids) {
    if (desk.codes[id]) continue;
    const silent = codesFor(desk.texts[id] ?? '').some((c) => words.NON_ANSWERS.includes(c.code));
    markRelevance(desk.project.judgements, wholeUnit(id), UNIT_ROLES.NOT_RELEVANT, silent ? REASONS.NON_ANSWER : REASONS.OFF_TOPIC, at);
  }
  desk.log({ at: desk.clock(), text: 'Looked at the answers no code fits' });
}

function finding(desk, id, name, paragraphs, codes) {
  write(desk, desk.project.findings.holder(id, name), paragraphs, codes);
}

// ---- qualitative content analysis ----

function eloKyngas(desk) { twoLevels(desk, words.ELO); }

function malterud(desk) {
  twoLevels(desk, words.MALTERUD, { condensates: true });
}

const cardOf = ({ code, definition, rule, mechanism }) => ({ code, definition, rule, ...(mechanism === 'X' ? {} : { source: words.THEORY_SOURCE, fromCodebook: true }) });

function theoryCategories(desk) {
  for (const spec of [...words.MECHANISMS, words.BEYOND_THEORY]) {
    const codes = [...words.THEORY_CODES, ...words.FOUND_CODES].filter((t) => t.mechanism === spec.key).map((t) => t.code);
    write(desk, addCategory(desk, spec, { codes }), spec.analysis, codes);
  }
}

function directed(desk) {
  define(desk, [...words.THEORY_CODES, ...words.FOUND_CODES].map(cardOf));
  settleUncoded(desk);
  theoryCategories(desk);
  negativeCase(desk, 'shared problem space', ['uneven share of the work', 'unclear assessment'], 'A shared problem, and still the work was not shared.');
  secondCoder(desk, desk.clock(), { testedLast: true });
}

function mayringDeductive(desk) {
  define(desk, [...words.THEORY_CODES, ...words.FOUND_CODES].map(cardOf));
  settleUncoded(desk);
  theoryCategories(desk);
  secondCoder(desk, desk.clock(), { testedLast: true });
}

// An answer that keeps the code and speaks against it.
function negativeCase(desk, code, against, why) {
  const id = answersWith(desk, [code]).find((a) => desk.codes[a].some((c) => against.includes(c)));
  if (!id) return;
  act(desk, () => {
    desk.project.challengeOf(code).kept.push(id);
    desk.project.history.add(`Negative case for “${code}”: student ${desk.numberOf(id)}, judged to contradict the code`, { note: why });
  });
}

// ---- thematic analysis ----

const definitionsFromData = (desk) => [...desk.made.values()].map((c) => ({ code: c.code, definition: `${c.condensed}. Part of what is said about ${words.TOPICS[words.topicOf(c)].name.toLowerCase()}.` }));

function templateAnalysis(desk) {
  define(desk, definitionsFromData(desk));
  twoLevels(desk, words.TEMPLATE);
  const { project } = desk;
  const at = desk.sessions[2];
  // The first template, as it stood after the first answers: two of the
  // four broad themes, before the codes from later answers came in.
  const saved = snapshotOf(project);
  const early = new Set(desk.ids.slice(0, 200));
  saved.codes = Object.fromEntries(Object.entries(saved.codes).filter(([id]) => early.has(id)));
  const inUse = new Set(Object.values(saved.codes).flat());
  const first = saved.categories.filter((c) => !c.parent).slice(0, 2).map((c) => c.id);
  saved.categories = saved.categories.filter((c) => first.includes(c.id) || first.includes(c.parent)).map((c) => ({ ...c, codes: c.codes.filter((code) => inUse.has(code)) }));
  saved.cards = Object.fromEntries(Object.entries(saved.cards).filter(([code]) => inUse.has(code)));
  const why = 'The first template covers the group and the course, but not what students say it led to';
  project.rounds = [{ n: 1, at, note: why, saved }];
  desk.log({ at, text: 'Started round 2; the codebook and categories were saved as round 1', note: why, about: 'method' });
  const [group, frame] = project.categories.top;
  act(desk, () => project.addRelation(thing(frame.id), 'relates to', thing(group.id), quoted(project), 'Runs through the whole template: what the course leaves open has to be settled in the group. Try it as an integrative theme.'));
  settleUncoded(desk);
}

// Boyatzis (1998): the codebook is made from a part of the answers, tested,
// and then applied to the rest, so no code is made after the test.
const CODEBOOK_FROM = 300;
const FEW_USES = 3;

function keepCodebook(desk) {
  const { project } = desk;
  const first = desk.ids.slice(0, CODEBOOK_FROM);
  const uses = (code) => first.filter((id) => desk.codes[id]?.includes(code)).length;
  for (const code of [...desk.made.keys()].filter((c) => uses(c) < FEW_USES)) {
    for (const id of answersWith(desk, [code])) {
      desk.codes[id] = desk.codes[id].filter((c) => c !== code);
      desk.found[id] = desk.found[id].filter((c) => c.code !== code);
      project.codes.remove(id, code);
      project.codingTimes.forget(id, code);
      if (!desk.codes[id].length) delete desk.codes[id];
    }
    desk.made.delete(code);
    desk.forget(`Made the code “${code}”`);
  }
  project.laterAnswers = new Set(desk.ids.slice(CODEBOOK_FROM));
}

function codingReliability(desk) {
  keepCodebook(desk);
  define(desk, definitionsFromData(desk));
  secondCoder(desk, desk.sessions[1] - 2 * DAY);
  for (const topic of words.RELIABILITY) {
    const codes = codesOfTopics(desk, [topic]);
    if (codes.length) write(desk, addCategory(desk, words.TOPICS[topic], { codes }), words.TOPICS[topic].analysis, codes);
  }
}

function fereday(desk) {
  const { project } = desk;
  define(desk, [...words.THEORY_CODES, ...words.FOUND_CODES].map(cardOf));
  secondCoder(desk, desk.sessions[0] + DAY);
  dated(desk, desk.sessions[0] + 35 * MIN, () => project.setFamiliarisationMode(MODES.QUESTION));
  [...new Set(Object.values(desk.questions))].sort().forEach((question, k) => {
    if (words.QUESTION_SUMMARIES[k]) dated(desk, desk.sessions[0] + (40 + k * 9) * MIN, () => project.setQuestionSummary(question, words.QUESTION_SUMMARIES[k], `question ${k + 1}`));
  });
  settleUncoded(desk);
  for (const spec of words.FEREDAY_THEMES) {
    const codes = words.FEREDAY_CODES[spec.key];
    const theme = addCategory(desk, spec, { codes });
    write(desk, theme, spec.analysis, codes);
    judgeSome(desk, theme, codes);
  }
}

// Answers looked at again under a category: most fit, a few are borderline
// where the kind has that judgement.
function judgeSome(desk, category, codes, { borderline = false } = {}) {
  const at = new Date(desk.clock()).toISOString();
  answersWith(desk, codes).slice(0, 24).forEach((answer, k) => {
    const role = borderline && k % 8 === 5 ? ROLES.BORDERLINE : ROLES.FITS;
    desk.project.judgements.add({ unit: { answer }, label: category.id, role, at });
  });
  desk.log({ at: desk.clock(), text: `Read 24 answers again under “${category.name}”` });
}

// ---- grounded theory ----

function theoryFromCategories(desk, plan) {
  const { project } = desk;
  const inCore = plan.categories.flatMap((c) => c.codes);
  const byKey = new Map();
  for (const spec of plan.categories) {
    const own = spec.codes.filter((code) => desk.made.has(code));
    const codes = [...own, ...codesOfTopics(desk, spec.topics).filter((code) => !inCore.includes(code))];
    const category = addCategory(desk, spec, { codes });
    byKey.set(spec.key, { category, codes });
    memoOn(desk, category, spec.memo);
    write(desk, category, spec.analysis, codes);
  }
  if (plan.core) coreAndRelations(desk, plan, byKey);
  finding(desk, 'storyline', plan.finding, plan.storyline, []);
  return { project, byKey };
}

function coreAndRelations(desk, plan, byKey) {
  const { project } = desk;
  const idOf = (key) => byKey.get(key).category.id;
  act(desk, () => project.setCoreCategory(thing(idOf(plan.core)), quoted(project)));
  for (const [from, how, to] of plan.relations) {
    act(desk, () => project.addRelation(thing(idOf(from)), how, thing(idOf(to)), quoted(project)));
    const relation = project.relations.relations.at(-1);
    const both = answersWith(desk, byKey.get(from).codes).filter((id) => desk.codes[id].some((c) => byKey.get(to).codes.includes(c)));
    for (const id of both.slice(0, 2)) act(desk, () => project.judgeRelation(relation.id, id, 'supports', `student ${desk.numberOf(id)}`, quoted(project)));
  }
  // Saturated where the last answers brought no new property; a small
  // category is left open, as it would be.
  const open = plan.categories.filter((c) => c.open).map((c) => idOf(c.key));
  for (const { category } of byKey.values()) if (!open.includes(category.id)) act(desk, () => project.markSaturated(category, 'The last 50 answers brought no new code and no new property.'));
}

// Selective coding: the codes that belong with the core category are
// ticked, and every answer with none of them is looked at once more.
function codeSelectively(desk, byKey, keys) {
  const { project } = desk;
  act(desk, () => { for (const code of keys.flatMap((key) => byKey.get(key).codes)) project.markRelatedToCore(code, true); });
  const about = project.relations.selectiveCodes(project.categories, project.codes.names());
  const others = desk.ids.filter((id) => !(desk.codes[id] ?? []).some((c) => about.includes(c)));
  act(desk, () => { for (const id of others) project.notRelevantToCore(id, `student ${desk.numberOf(id)}`); });
}

function classic(desk) {
  const { byKey } = theoryFromCategories(desk, { ...words.CLASSIC, finding: 'Theory around the core category' });
  codeSelectively(desk, byKey, ['tr', 'ca', 'gu', 'fl']);
}

function straussian(desk) {
  const { byKey } = theoryFromCategories(desk, { ...words.STRAUSS, finding: 'Storyline' });
  codeSelectively(desk, byKey, ['la', 'as', 'di', 'po']);
}

function tjora(desk) { theoryFromCategories(desk, { ...words.TJORA, finding: 'Concepts' }); }

// Nelson (2020): the clusters come from the page (lib/returning.mjs runs
// Find clusters); here the person has named them after reading, read some
// answers of each and checked two names blind.
const READ_PER_PATTERN = 15;
const CHECKED = 10;

function computational(desk) {
  const { project } = desk;
  const run = project.computerTools.groups;
  const clustered = desk.ids.filter((id) => !run?.left.includes(id) && (run?.question == null || desk.questions[id] === String(run.question)));
  if (run?.labels.length !== clustered.length) return;
  const taken = new Set();
  project.computerTools.patterns = shownGroups(run).flatMap(({ k, indexes }) => {
    const answerIds = indexes.map((i) => clustered[i]);
    const topic = mainTopic(desk, answerIds, taken);
    if (!topic) return [];
    taken.add(topic);
    desk.log({ at: desk.clock(), text: `Named cluster ${k + 1} “${words.PATTERN_NAMES[topic]}” (${answerIds.length} answers), a pattern to read` });
    return [{ id: `p${taken.size}`, name: words.PATTERN_NAMES[topic], topic, k, runAt: run.at, answerIds, categoryId: null, checked: {} }];
  });
  run.read = shownGroups(run).map((g) => g.k);
  const { patterns } = project.computerTools;
  const read = new Set(patterns.flatMap((p) => p.answerIds.slice(0, READ_PER_PATTERN)));
  keepCoding(desk, read);
  for (const pattern of patterns) {
    const codes = codesOfTopics(desk, [pattern.topic]).filter((code) => answersWith(desk, [code]).length);
    if (codes.length) write(desk, addCategory(desk, words.TOPICS[pattern.topic], { codes }), words.TOPICS[pattern.topic].analysis, codes);
  }
  patterns.slice(0, 2).forEach((pattern, k) => {
    checkBlind(desk, pattern, read, clustered);
    pattern.codes = codesOfTopics(desk, [pattern.topic]);
    if (k) return; // the second is left for its test and decision
    pattern.decision = { choice: PATTERN_CHOICE.READING, why: words.PATTERN_REASON, at: desk.clock() };
    desk.log({ at: desk.clock(), text: `Pattern confirmation, “${pattern.name}”: found by reading, not confirmed` });
  });
  for (const pattern of patterns) delete pattern.topic;
}

// Only the answers read in Pattern refinement are coded.
function keepCoding(desk, read) {
  const { project } = desk;
  for (const id of Object.keys(desk.codes)) {
    if (read.has(id)) continue;
    for (const code of desk.codes[id]) project.codingTimes.forget(id, code);
    project.codes.whole.delete(id);
    delete desk.codes[id];
  }
  project.codes.changed();
  project.readAnswers = new Set(read);
  project.judgedAnswers = new Set(read);
}

function mainTopic(desk, answerIds, taken) {
  const counts = new Map();
  for (const id of answerIds) for (const c of fromData(desk.texts[id] ?? '')) counts.set(words.topicOf(c), (counts.get(words.topicOf(c)) ?? 0) + 1);
  return [...counts].filter(([topic]) => topic && !taken.has(topic)).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function checkBlind(desk, pattern, read, clustered) {
  const inside = pattern.answerIds.filter((id) => !read.has(id)).slice(0, CHECKED);
  const outside = clustered.filter((id) => !pattern.answerIds.includes(id) && !read.has(id)).filter((_, k) => k % 7 === 3).slice(0, CHECKED);
  const isAbout = (id) => fromData(desk.texts[id] ?? '').some((c) => words.topicOf(c) === pattern.topic);
  pattern.sample = [...inside.map((id) => ({ id, inside: true })), ...outside.map((id) => ({ id, inside: false }))];
  pattern.checked = Object.fromEntries(pattern.sample.map(({ id }) => [id, isAbout(id)]));
  pattern.heldOut = inside.length === CHECKED;
  desk.log({ at: desk.clock(), text: `Checked the name “${pattern.name}” blind on ${pattern.sample.length} answers` });
}

// ---- phenomenography ----

// The ways of experiencing, least inclusive first, with what varies
// between them.
function outcomeSpace(desk, withCodes) {
  const book = desk.project.categories;
  const categories = words.WAYS.map((spec) => addCategory(desk, spec, { codes: withCodes ? codesOfTopics(desk, spec.topics) : [] }));
  book.order = categories.map((c) => c.id);
  words.DIMENSIONS.forEach((name, k) => {
    const dimension = book.addDimension(name);
    categories.forEach((c, level) => book.setDimensionCell(dimension, c.id, words.WAYS[level].cells[k]));
  });
  return categories;
}

function marton(desk) {
  outcomeSpace(desk, true).forEach((category, k) => {
    judgeSome(desk, category, category.codes, { borderline: true });
    write(desk, category, words.WAYS[k].analysis, category.codes);
  });
}

// Åkerlind (2005): each student's account read whole and placed once, by
// the most inclusive way it shows more than in passing.
function akerlind(desk) {
  const { project } = desk;
  const categories = outcomeSpace(desk, false);
  const at = new Date(desk.clock()).toISOString();
  const people = [...new Set(desk.ids.map((id) => desk.students[id]).filter(Boolean))];
  let placed = 0;
  for (const student of people) {
    const said = desk.ids.filter((id) => desk.students[id] === student).flatMap((id) => fromData(desk.texts[id] ?? '')).map(words.topicOf);
    const level = mostInclusive(words.WAYS.map((spec) => said.filter((topic) => spec.topics.includes(topic)).length));
    if (level < 0) continue;
    project.judgements.add({ unit: { student }, label: categories[level].id, role: PRIMARY, at });
    placed += 1;
  }
  words.WAYS.forEach((spec, k) => writeFromAccounts(desk, categories[k], spec));
  desk.log({ at: desk.clock(), text: `Placed the accounts of ${placed} students in the categories of description`, about: 'method' });
}

// The quotes come from the students placed in the category, since nothing
// is coded.
function writeFromAccounts(desk, category, spec) {
  const placed = desk.project.placedIn(category);
  const found = Object.fromEntries(desk.ids.filter((id) => placed.has(desk.students[id])).map((id) => [id, fromData(desk.texts[id] ?? '')]));
  const codes = Object.fromEntries(Object.entries(found).map(([id, list]) => [id, list.map((c) => c.code)]));
  write({ ...desk, found, codes }, category, spec.analysis, MADE_UP_CODES.filter((c) => spec.topics.includes(words.topicOf(c))).map((c) => c.code));
}

// mentions: how often each way shows, least inclusive first. The highest
// way shown three times, or else twice; -1 when none is.
const mostInclusive = (mentions) => {
  const shown = mentions.findLastIndex((n) => n >= 3);
  return shown >= 0 ? shown : mentions.findLastIndex((n) => n === 2);
};

// ---- summative content analysis ----

const usesOf = (term, text) => [...text.matchAll(term.forms.length ? new RegExp(`(?<!\\p{L})${term.forms[0].replace('*', '')}\\p{L}*`, 'giu') : new RegExp(`(?<!\\p{L})${term.word}(et|a|ene)?(?!\\p{L})`, 'giu'))];

function summative(desk) {
  const { project, texts } = desk;
  for (const term of words.TERMS) {
    act(desk, () => project.studyWord(term.word));
    for (const form of term.forms) act(desk, () => project.addWordForm(term.word, form));
    act(desk, () => project.nameTerm(term.word, term.name));
    const at = desk.clock();
    const hits = desk.ids.filter((id) => usesOf(term, texts[id] ?? '').length);
    for (const id of hits) codeUses(desk, term, id, at);
    if (hits.length) checkTerm(desk, term, hits); // a small file may not use the word
    finding(desk, `word:${term.word}`, `What “${term.word}” means`, term.text, term.uses.map((u) => u.code));
  }
}

function codeUses(desk, term, id, at) {
  const { project, texts } = desk;
  for (const { from, to } of sentencesOf(texts[id])) {
    const sentence = texts[id].slice(from, to);
    if (!usesOf(term, sentence).length) continue;
    const meaning = term.uses.find((u) => u.cue.test(sentence));
    if (!meaning) continue;
    project.codes.addToSegment(id, from, to, meaning.code);
    project.codingTimes.mark(id, meaning.code, at);
    desk.codes[id] = [...new Set([...(desk.codes[id] ?? []), meaning.code])];
    desk.found[id] = [...(desk.found[id] ?? []), meaning];
  }
}

// A blind sample of answers with and without the term, all read.
function checkTerm(desk, term, hits) {
  const { project } = desk;
  const others = desk.ids.filter((id) => !hits.includes(id));
  let step = 0;
  const everySoOften = () => ((step += 1) * 0.37) % 1;
  act(desk, () => {
    project.startTermCheck(term.word, drawTermSample(hits, others, everySoOften), [term.word, ...term.forms]);
    project.setTermBar(term.word, Math.min(8, project.termChecks[term.word].sample.filter((one) => one.hit).length));
    const isAbout = (text, hit) => (hit ? !term.notAbout?.test(text) : term.alsoAbout.test(text));
    for (const { id, hit } of project.termChecks[term.word].sample) project.markTermAnswer(term.word, id, isAbout(desk.texts[id], hit));
  });
}

// ---- abductive analysis ----

// An explanation of the answers that surprised a theory, tried on others:
// the ones about its topics fit, the ones about the opposite contradict it.
function explain(desk, { text, surprised, fits, contradicted, outcome, why }) {
  const { project } = desk;
  const from = desk.ids.filter((id) => project.theories.surprisedBy(id).length && answersWith(desk, surprised).includes(id)).slice(0, EXPLAINED);
  const others = (codes) => answersWith(desk, codes).filter((id) => !project.theories.surprisedBy(id).length).slice(0, TRIED);
  act(desk, () => {
    const { id } = project.addExplanation(text, from);
    const against = others(contradicted);
    for (const answer of others(fits).filter((a) => !against.includes(a))) project.tryExplanation(id, answer, EVIDENCE.SUPPORTS, `student ${desk.numberOf(answer)}`);
    for (const answer of against) project.tryExplanation(id, answer, EVIDENCE.CONTRADICTS, `student ${desk.numberOf(answer)}`);
    project.decideExplanation(id, OUTCOME[outcome]);
    project.whyExplanation(id, why);
  });
}
const EXPLAINED = 5;
const TRIED = 6;

function abductive(desk) {
  const { project } = desk;
  const ids = words.THEORIES.map(({ name, predicts }, k) => {
    dated(desk, desk.sessions[0] + (5 + k) * MIN, () => project.addTheory(name, predicts));
    return project.theories.theories.at(-1).id;
  });
  words.THEORIES.forEach((theory, k) => {
    const who = (id) => `student ${desk.numberOf(id)}`;
    const surprising = answersWith(desk, theory.surprised).slice(0, 12);
    for (const id of surprising) dated(desk, desk.sessions[2], () => { project.toggleSurprise(id, ids[k], who(id)); project.setSurpriseWhy(id, ids[k], theory.why, who(id)); });
    for (const id of answersWith(desk, theory.fits).filter((a) => !surprising.includes(a)).slice(0, 12)) dated(desk, desk.sessions[2], () => project.toggleTheoryFits(id, ids[k], who(id)));
  });
  const categories = words.ABDUCTIVE.map((spec) => {
    const codes = codesOfTopics(desk, spec.topics);
    const category = addCategory(desk, spec, { codes });
    write(desk, category, spec.analysis, codes);
    return category;
  });
  for (const spec of words.EXPLANATIONS) explain(desk, spec);
  const relate = (from, to, memo) => act(desk, () => project.addRelation(thing(from.id), 'relates to', thing(to.id), quoted(project), memo));
  relate(categories[1], categories[3], 'Without support from the course, the terms stay unequal. Allport names both as conditions.');
  relate(categories[0], categories[2], 'The same meeting with two outcomes. What differs is whether the student had a field to start from.');
  words.THEORIES.forEach((theory, k) => finding(desk, `theory:${ids[k]}`, `Surprises for “${theory.name}”`, theory.text, theory.surprised));
}
