// Design round 9 (6 December 2026, direction B): a kept project opens on
// its overview. It is built from what the project already keeps (audit
// trail, coding times, read answers, codes) and shows no interview text.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { lastSession, dataGrid, codebookCounts, wordCount, SESSION_GAP } from '../src/core/overview.js';
import { Project } from '../src/core/project.js';
import { sourceOf } from './sourceText.js';

const HOUR = 60 * 60 * 1000;

test('the last session is the newest run of entries without a long gap', () => {
  const day = 10 * 24 * HOUR;
  const entries = [
    { at: 0, text: 'Chose the method: thematic analysis' },
    { at: day, text: 'Made the code “teamwork”' },
    { at: day + 20 * 60000, text: 'Made the code “time pressure”' },
    { at: day + 40 * 60000, text: 'Merged “time” into “time pressure”' },
  ];
  const times = { a1: { teamwork: day + 60000 }, a2: { 'time pressure': day + 21 * 60000 }, a3: { teamwork: 1000 } };
  const session = lastSession(entries, times);
  assert.equal(session.start, day);
  assert.equal(session.minutes, 40);
  assert.equal(session.answersCoded, 2, 'the answer coded in an earlier session is not counted');
  assert.deepEqual(session.codesMade, ['teamwork', 'time pressure']);
  assert.equal(session.lastSteps[0], 'Merged “time” into “time pressure”');
  assert.equal(lastSession([]), null);
  assert.ok(SESSION_GAP >= HOUR);
});

test('a code made and removed, merged away or renamed in the session is reported as it ends', () => {
  const entries = [
    { at: 1000, text: 'Made the code “test walk code”' },
    { at: 2000, text: 'Removed the code “test walk code”' },
    { at: 3000, text: 'Made the code “time”' },
    { at: 4000, text: 'Made the code “time pressure”' },
    { at: 5000, text: 'Merged the code “time” into “time pressure” (2 answers)' },
    { at: 6000, text: 'Made the code “teamwrk”' },
    { at: 7000, text: 'Renamed the code “teamwrk” to “teamwork”' },
  ];
  assert.deepEqual(lastSession(entries).codesMade, ['time pressure', 'teamwork']);
});

test('the data table counts answers, read and coded per band of students and question, with no text', () => {
  const answers = [];
  for (let p = 1; p <= 12; p++) for (const q of ['1', '2']) answers.push({ id: `${p}-${q}`, personId: `p${p}`, question: q, text: 'one two three' });
  const numberOf = (id) => String(id.slice(1)).padStart(3, '0');
  const read = new Set(['1-1', '2-1', '11-2']);
  const coded = new Set(['1-1']);
  const grid = dataGrid(answers, numberOf, read, coded);
  assert.deepEqual(grid.questions, ['1', '2']);
  assert.equal(grid.rows.length, 2);
  assert.equal(grid.rows[0].from, '001');
  assert.equal(grid.rows[0].to, '010', 'blind numbers sort as numbers');
  assert.deepEqual({ ...grid.rows[0].cells[0], ids: undefined }, { question: '1', answers: 10, read: 2, coded: 1, ids: undefined });
  assert.equal(grid.rows[1].cells[1].read, 1);
  assert.deepEqual(grid.totals.map((t) => [t.answers, t.read, t.coded, t.medianWords]), [[12, 2, 1, 3], [12, 1, 0, 3]]);
  assert.ok(!JSON.stringify(grid).includes('one two'), 'no interview text');
});

test('words are counted in any script', () => {
  assert.equal(wordCount('Det er 3 år siden, ikke sant?'), 7);
});

test('the codebook counts come from the codes, categories and code cards', () => {
  const project = new Project({ codes: { a1: ['teamwork', 'time'], a2: ['time'] } });
  assert.deepEqual(codebookCounts(project), { codes: 2, categories: 0, loose: 2, undefinedCodes: 2, toDefine: 2 });
});

