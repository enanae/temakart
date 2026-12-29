// Two returning projects at real size, made up, for the route check
// (FILLED=1), the stillness sweep and the door inventory, so screens are
// checked as they look after real work, not only empty (backlog 2.5).
//
// Plan 4, week 1: until 15 Dec there was one returning project, and it was
// not one a person could have: 91 invented code names were put on random
// answers ("conflict in writing" on an answer about rooms), and steps were
// skipped on purpose with nothing in the project saying so. Readers then
// judged a project nobody would have. Now there are two:
//
//   PLAUSIBLE  steps done in the method's order: the names in the answers
//              replaced, every answer read in Familiarisation, codes that
//              fit each answer (lib/madeUpCodes.mjs), condensed meaning
//              units where the method condenses, the coding sample coded a
//              second time where the method tests reliability, a round of
//              revision (a merge, a rename, definitions), categories, dated
//              memos, then a stop partway through coding. In the methods of
//              lib/methodWork.mjs the work goes on to the end, so that each
//              method can be followed to its own result (plan 8, part 1).
//   SKIPS      the same coding, but done as a hurried student might: straight
//              to coding, De-identify left, a tenth of Familiarisation, no
//              condensing, no reliability test, few definitions. Its own
//              memo says what was left, as a student's note would.
//
// Only made-up answers are read (test-data/), and only made-up codes are
// written.
import XLSX from 'xlsx';
import { Project } from '../../src/core/project.js';
import { routeOf } from '../../src/core/route.js';
import { rulesOf } from '../../src/core/kindRules.js';
import { condense, wholeUnit } from '../../src/core/meaningUnits.js';
import { setSample, recodeSample } from '../../src/core/codingSample.js';
import { isLaterCoding } from '../../src/core/codingPasses.js';
import { codesFor } from './madeUpCodes.mjs';
import { workOf, workToTheEnd, codeParts } from './methodWork.mjs';

export const RETURNING = Object.freeze({ PLAUSIBLE: 'plausible', SKIPS: 'skips' });
// The 200 made-up interviews ("Try it with 200 made-up student interviews").
export const INTERVIEWS = new URL('../../../test-data/studentintervjuer_tverrfaglighet.xlsx', import.meta.url).pathname;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const DAY = 864e5;
const MIN = 6e4;

// The answers' text by id, read from the made-up file the page opened.
// Ids are spreadsheet cells (src/file/columns.js, crossTab.js): R12 is row
// 12 of a one-answer-column file, C5 a cell.
export function textsOf(file, ids) {
  const book = XLSX.readFile(file);
  const sheets = book.SheetNames.map((name) => book.Sheets[name]);
  const answerColumn = (sheet) => {
    const header = XLSX.utils.sheet_to_json(sheet, { header: 1 })[0] ?? [];
    const at = header.findIndex((h) => /^(svar|answer)$/i.test(String(h ?? '').trim()));
    return at < 0 ? null : XLSX.utils.encode_col(at);
  };
  const cellOf = (id) => (/^R\d+$/.test(id) ? null : id);
  const texts = {};
  for (const id of ids) {
    for (const sheet of sheets) {
      const column = cellOf(id) ? null : answerColumn(sheet);
      const cell = sheet[cellOf(id) ?? `${column}${id.slice(1)}`];
      if (cell && typeof cell.v === 'string') { texts[id] = cell.v; break; }
    }
  }
  return texts;
}

// Whose answer each id is, in a file with one answer a row: { id: student }.
// Empty for other files, where the project keeps no first sample.
export function studentsOf(file, ids) {
  const book = XLSX.readFile(file);
  for (const name of book.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(book.Sheets[name], { header: 1 });
    const at = (rows[0] ?? []).findIndex((h) => /^(intervjuid|student|informant|respondent|deltaker)$/i.test(String(h ?? '').trim()));
    if (at >= 0) return Object.fromEntries(ids.filter((id) => /^R\d+$/.test(id)).map((id) => [id, String(rows[Number(id.slice(1)) - 1]?.[at] ?? '')]));
  }
  return {};
}

