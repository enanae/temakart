// Design round 11 (6 Dec 2026): screens fit datasets of many short survey
// answers (median 15 words, many of 1 to 4 words), not only interviews.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { ownWordsOf, OWN_WORDS_BELOW } from '../src/core/frameworkMatrix.js';
import { sourceOf } from './sourceText.js';
import { allCss } from './lib/css.js';

const SRC = new URL('../src/', import.meta.url).pathname;
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

test('a framework cell counts a short answer as the student’s own words', () => {
  assert.equal(OWN_WORDS_BELOW, 12);
  assert.equal(ownWordsOf([{ text: ' Nye venner. ' }]), 'Nye venner.');
  assert.equal(ownWordsOf([{ text: 'Samarbeid' }, { text: 'tid' }]), 'Samarbeid · tid');
  assert.equal(ownWordsOf([{ text: 'en to tre fire fem seks sju åtte ni ti elleve tolv' }]), null);
  assert.equal(ownWordsOf([{ text: '' }]), null);
});

test('one-sentence answers get no underline and no sentence-keys line', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /if \(!hasSentences\(item\.text\)\) return null;\s*const closest = closestSentence/);
  assert.match(src, /\$\{sentences \? ws\.project\.words`<p class="small" id="partKeys">/);
});

test('screens say “answers”, not “interview”, about one student’s text', () => {
  const files = [];
  const walk = (dir) => readdirSync(dir).forEach((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path); else if (name.endsWith('.js')) files.push(path);
  });
  walk(SRC);
  const said = /Show the whole interview|anyone else.s interview|the interview text|'an interview'/;
  const hits = files.filter((f) => said.test(readFileSync(f, 'utf8')));
  assert.deepEqual(hits, []);
});

test('round 12: similar answers come right after a short cloud of codes, coverage after them', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  // Design round 13: in the short-answer list on a narrow screen the similar answers follow the row instead.
  // Design round 19: on a phone or iPad the similar answers come before the list of your codes.
  // Design round 32: one panel beside the answer, Similar answers or Your codes; coverage after it.
  assert.match(src, /similarInRow \? `\$\{besideCode\(ws\) \? '' : ws\.project\.words\('<h2>Your codes<\/h2>'\)\}\$\{codesView\(ws\)\}` : sidePanel\(ws\)\}\s*\$\{searchOpen\(ws\) \? '' : varietyBar\(ws\)\}/);
  assert.doesNotMatch(src, /mineRow/);
  assert.doesNotMatch(allCss(), /\.mineRow/);
});

test('shape check: a project left on the old similar step reopens on the reading step before it', async () => {
  const { routeOf } = await import('../src/core/route.js');
  const { moveSavedStep } = await import('../src/core/stepMigration.js');
  const { presetFor } = await import('../src/core/methods.js');
  const preset = presetFor('fw', 'gale');
  const project = { method: { id: 'fw', kind: 'gale', called: preset.called, tools: {} }, help: preset.help };
  const old = routeOf(project, { withSimilarStep: true, compareEarly: true });
  project.step = old.findIndex((s) => s.tool === 'similar');
  const after = old[project.step + 1].tool;
  moveSavedStep(project, Date.now(), 6);
  assert.equal(routeOf(project)[project.step].label, 'Indexing');
  const later = { ...project, step: old.findIndex((s) => s.tool === after) };
  moveSavedStep(later, Date.now(), 6);
  assert.equal(routeOf(later)[later.step].tool, after, 'later steps keep their place');
  const saved7 = { ...project, step: 3 };
  moveSavedStep(saved7, Date.now(), 7);
  assert.equal(saved7.step, 3, 'work saved with routes version 7 is not moved');
});

test('shape check: the map of all answers is on wherever similar answers are', async () => {
  const { toolOn } = await import('../src/core/route.js');
  const { presetFor } = await import('../src/core/methods.js');
  for (const [id, kind] of [['fw', 'gale'], ['dca', 'hsiehShannon'], ['ta', 'codebook']]) {
    const p = presetFor(id, kind);
    assert.equal(toolOn({ method: { id, kind, tools: {} }, help: p.help }, 'wholeMap'), true, id);
  }
  assert.equal(toolOn({ method: { id: 'ta', kind: 'reflexive', tools: {} }, help: 'after' }, 'wholeMap'), false);
  assert.equal(toolOn({ method: { id: 'fw', kind: 'gale', tools: { wholeMap: false } }, help: 'while' }, 'wholeMap'), false, 'the person’s switch wins');
});

test('shape check: the data overview counts lengths, short answers and lists, never text', async () => {
  const { dataShape, isList } = await import('../src/core/dataShape.js');
  const answers = [
    { personId: 'a', question: 'q1', text: 'Samarbeid' },
    { personId: 'a', question: 'q2', text: '- tid\n- språk' },
    { personId: 'b', question: 'q1', text: 'Vi lærte mye av hverandre og fant nye måter å jobbe sammen på i gruppa.' },
  ];
  const shape = dataShape(answers);
  assert.equal(shape.answers, 3);
  assert.equal(shape.students, 2);
  assert.equal(shape.short, 2);
  assert.equal(shape.lists, 1);
  assert.deepEqual(shape.bands, [2, 0, 1, 0, 0]);
  assert.deepEqual(shape.questions.map((q) => [q.question, q.answers]), [['q1', 2], ['q2', 1]]);
  assert.ok(!JSON.stringify(shape).includes('Samarbeid'), 'no answer text');
  assert.equal(isList('1. en\n2. to'), true);
  assert.equal(isList('Bare en linje - med strek'), false);
});

test('shape check: similar answers carry a small map and an Apply code button for the last code', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /<div class="nearMap" id="nearMap"><\/div>/);
  assert.match(src, /data-apply="\$\{j\}"/);
  assert.match(src, /<div class="cards" data-arrows role="group"/);
  assert.match(sourceOf('ui/coding/codingWorkspace.js'), /applyCode\(j, code, focus\b/);
  assert.match(read('ui/methodScreen.js'), /\$\{current \|\| shapeShown \? '' : shapeHtml\(shape, nameOf\)\}/);
});

test('one model: Theme suggestions work on codes, so method routes never open the reading screen', async () => {
  const { routeOf, SCREENS } = await import('../src/core/route.js');
  const { METHODS, presetFor } = await import('../src/core/methods.js');
  for (const method of METHODS) {
    for (const variant of method.kinds) {
      const p = presetFor(method.id, variant.id);
      const route = routeOf({ method: { id: method.id, kind: variant.id, tools: {} }, help: p.help });
      assert.ok(route.every((s) => s.home.screen !== SCREENS.READING), `${method.id}/${variant.id} opens the reading screen`);
    }
  }
  const ta = presetFor('ta', 'codebook');
  const growStep = routeOf({ method: { id: 'ta', kind: 'codebook', tools: {} }, help: ta.help }).find((s) => s.tool === 'growTheme');
  assert.equal(growStep.home.tab, 'challenge', 'Theme suggestions open “close in meaning, but not coded”');
});

test('one model: a codebook project saved on the old similar step reopens on the reading step before it', async () => {
  const { routeOf } = await import('../src/core/route.js');
  const { moveSavedStep } = await import('../src/core/stepMigration.js');
  const { presetFor } = await import('../src/core/methods.js');
  const p = presetFor('ta', 'codebook');
  const project = { method: { id: 'ta', kind: 'codebook', tools: {} }, help: p.help };
  // Relate came in with routes version 16; the old route was without it.
  const old = routeOf({ ...project, method: { ...project.method, tools: { relate: false } } }, { withSimilarStep: true, before16: true });
  const growAt = old.findIndex((s) => s.tool === 'growTheme');
  const onGrow = { ...project, step: growAt };
  moveSavedStep(onGrow, Date.now(), 8);
  assert.equal(routeOf(onGrow)[onGrow.step].tool, 'growTheme', 'later steps keep their place');
  const onSimilar = { ...project, step: old.findIndex((s) => s.tool === 'similar') };
  moveSavedStep(onSimilar, Date.now(), 8);
  assert.equal(routeOf(onSimilar)[onSimilar.step].tool, 'readCode');
});

test('one model: old themes become codes once, with a line in the audit trail', async () => {
  const { carryThemesIntoCodes, ThemeBook } = await import('../src/core/themes.js');
  const { Project } = await import('../src/core/project.js');
  const project = new Project({ name: 't' });
  project.chooseMethod({ id: 'ta', kind: 'codebook', called: 'themes', help: 'while', label: 'Codebook thematic analysis' });
  const book = new ThemeBook();
  const theme = book.create('Working with others', 'a1#0');
  theme.members.add('a2#0');
  const answerOf = (unit) => unit.split('#')[0];
  assert.equal(carryThemesIntoCodes(project, book, answerOf), 1);
  assert.equal(carryThemesIntoCodes(project, book, answerOf), 0, 'only once');
  assert.equal(Project.fromJSON(project.toJSON()).themesCarried, true);
});

test('design round 14: Compare groups comes after the categories, right before the report, unless the method places it', async () => {
  const { routeOf } = await import('../src/core/route.js');
  const { METHODS, presetFor } = await import('../src/core/methods.js');
  for (const method of METHODS) {
    for (const kind of method.kinds) {
      const named = kind.steps.some(([, tool]) => tool === 'compare');
      const route = routeOf({ method: { id: method.id, kind: kind.id, tools: {} }, help: presetFor(method.id, kind.id).help }).map((s) => s.tool);
      if (!route.includes('compare') || named) continue;
      assert.equal(route.indexOf('compare'), route.lastIndexOf('report') - 1, `${method.id}/${kind.id}`);
    }
  }
});

test('design round 14: a project saved on a step after the early Compare groups keeps its step', async () => {
  const { routeOf } = await import('../src/core/route.js');
  const { moveSavedStep } = await import('../src/core/stepMigration.js');
  const { presetFor } = await import('../src/core/methods.js');
  const project = { method: { id: 'fw', kind: 'gale', tools: {} }, help: presetFor('fw', 'gale').help };
  const old = routeOf(project, { compareEarly: true }).map((s) => s.tool);
  for (const tool of ['compare', 'frameworkMatrix', 'categories']) {
    const saved = { ...project, step: old.indexOf(tool) };
    moveSavedStep(saved, Date.now(), 9);
    assert.equal(routeOf(saved)[saved.step].tool, tool);
  }
});

test('design round 14: one mark per student, the same width across a table, so small groups look small', async () => {
  const { stripHtml, studentWidth } = await import('../src/ui/groupStrip.js');
  const unit = studentWidth(52);
  assert.ok(unit >= 1.5 && unit * 52 <= 120);
  const small = stripHtml({ count: 3, read: 7, size: 7 }, unit, '--hl1');
  const big = stripHtml({ count: 20, read: 42, size: 52 }, unit, '--hl1');
  const width = (html) => [...html.matchAll(/width:([\d.]+)px/g)].reduce((sum, m) => sum + Number(m[1]), 0);
  assert.ok(Math.abs(width(big) / width(small) - 52 / 7) < 0.05);
  assert.match(small, /aria-hidden="true"/);
  const src = readFileSync(new URL('../src/ui/coding/compareTab.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /tint\(|data-student/, 'no shading by share, no dot buttons');

});

test('the coding list draws only the answers near the open one, the rest one press away (speed on weak phones)', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /const NEAR = \d+;/);
  assert.match(src, /listItems\(ws, rows, hereLi\)/);
  assert.match(src, /data-whole-list/);
});

test('semantic search in every method: the code chip opens answers close to the code, one search', () => {
  const read = (f) => readFileSync(new URL(`../src/ui/coding/${f}`, import.meta.url), 'utf8');
  assert.match(sourceOf('ui/coding/readCodeTab.js'), /openSuggestions\(ws\.peekCode\)/);
  assert.match(sourceOf('ui/coding/codingWorkspace.js'), /openSuggestions\(code\) \{/);
  assert.match(read('codebookTab.js'), /ws\.keepsCodebook\(\) \|\| rule/, 'no coding rule field where the method keeps no codebook');
});

test('design round 17: the overview opens on where you stopped and your last session, no codebook box; the method list is not pushed down', () => {
  const home = readFileSync(new URL('../src/ui/coding/homeTab.js', import.meta.url), 'utf8');
  assert.match(home, /\$\{lastTimeHtml\(ws\)\}\s*<div class="homeCols">/, 'one box at the top');
  assert.doesNotMatch(home, /homeCodebook|homeSession/, 'no codebook box, no separate last-session box');
  assert.match(home, /const MEMOS_SHOWN = 1;/);
  const method = readFileSync(new URL('../src/ui/methodScreen.js', import.meta.url), 'utf8');
  assert.match(method, /\$\{current \|\| shapeShown \? '' : shapeHtml\(shape, nameOf\)\}/, 'the shape sits above the method list only when given');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(main, /shapeShown: Boolean\(file\.shapeShown\)/, 'design round 42: files checked on the column check, where the shape is open, do not show it again above the methods (design round A3: the shape still says Your file)');
  assert.doesNotMatch(readFileSync(new URL('../src/ui/dataShapeView.js', import.meta.url), 'utf8'), /<details/, 'design round 42: the shape is open, not folded');
});

test('first-session study: the coding list opens on the answer being coded, no rows before it, one Show all button', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /return \{ shown: rows\.slice\(at, to\), hidden: rows\.length - \(to - at\) \};/);
  assert.doesNotMatch(src, /earlier answer/, 'no rows drawn above the open answer');
  assert.match(src, /<div class="side pane" id="side">\s*\$\{sideReadHtml\(ws\)\}/, 'Ane, 7 Dec: the Read list sits at the top of the side panel, not above the answer');
  assert.match(src, /<div class="readBar">\s*<div class="nav moveBar">/, 'only the moves sit over the answer');
  assert.match(src, /<div class="codesSlot\$\{coded \? '' : ' noCodes'\}">/, 'no empty codes block before the first code');
});

test('first-session study, causes 2 and 3: the cell check is folded, setup text said once, the phone header is one row', () => {
  const table = readFileSync(new URL('../src/ui/tableScreen.js', import.meta.url), 'utf8');
  assert.doesNotMatch(table, /<details/, 'design round 25: the sheet itself is the check, open; no drawing, no fold');
  assert.match(table, /setupBar">[\s\S]*id="wrong"/, 'This is wrong sits in the setup bar');
  const deid = readFileSync(new URL('../src/ui/deidentifyStep.js', import.meta.url), 'utf8');
  assert.match(deid, /similar answers are found from the original words/, 'the privacy facts stay exactly true');
  assert.match(allCss(), /\.stepOf\{position:absolute;width:1px/);
});

test('design round 21 and 32: with categories, the codes are grouped under their categories beside the answer (no second list)', () => {
  const src = sourceOf('ui/coding/readCodeTab.js');
  assert.match(src, /<li class="codeGroup"><span class="mineGroup small"/);
  assert.match(src, /In no \$\{g\.one\} yet/);
});

test('round 9, problem 1: clusters wait in place while the computer reads; the list never re-orders under a reader', async () => {
  const src = readFileSync(new URL('../src/ui/coding/familiariseTab.js', import.meta.url), 'utf8');
  assert.match(src, /const waiting = chosen === ORDERS\.SIMILAR && !ready && !ws\.meaningStatus\.error;/);
  assert.match(src, /\$\{waiting \? waitingHtml\(ws\)/, 'no list drawn while waiting');
  assert.doesNotMatch(src, /\(when ready\)/, 'clusters can be chosen while the computer reads');
  const { MeaningStatus } = await import('../src/ui/meaningStatus.js');
  const status = new MeaningStatus({ querySelectorAll: () => [] });
  let told = false;
  status.onFailed = () => { told = true; };
  status.failed(new Error('no model'));
  assert.equal(status.error?.message, 'no model');
  assert.ok(told, 'a failure lets the waiting step fall back to file order');
});

test('design round 35: the Report opens on the results; the draft and the exports are one project sheet, reachable from every step', () => {
  const src = readFileSync(new URL('../src/ui/reportStep.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /data-fold="draft"|data-fold="exports"/, 'no longer folded inside the last step');
  // Removal and merge audit (9 Dec): the Report step no longer has its own
  // copy of the door; the one beside Method, Memos and Audit trail serves.
  assert.doesNotMatch(src, /id="reportOutputs"/, 'one door to the sheet, not two on the Report step');
  assert.match(src, /export function renderOutputs\(box, ws, draw\)/);
  const bar = readFileSync(new URL('../src/ui/projectBar.js', import.meta.url), 'utf8');
  assert.match(bar, /id="outputsToggle"[^>]*>Draft and exports</, 'beside Method, Memos and Audit trail');
  for (const ws of ['../src/ui/workspace.js', '../src/ui/coding/codingWorkspace.js']) {
    assert.match(ws.endsWith('codingWorkspace.js') ? sourceOf('ui/coding/codingWorkspace.js') : readFileSync(new URL(ws, import.meta.url), 'utf8'), /outputs: \(box, draw\) => renderOutputs\(box, this, draw\)/, ws);
  }
});