test('a kept project with work opens on the overview, and the step header opens it', () => {
  const main = fs.readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /const returning = project\.readAnswers\.size > 0 \|\| project\.codes\.names\(\)\.length > 0/);
  assert.match(main, /mountWorkspace\(startStep\(steps, project\.step\), \{ opening: true \}\)/);
  const route = fs.readFileSync(new URL('../src/ui/routeBar.js', import.meta.url), 'utf8');
  assert.match(route, /id="routeToggle"[^>]*>Overview</);
  const exportsSource = fs.readFileSync(new URL('../src/ui/reportExports.js', import.meta.url), 'utf8');
  assert.doesNotMatch(exportsSource, /ws\.changed\(\)/, 'a file saved or looked at is not where the work stopped');
  const home = fs.readFileSync(new URL('../src/ui/coding/homeTab.js', import.meta.url), 'utf8');
  assert.ok(!/\.text\b/.test(home), 'the data and the last session show counts, no answer text (themes: homeFindings.test.js)');
});

test('coding can keep to one question, and the choice is kept and written in the audit trail', async () => {
  const { VarietyTracker } = await import('../src/core/variety.js');
  const tracker = new VarietyTracker([[1, 0], [0, 1], [-1, 0]], [0], 0.7);
  assert.equal(tracker.mostDifferent(), 2);
  assert.equal(tracker.mostDifferent((j) => j === 1), 1, 'only the allowed answers');
  const project = new Project();
  project.codeOneQuestion('3', 'Question 3');
  project.codeOneQuestion('3', 'Question 3');
  assert.equal(project.history.entries.filter((e) => /one question/.test(e.text)).length, 1);
  const again = new Project(JSON.parse(JSON.stringify(project)));
  assert.equal(again.codingQuestion, '3');
  again.codeOneQuestion(null, '');
  assert.equal(again.history.entries.at(-1).text, 'Coding all questions again');
});

test('the tab title names the overview, not the hidden step', async () => {
  const src = fs.readFileSync(new URL('../src/ui/tabTitle.js', import.meta.url), 'utf8');
  assert.match(src, /\.atHome, \.offRoute\) \.homeTitle/);
});