// Which question each id answers, { id: number }, in a file with one answer
// a row; empty for a file with one column per question.
export function questionsOf(file, ids) {
  const rows = XLSX.utils.sheet_to_json(XLSX.readFile(file).Sheets.Svar ?? {}, { header: 1 });
  const at = (rows[0] ?? []).indexOf('Spørsmålsnr');
  return at < 0 ? {} : Object.fromEntries(ids.map((id) => [id, String(rows[Number(id.slice(1)) - 1]?.[at] ?? '')]));
}

const SETTLE = 500; // ms for the screen to come to rest
const ANSWERS = 15000; // ms at most until a press on a step shows something, as for opening a step
// After a press on a step: whether the app asks before leaving, or opens it.
// Waits for one of the two. Half a second, and once 5 seconds (26 Dec), was
// too short for WebKit on a loaded machine, and the walk stayed on the step
// with the question open.
export async function asksFirst(page, label) {
  await page.waitForFunction((want) => document.querySelector('#nextWarnGo')?.getClientRects().length
    || document.querySelector('#stepName')?.textContent.trim() === want, label, { timeout: ANSWERS }).catch(() => {});
  await sleep(SETTLE);
  return Boolean(await page.locator('#nextWarnGo').filter({ visible: true }).count());
}

// Opens the step with this label from the list of steps.
async function openStep(page, label) {
  const step = page.locator(`.route .routeStep[data-label="${label}"]`).filter({ visible: true }).first();
  if (!(await step.count())) return false;
  await step.click();
  if (await asksFirst(page, label)) await page.locator('#nextWarnGo').filter({ visible: true }).click();
  await page.waitForFunction((want) => document.querySelector('#stepName')?.textContent.trim() === want, label, { timeout: 15000 }).catch(() => {});
  await sleep(500);
  return true;
}

// De-identify done as a person would: every group of found names replaced
// with numbered placeholders, by its own button, and the words with only a
// capital letter to go by ("Canvas") left as they are.
async function deidentifyAll(page) {
  if (!(await openStep(page, 'De-identify'))) return 0;
  const pressEach = async (button) => {
    let pressed = 0;
    for (; pressed < 40; pressed++) {
      const next = page.locator(button).filter({ visible: true }).first();
      if (!(await next.count())) break;
      await next.click();
      await sleep(250);
    }
    return pressed;
  };
  const replaced = await pressEach('[data-group-replace]:not([data-weak])');
  return replaced + await pressEach('[data-group-not]');
}

// Nelson (2020): the clusters come first, so the page finds them, in the
// answers about working with other fields (all questions together give
// three clusters too wide to name). Done when the clusters can be named.
const CLUSTERED_QUESTION = '2';
async function findClusters(page) {
  if (!(await openStep(page, 'Pattern detection'))) return;
  const find = page.getByRole('button', { name: /^Find / }).filter({ visible: true }).first();
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Find /.test(b.innerText.trim()) && b.getClientRects().length && !b.disabled), null, { timeout: 600000 });
  await page.locator('.ctFirstSettings summary').click();
  await page.locator('#ctQuestion').selectOption(CLUSTERED_QUESTION);
  await find.click();
  await page.getByRole('button', { name: /^Name it$/ }).filter({ visible: true }).first().waitFor({ timeout: 600000 });
  await sleep(500);
}

