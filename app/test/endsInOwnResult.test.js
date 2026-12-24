// Design round 55, "Each method ends in its own result" (method review,
// 8 Dec 2026, causes 3 and 9), part 1. Nine of twelve method reviewers
// found their method ending in categories with student counts, and six
// found counts leading where the method warns against reading frequency
// as importance. These pin: counts follow the kind (one switch, logged),
// and the report opens on the kind's own result.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Project } from '../src/core/project.js';
import { countsByDefault } from '../src/core/methods.js';
import { leadOf, productName } from '../src/core/report.js';

const method = (id, kind) => ({ id, kind, called: 'categories', tools: {}, added: [] });
const projectWith = (id, kind) => {
  const p = new Project();
  p.method = method(id, kind);
  return p;
};

test('counts follow the kind: off where the method warns, on where it counts', () => {
  for (const [id, kind] of [['ta', 'reflexive'], ['gt', 'constructivist'], ['phen', 'marton'], ['fw', 'gale'], ['abd', 'timmermans'], ['qca', 'graneheim']]) {
    assert.equal(countsByDefault(method(id, kind)), false, `${id}/${kind}`);
  }
  for (const [id, kind] of [['quant', 'krippendorff'], ['sum', 'hsiehShannon'], ['ta', 'reliability'], ['dca', 'hsiehShannon'], ['qca', 'mayringInductive'], ['gt', 'computational']]) {
    assert.equal(countsByDefault(method(id, kind)), true, `${id}/${kind}`);
  }
  assert.equal(countsByDefault(null), true, 'a project from before methods counts as before');
});

test('one switch shows the counts again, is kept with the project and written in the audit trail', () => {
  const p = projectWith('ta', 'reflexive');
  assert.equal(p.countsShown(), false);
  assert.ok(p.setShowCounts(true));
  assert.ok(!p.setShowCounts(true), 'no change, no entry');
  assert.equal(Project.fromJSON(JSON.parse(JSON.stringify(p))).countsShown(), true);
  assert.ok(p.history.entries.some((e) => e.text === 'Showed student counts in Grouping and in the report'));
  assert.equal(Project.fromJSON({}).showCounts, null, 'old projects keep the kind’s default');
});

test('the report opens on the kind’s own result', () => {
  const gt = projectWith('gt', 'constructivist');
  assert.deepEqual(leadOf(gt), ['relations']);
  // Plan 4, week 3 (teachers): Charmaz's words for the constructivist kind;
  // Strauss and Corbin's kind keeps the core category.
  assert.match(productName(gt), /^Theoretical categories, how they relate/);
  assert.match(productName(projectWith('gt', 'straussian')), /^Theory: the core category/);
  const abd = projectWith('abd', 'timmermans');
  assert.deepEqual(leadOf(abd), ['surprises', 'explanations']);
  assert.match(productName(abd), /^Surprises for each theory/);
  assert.deepEqual(leadOf(projectWith('ta', 'reflexive')), []);
});

// Part 2: the kind's own result is written with the same writing tool.
import { findingSubjects } from '../src/core/findings.js';
import { setText, placeQuote, analysisOf } from '../src/core/analysis.js';
import { findingsFileTexts } from '../src/core/reportFiles.js';

test('each kind writes about its own unit: storyline, surprises per theory, interpretation, meaning per term', () => {
  assert.deepEqual(findingSubjects(projectWith('gt', 'constructivist')).map((s) => s.id), ['storyline']);
  assert.deepEqual(findingSubjects(projectWith('gt', 'computational')), [], 'Nelson writes about patterns as categories');
  const abd = projectWith('abd', 'timmermans');
  abd.theories.add('Disciplinary identity');
  assert.deepEqual(findingSubjects(abd).map((s) => s.name), ['Surprises for “Disciplinary identity”']);
  assert.deepEqual(findingSubjects(projectWith('fw', 'gale')).map((s) => s.id), ['interpretation']);
  const sum = projectWith('sum', 'hsiehShannon');
  sum.studiedWords = ['fag'];
  assert.deepEqual(findingSubjects(sum).map((s) => s.id), ['word:fag']);
  assert.deepEqual(findingSubjects(projectWith('ta', 'reflexive')), [], 'themes are written under each theme');
});

test('a written finding is kept, its quotes leave with the quote, and its words go through the name check', () => {
  const p = projectWith('gt', 'constructivist');
  const story = p.findings.holder('storyline', 'Storyline');
  setText(story, 0, 'Students juggle time first.');
  const quote = p.chooseQuote({ answerId: 'a1', personId: 'p1', from: 0, to: 5 }, { who: 'student 1', words: 1 });
  placeQuote(story, quote.id);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(p)));
  assert.equal(analysisOf(again.findings.byId('storyline'))[0].text, 'Students juggle time first.');
  p.removeQuote(quote.id, 'student 1');
  assert.ok(!analysisOf(story).some((b) => b.quote === quote.id));
  assert.ok(findingsFileTexts(p, []).some((t) => t.text === 'Students juggle time first.'));
});

// Version 1.1: the setting covers every number of students in Grouping,
// Names and definitions and the list of steps, not only the bars.
test('with Student counts off, no theme or code shows how many students it has', () => {
  for (const file of ['categoriesTab.js', 'reviewTab.js']) {
    const source = readFileSync(new URL(`../src/ui/coding/${file}`, import.meta.url), 'utf8');
    const loose = source.split('\n').filter((line) => /ofStudents\(|class="count students"|num\(ws\.categoryStudents/.test(line) && !/countsShown\(\)/.test(line));
    assert.deepEqual(loose.filter((line) => !/osHead|class="small">\$\{ws\.ofStudents/.test(line)), [], file);
  }
});