test('re-entry walk: long code lists are cut down and grouped, and Continue goes back to real work', () => {
  const read = sourceOf('ui/coding/readCodeTab.js');
  // Design round 32: every code is a row in the side panel's "Your codes" view, scrolling inside it.
  assert.match(read, /class="codeRows" data-arrows/);
  const book = fs.readFileSync(new URL('../src/ui/coding/codebookTab.js', import.meta.url), 'utf8');
  assert.match(book, /function groupedRows/);
  assert.match(book, /In no category yet/);
  const ws = sourceOf('ui/coding/codingWorkspace.js');
  assert.match(ws, /noteWorkHere\(\{ carriesOn = true \} = \{\}\) \{\n {4}if \(carriesOn\) \{\n {6}this\.workStep = this\.routeNav\.current;/);
  assert.match(ws, /changed\(\{ carriesOn = true, undoable = true \} = \{\}\) \{\n {4}this\.changedInPlace\(\{ carriesOn, undoable \}\);/);
  const exportsSource = fs.readFileSync(new URL('../src/ui/reportExports.js', import.meta.url), 'utf8');
  assert.doesNotMatch(exportsSource, /ws\.changed\(\)/, 'a file saved or looked at is not where the work stopped');
  const home = fs.readFileSync(new URL('../src/ui/coding/homeTab.js', import.meta.url), 'utf8');
  assert.match(home, /at: carryOnFrom\(ws, ws\.workStep \?\? ws\.routeNav\.current\), planned: false/);
  assert.match(home, /ws\.routeNav\.open\(continueTarget\(ws\)\.at, ws\)/); // design round 41: a plan may pick the step
});

test('short answers: familiarisation reads by question when whole interviews are short, in a chosen order', async () => {
  const { Familiarisation, MODES, ORDERS, orderAnswers, SHORT_INTERVIEW } = await import('../src/core/familiarisation.js');
  const { medianInterviewWords } = await import('../src/core/overview.js');
  const short = [];
  for (let p = 0; p < 5; p++) for (const q of ['adv', 'dis']) short.push({ id: `${p}${q}`, personId: `p${p}`, question: q, text: 'kort svar her' });
  assert.equal(medianInterviewWords(short), 6);
  const fam = new Familiarisation();
  assert.equal(fam.modeFor(6), MODES.QUESTION);
  assert.equal(fam.modeFor(SHORT_INTERVIEW + 50), MODES.INTERVIEW);
  fam.mode = MODES.INTERVIEW;
  assert.equal(fam.modeFor(6), MODES.INTERVIEW, 'the person’s choice wins');
  fam.openQuestion('dis');
  const again = new Familiarisation(JSON.parse(JSON.stringify(fam)));
  assert.equal(again.question, 'dis');
  assert.ok(again.questionsRead.has('dis'));
  const answers = [{ id: 'a', text: 'one two three', group: 'HF' }, { id: 'b', text: 'one', group: 'HF' }, { id: 'c', text: 'one two', group: 'SV' }];
  assert.deepEqual(orderAnswers(answers, ORDERS.LENGTH).map((a) => a.id), ['b', 'c', 'a']);
  assert.deepEqual(orderAnswers(answers, ORDERS.SPREAD).map((a) => a.id), ['a', 'c', 'b']);
  const v = { a: [1, 0], b: [0, 1], c: [0.9, 0.1] };
  assert.deepEqual(orderAnswers(answers, ORDERS.SIMILAR, (id) => v[id]).map((a) => a.id), ['a', 'b', 'c'], 'too few answers to cluster keep file order (design round 18)');
  assert.deepEqual(orderAnswers(answers, ORDERS.SIMILAR, () => null).map((a) => a.id), ['a', 'b', 'c'], 'file order before the similar answers are ready');
});

test('Welcome back without a kept file: the press opens the file picker at once (Safari), and the card says why', () => {
  const src = fs.readFileSync(new URL('../src/ui/carryOn.js', import.meta.url), 'utf8');
  assert.match(src, /if \(needsFile\) \{ choose\(key\); return; \}/, 'nothing awaited before the picker opens');
  assert.ok(!/await open\(key\)\)\) choose\(key\)/.test(src), 'never open the picker after an await');
  assert.match(src, /Your work is kept here, but not the data file itself/);
  assert.match(src, /If you choose a different file, it opens as a new project, and this work stays here/);
});

test('phenomenography: an ordered outcome space with levels, and both aspects kept', async () => {
  const { CategoryBook } = await import('../src/core/categories.js');
  const book = new CategoryBook();
  const a = book.create('Working alongside');
  const b = book.create('Combining methods');
  const c = book.create('A new way of seeing');
  assert.deepEqual(book.outcomeOrder().map((x) => x.name), ['Working alongside', 'Combining methods', 'A new way of seeing']);
  assert.ok(book.moveInOrder(c, -1));
  assert.deepEqual(book.outcomeOrder().map((x) => x.id), [a.id, c.id, b.id]);
  assert.equal(book.moveInOrder(a, -1), false, 'the lowest cannot go lower');
  b.sameLevel = true;
  assert.deepEqual(book.levels().map((l) => l.categories.map((x) => x.id)), [[a.id], [c.id, b.id]]);
  book.setAspect(c, 'structural', 'methods in focus');
  book.setAspect(c, 'added', 'sees the field from outside');
  assert.throws(() => book.setAspect(c, 'name', 'x'));
  const again = new CategoryBook(JSON.parse(JSON.stringify(book)));
  assert.deepEqual(again.outcomeOrder().map((x) => x.id), [a.id, c.id, b.id]);
  assert.equal(again.byId(c.id).structural, 'methods in focus');
  book.moveInOrder(b, -1);
  book.moveInOrder(b, -1);
  assert.equal(book.outcomeOrder()[0], b);
  assert.equal(b.sameLevel, false, 'the lowest has nothing below it');
});

test('the data table has at most 8 rows: a square holds more students when there are many (phone length)', async () => {
  const { gridBand } = await import('../src/core/overview.js');
  assert.equal(gridBand(60), 10);
  assert.equal(gridBand(136), 20);
  assert.equal(gridBand(200), 25);
  for (const n of [1, 80, 81, 136, 200, 999]) assert.ok(Math.ceil(n / gridBand(n)) <= 8, String(n));
});

test('a session spent coding with codes already made reports its real length (round 78 re-measure)', () => {
  const day = 10 * 24 * HOUR;
  const entries = [{ at: 0, text: 'Chose the method: thematic analysis' }, { at: day, text: 'Made the code “teamwork”' }];
  const times = {};
  for (let k = 0; k < 100; k++) times[`a${k}`] = { teamwork: day + k * 72000 }; // 100 answers in about two hours
  const session = lastSession(entries, times);
  assert.equal(session.start, day);
  assert.equal(session.minutes, 119);
  assert.equal(session.answersCoded, 100);
});