// Fills the project open in the page with a returning project, reloads,
// and opens it again where the work was. file: the made-up file the page
// opened. onReload: called just before the reload, which can come half a
// minute after the start. False when no answers are open.
export async function fillReturning(page, { kind = RETURNING.PLAUSIBLE, file = INTERVIEWS, onReload = () => {} } = {}) {
  if (kind === RETURNING.PLAUSIBLE) {
    await deidentifyAll(page);
    await findClusters(page); // only where the method has the step
  }
  await page.getByRole('button', { name: 'Overview' }).filter({ visible: true }).first().click();
  await sleep(800);
  const ids = await page.$$eval('.gridOpen', (bs) => bs.flatMap((b) => b.dataset.ids.split(' ')));
  if (!ids.length) return false;
  const key = await page.evaluate(() => Object.keys(localStorage).find((k) => /^temakart:/.test(k)));
  const saved = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const project = buildReturning({ ids, texts: textsOf(file, ids), students: studentsOf(file, ids), questions: questionsOf(file, ids), saved: saved.project, kind, now: Date.now() });
  await page.evaluate(({ k, project }) => {
    const v = JSON.parse(localStorage.getItem(k));
    v.project = project;
    v.read = project.readAnswers; v.current = project.currentAnswer;
    localStorage.setItem(k, JSON.stringify(v));
  }, { k: key, project });
  onReload();
  await page.reload();
  await page.waitForSelector('#stepHead, .atHome', { timeout: 30000 });
  const go = page.getByRole('button', { name: /^Continue at / }).filter({ visible: true }).first();
  if (await go.count()) await go.click();
  await page.waitForSelector('#stepHead', { timeout: 30000 });
  return true;
}

// The categories a person could make of these codes: one per planted theme
// (test-data/README.md), in plain words. Codes with no theme stay loose.
const CATEGORIES = [
  ['T1', 'Language between fields'], ['T2', 'Sharing the work'], ['T3', 'Unclear assessment'], ['T4.1', 'Growing as a person'],
  ['T4.2', 'Learning to cooperate'], ['T4.3', 'Real problems'], ['T5', 'Interdisciplinarity on paper'], ['T6', 'Who I am in my field'],
  ['T7', 'Practical obstacles'], ['T8', 'Status between fields'],
];
const COLOURS = ['--hl1', '--hl2', '--hl3', '--hl4', '--hl5'];

// The project, as the app saves it (Project.toJSON). saved: the project the
// page holds (its method and setup are kept). Pure and the same on every
// run for the same arguments, so pictures can be compared.
export function buildReturning({ ids, texts, students = {}, questions = {}, saved = {}, kind = RETURNING.PLAUSIBLE, now }) {
  const plausible = kind === RETURNING.PLAUSIBLE;
  const sessions = [now - 35 * DAY, now - 28 * DAY, now - 21 * DAY, now - 14 * DAY];
  // The first sample the method drew is kept, finished in the first coding
  // session. Dropping it made a person who had never worked on a sample, so
  // judges found faults the app has not (plan 7).
  const drawn = new Set(saved.firstSample?.students?.map(String) ?? []);
  const inSample = (id) => drawn.has(students[id]);
  const sampled = ids.some(inSample);
  const sampleDone = sessions[1] + 150 * MIN;
  // The route check fills the skipping project first, then this one on top.
  const { categories, codes: oldCodes, codeCards, ...setUp } = saved;
  const project = Project.fromJSON({ ...setUp, firstSample: sampled ? { ...saved.firstSample, done: true, doneAt: sampleDone } : null });
  const method = project.method ?? { id: 'ta', kind: 'reflexive' };
  // Methods whose work is done to the end when done in order.
  const variant = plausible ? workOf(method) : null;
  const steps = routeOf(project);
  // Where the person stopped: the main coding step (after preliminary
  // coding and a reliability test, where the method has them first).
  const codingAt = Math.max(steps.findIndex((s) => s.tool === 'readCode'), steps.findIndex((s) => s.tool === 'preliminaryCoding'));
  const has = (tool) => steps.slice(0, codingAt).some((s) => s.tool === tool);
  // Plan 4, week 3 (handoff 2): the categories are filled, so a person who
  // goes in order has also done the steps between coding and categories:
  // focused codes (Charmaz 2014) and the second coding of a sample
  // (Mayring 2014). Without them the in-order project marked them skipped.
  const categoriesAt = steps.findIndex((s) => s.tool === 'categories');
  const between = (tool) => steps.slice(codingAt + 1, categoriesAt).some((s) => s.tool === tool);
  const log = [];
  const note = (at, text) => log.push({ at, text });

  // Read and coded in file order, as a person goes; stopped three quarters
  // of the way through (the skipping project at the same place).
  // The ids come grouped as the Overview's grid draws them; a person reads
  // in file order (row by row), which is student by student here.
  const cell = (id) => { const m = /^([A-Z]*)(\d+)$/.exec(id) ?? []; return [Number(m[2] ?? 0), m[1] ?? '']; };
  const inFile = [...ids].sort((a, b) => { const [ra, ca] = cell(a); const [rb, cb] = cell(b); return ra - rb || ca.length - cb.length || ca.localeCompare(cb); });
  // The first sample's answers come before the remaining ones.
  const order = [...inFile.filter(inSample), ...inFile.filter((id) => !inSample(id))];
  if (sampled) note(sampleDone, `Coding the remaining answers, after the first sample of ${drawn.size} students`);
  const stop = variant ? order.length : Math.floor(order.length * 0.75);
  const read = order.slice(0, stop);
  // Where an answer gets one value of each variable (Krippendorff, Mayring
  // deductive) the app takes the old value off, so the project has one too.
  const { exclusive } = rulesOf(method);
  const oneValueEach = (found) => (exclusive ? found.filter((c, k) => !c.theme || found.findIndex((other) => other.theme === c.theme) === k) : found);
  const codes = {}; const times = {}; const entries = {};
  const codesOf = variant?.codesFor ?? ((text) => codesFor(text));
  const made = new Map();
  read.forEach((id, k) => {
    const found = oneValueEach(codesOf(texts[id] ?? ''));
    if (!found.length) return;
    const at = sessions[1 + Math.min(2, Math.floor((k / stop) * 3))] + (k % 200) * 0.7 * MIN;
    codes[id] = found.map((c) => c.code);
    entries[id] = found;
    times[id] = Object.fromEntries(found.map((c) => [c.code.toLowerCase(), at]));
    for (const c of found) if (!made.has(c.code)) { made.set(c.code, c); note(at, `Made the code “${c.code}”`); }
  });
  if (variant?.onParts) for (const id of read) codeParts(project, id, texts[id] ?? '', entries[id] ?? []);
  else project.codes = project.codes.constructor.fromJSON(codes);
  project.codingTimes = project.codingTimes.constructor.fromJSON(times);
  project.readAnswers = new Set(read);
  project.judgedAnswers = new Set(read); // opened and left behind, coded or not
  // Where the method codes twice (framework: Coding, then Indexing), the
  // framework was written after the first sample, or without one after two
  // of the three coding sessions.
  if (isLaterCoding(steps, codingAt)) project.laterAnswers = new Set(sampled ? read.filter((id) => !inSample(id)) : read.slice(Math.ceil((stop * 2) / 3)));
  project.currentAnswer = read[read.length - 1] ?? null;

  // The steps before coding, in order, or skipped.
  if (plausible) {
    project.familiarisation.seen = new Set(order);
    if (has('familiarisation')) note(sessions[0] + 60 * MIN, 'Read every answer in Familiarisation');
  } else {
    // A tenth of the students read (Familiarisation counts students):
    // their answers are the first in the file.
    project.familiarisation.seen = new Set(order.slice(0, Math.ceil(order.length / 10)));
  }
  if (plausible && rulesOf(method).condense === 'on') {
    for (const [id, list] of Object.entries(codes)) condense(project.judgements, wholeUnit(id), made.get(list[0]).condensed, new Date(times[id][list[0].toLowerCase()]).toISOString());
  }

  // A round of revision, said in the audit trail as it happened.
  const used = [...made.keys()];
  const fromData = used.some((c) => made.get(c).theme === 'T1');
  if (plausible && fromData) {
    note(sessions[2] + 30 * MIN, `Merged “language trouble” into “${used.find((c) => made.get(c).theme === 'T1')}”`);
    note(sessions[2] + 32 * MIN, `Renamed “assessment” to “${used.find((c) => made.get(c).theme === 'T3') ?? used[1]}”`);
  }
  const byUse = used.map((c) => [c, Object.values(codes).filter((l) => l.includes(c)).length]).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  // Where the codebook is a step before coding, every code is defined
  // when done in order; elsewhere the bigger codes are.
  const defined = variant ? [] : byUse.slice(0, plausible ? (has('codeCards') ? byUse.length : 30) : 6);
  project.codeCards = project.codeCards.constructor.fromJSON(Object.fromEntries(defined.map((c) => [c, { definition: `The student says: ${made.get(c).condensed.toLowerCase()}.`, example: null, rule: '', versions: [], fromCodebook: false, origin: '' }])));

  // Categories, one per theme the codes came from.
  const groups = CATEGORIES.map(([theme, name], i) => ({ id: `c${i + 1}`, name, colour: COLOURS[i % COLOURS.length], codes: used.filter((c) => made.get(c).theme === theme), difference: '', parent: null })).filter((g) => g.codes.length);
  if (!variant) project.categories = project.categories.constructor.fromJSON({ categories: plausible ? groups : groups.slice(0, 4), pairs: {}, next: groups.length + 1 });

  // Reliability where the method tests it before the main coding: the
  // sample coded a second time on one's own (intracoder agreement, Mayring
  // 2014), the second coding a little different from the first, as it is.
  // Where the method tests it after coding, the test is still to come.
  const testsAgreement = has('intercoder') || between('intercoder');
  if (plausible && testsAgreement && !variant) {
    const codedIds = order.filter((id) => codes[id] && !inSample(id));
    setSample(project, codedIds, Math.min(50, codedIds.length), { skip: sampled ? [...drawn] : [] });
    project.coders.alone = true;
    project.finalCoders.alone = true;
    recodeSample(project, sessions[2] + 90 * MIN);
    project.coders.sample.ids.forEach((id, k) => {
      const again = k % 9 === 4 ? codes[id].slice(0, 1) : codes[id];
      for (const code of again) project.codes.add(id, code);
      project.readAnswers.add(id);
    });
  }

  // Focused coding where the method has it before categories: the biggest
  // codes chosen as focused codes, and the next ones grouped under them.
  if (plausible && between('focusedCoding')) {
    const focused = byUse.slice(0, 8);
    for (const code of focused) project.focused.choose(code);
    byUse.slice(8, 24).forEach((code, k) => {
      const under = focused.find((f) => made.get(f).theme === made.get(code).theme) ?? focused[k % focused.length];
      project.focused.groupUnder(code, under);
    });
    note(sessions[3] + 20 * MIN, `Chose ${focused.length} focused codes`);
  }

  // Memos, dated, about the work as it was done.
  const memo = (id, at, about, text) => ({ id, at, about, text });
  const skipped = plausible ? [] : steps.slice(0, Math.max(0, codingAt)).map((s) => s.label);
  project.memos = project.memos.constructor.fromJSON({ memos: [
    memo('m1', sessions[1] + 20 * MIN, { kind: 'project', ref: null }, plausible
      ? 'Read everything twice before coding. First impression: language between fields comes up far more than I expected.'
      : `Went straight to coding to get started. Not done yet: ${skipped.join(', ')}. Must do De-identify before anything leaves my computer.`),
    ...(byUse.length ? [memo('m2', sessions[2] + 40 * MIN, { kind: 'code', ref: byUse[0] }, `“${byUse[0]}” is the biggest code so far. Check that I am not reading every complaint about meetings into it.`)] : []),
    memo('m3', sessions[3] + 110 * MIN, { kind: 'project', ref: null }, variant ? 'Went through every answer. The last ones said little that was new to me.' : `Went through ${stop} of ${order.length.toLocaleString('en-GB')} answers so far and coded ${Object.keys(codes).length}; the rest said nothing I code. Next: the last ${order.length - stop} answers, then look again at the small codes.`),
  ], next: 4 });

  // What a person who goes in order writes before coding, where the method
  // has the step: what they expect to find, and that the counts will be
  // described without tests (Neuendorf 2017 allows a descriptive study).
  if (plausible && has('preconceptions')) project.expectation = { text: 'I expect students to praise interdisciplinarity in general and complain about group work in practice.', at: sessions[0] + 5 * MIN };
  if (plausible && has('hypotheses')) project.hypotheses.describeOnly = sessions[0] + 10 * MIN;
  // Mayring 2014: the selection criterion and level of abstraction are
  // written before categories are formed.
  if (plausible && rulesOf(method).relevance === 'selection criterion') {
    project.selection = { criterion: 'What students say about working with students from other fields', abstraction: 'Concrete experiences in plain words, not general opinions' };
    project.selectionAt = sessions[0] + 15 * MIN;
    if (sampled) { // looked at after the first sample, and left as it was
      project.revisedAt = sampleDone + 20 * MIN;
      note(project.revisedAt, 'Looked at the selection criterion, the level of abstraction and the categories after a first part of the answers, and left them as they were');
    }
  }

  if (variant) workToTheEnd(variant, { project, ids: order, texts, students, questions, codes, found: entries, made, sessions, log: (entry) => log.push(entry), forget: (text) => { const k = log.findIndex((e) => e.text === text); if (k >= 0) log.splice(k, 1); } });

  // Which steps hold work: the steps up to coding whose work this project
  // holds, when done in order; only coding when the others were skipped.
  const HELD = new Set(['deidentify', 'familiarisation', 'preconceptions', 'hypotheses', 'codeCards', 'intercoder', 'preliminaryCoding', 'readCode']);
  if (plausible) { if (between('focusedCoding')) HELD.add('focusedCoding'); if (between('intercoder')) HELD.add('intercoder'); }
  const reached = variant ? steps.length - 1 : plausible ? Math.max(codingAt, categoriesAt - 1) : codingAt;
  const worked = plausible ? steps.slice(0, reached + 1).filter((s) => variant || HELD.has(s.tool)) : steps.slice(codingAt, codingAt + 1);
  project.workedSteps = new Set(worked.map((s) => s.label));
  project.visitedSteps = new Set(steps.slice(0, reached + 1).map((s) => s.label));
  // Both are places in the route, as numbers. A name here was read as no
  // step at all, so the return opened on step 1 (plan 5, week 6).
  if (variant) { project.step = reached; project.workStep = reached; project.leftAtStop = ''; }
  else if (codingAt >= 0) { project.step = codingAt; project.workStep = codingAt; project.leftAtStop = `${order.length - stop} answers left`; }

  // The audit trail: the method chosen, then the work, in time order.
  const json = project.toJSON();
  const kept = (saved.history ?? []).filter((e) => e.about === 'method').map((e) => ({ ...e, at: sessions[0] - 2 * MIN }));
  const deid = plausible ? (saved.history ?? []).filter((e) => /placeholder|De-identif|Replaced/i.test(e.text)).map((e) => ({ ...e, at: sessions[0] + 20 * MIN })) : [];
  const reliability = plausible && testsAgreement && !variant ? [{ at: sessions[2] + 90 * MIN, text: `Reliability sample: the first ${json.coders.sample.ids.length} coded answers, coded again on my own` }] : [];
  const runs = plausible ? (saved.history ?? []).filter((e) => /^(Clustering|Topic model): /.test(e.text)).map((e) => ({ ...e, at: sessions[0] + 40 * MIN })) : [];
  json.history = [...kept, ...runs, ...deid, ...log, ...reliability].sort((a, b) => a.at - b.at);
  return json;
}
