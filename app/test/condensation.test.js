// Design round 64 (story B8): condensing answers, relevance marks, the
// residue, the analysis table on screen, and framework charting by
// question. Guards the decisions recorded in design-sketches/condensation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CodeBook } from '../src/core/codes.js';
import { JudgementBook } from '../src/core/judgements.js';
import { condense, condensedOf, markRelevance, relevanceOf, residueOf, unitCounts, meaningUnitsOf, moveCondensedIn, keepsWithoutCode, wholeUnit, partUnit, UNIT_ROLES, REASONS, STRATEGY } from '../src/core/meaningUnits.js';
import { rulesOf, rulesFor, CHANGEABLE } from '../src/core/kindRules.js';
import { levelsOf, examplesOf, shownLevels, unitsOf } from '../src/core/analysisTable.js';
import { questionsOf, questionColumn, isQuestionColumn, columnName } from '../src/core/frameworkMatrix.js';
import { sourceOf } from './sourceText.js';

const answers = [
  { id: 'A1', text: 'Vet ikke' },
  { id: 'A2', text: 'Jeg lærte mye. Men det tok tid.' },
  { id: 'A3', text: 'Samarbeid er bra.' },
];

function books() {
  const codes = new CodeBook();
  const judgements = new JudgementBook();
  codes.keepUncoded = (segment) => keepsWithoutCode(segment, judgements);
  return { codes, judgements };
}

test('a condensed meaning unit is a judgement on the unit, whole answer or part, and empty clears it', () => {
  const { judgements } = books();
  assert.equal(condense(judgements, wholeUnit('A3'), '  Collaboration is good '), true);
  assert.equal(condensedOf(judgements, wholeUnit('A3')), 'Collaboration is good');
  assert.equal(condense(judgements, wholeUnit('A3'), 'Collaboration is good'), false);
  assert.equal(condense(judgements, wholeUnit('A3'), ''), true);
  assert.equal(judgements.size, 0);
});

test('a meaning unit stays without a code: made with M, or holding a condensed text', () => {
  const { codes, judgements } = books();
  const made = codes.addUnit('A2', 0, 14);
  assert.equal(made.unit, true);
  const { segment } = codes.addToSegment('A2', 15, 31, 'time');
  condense(judgements, partUnit(segment), 'took time');
  codes.removeFromSegment(segment.id, 'time');
  assert.deepEqual(codes.segmentsOf('A2').map((s) => s.id), [made.id, segment.id]);
  condense(judgements, partUnit(segment), '');
  codes.remove('A2', 'nothing');
  assert.deepEqual(codes.segmentsOf('A2').map((s) => s.id), [made.id]);
});

test('saved condensed text moves from the segment into the judgement store once', () => {
  const codes = new CodeBook({}, { list: [{ id: 's1', answerId: 'A2', from: 15, to: 31, codes: ['time'], condensed: 'took time' }], next: 2 });
  const judgements = new JudgementBook();
  assert.equal(moveCondensedIn(codes, judgements), 1);
  assert.equal(condensedOf(judgements, { answer: 'A2', segment: 's1' }), 'took time');
  assert.equal(codes.segments[0].condensed, undefined);
  assert.equal(moveCondensedIn(codes, judgements), 0);
});

test('a unit holds one relevance mark at a time, with its reason', () => {
  const { judgements } = books();
  markRelevance(judgements, wholeUnit('A1'), UNIT_ROLES.RELEVANT);
  markRelevance(judgements, wholeUnit('A1'), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER);
  assert.deepEqual({ ...relevanceOf(judgements, wholeUnit('A1')), at: null }, { role: 'not relevant', value: 'non-answer', at: null });
  assert.equal(judgements.size, 1);
  markRelevance(judgements, wholeUnit('A1'), null);
  assert.equal(relevanceOf(judgements, wholeUnit('A1')), null);
});

test('coding at once: the residue holds judged answers with no code and the uncoded rest of coded answers; not relevant stays out', () => {
  const { codes, judgements } = books();
  const judged = new Set(['A1', 'A2', 'A3']);
  codes.addToSegment('A2', 0, 14, 'learning');
  codes.add('A3', 'collaboration');
  let items = residueOf({ answers, codes, judgements, judged });
  assert.deepEqual(items.map((i) => [i.unit.answer, i.why]), [['A1', 'no code'], ['A2', 'rest']]);
  assert.deepEqual(items[1].sentences.map((r) => [r.start, r.end]), [[15, 31]]);
  markRelevance(judgements, wholeUnit('A1'), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER);
  markRelevance(judgements, wholeUnit('A2'), UNIT_ROLES.REST);
  assert.deepEqual(residueOf({ answers, codes, judgements, judged }), []);
});

test('an answer only opened is not judged, and left for later comes last', () => {
  const { codes, judgements } = books();
  assert.deepEqual(residueOf({ answers, codes, judgements, judged: new Set(['A3']) }).map((i) => i.unit.answer), ['A3']);
  markRelevance(judgements, wholeUnit('A1'), UNIT_ROLES.LATER);
  const items = residueOf({ answers, codes, judgements, judged: new Set(['A1', 'A3']) });
  assert.deepEqual(items.map((i) => [i.unit.answer, i.later]), [['A3', false], ['A1', true]]);
});

test('marking relevant text first: only marked text with no code is left over; unmarked text is not', () => {
  const { codes, judgements } = books();
  const judged = new Set(['A1', 'A2', 'A3']);
  const marked = codes.addUnit('A2', 15, 31);
  markRelevance(judgements, partUnit(marked), UNIT_ROLES.RELEVANT);
  const items = residueOf({ answers, codes, judgements, judged, strategy: STRATEGY.MARK_FIRST });
  assert.deepEqual(items.map((i) => [i.unit.segment, i.why]), [[marked.id, 'relevant']]);
  codes.addToSegment('A2', 15, 31, 'time');
  assert.deepEqual(residueOf({ answers, codes, judgements, judged, strategy: STRATEGY.MARK_FIRST }), []);
});

test('counts: meaning units, condensed, left as written, not relevant by reason', () => {
  const { codes, judgements } = books();
  const { segment } = codes.addToSegment('A2', 0, 14, 'learning');
  condense(judgements, partUnit(segment), 'learned a lot');
  codes.addUnit('A2', 15, 31);
  markRelevance(judgements, wholeUnit('A1'), UNIT_ROLES.NOT_RELEVANT, REASONS.NON_ANSWER);
  const c = unitCounts({ answers, codes, judgements });
  assert.deepEqual([c.units, c.condensed, c.empty], [2, 1, 1], 'A3 was only read, so it is no meaning unit yet');
  assert.equal(c.notRelevant[REASONS.NON_ANSWER], 1);
  assert.deepEqual(meaningUnitsOf(answers[1], codes, judgements).map((u) => u.unit.segment ?? 'whole'), [segment.id, codes.segments[1].id]);
});

test('kind rules: Graneheim and Lundman condense; Elo and Kyngäs, Mayring and directed may; directed has the two strategies', () => {
  assert.equal(rulesOf({ id: 'qca', kind: 'graneheim' }).condense, 'on');
  for (const kind of [['qca', 'eloKyngas'], ['qca', 'mayringInductive'], ['dca', 'hsiehShannon']]) assert.equal(rulesOf({ id: kind[0], kind: kind[1] }).condense, 'off');
  assert.equal(rulesOf({ id: 'ta', kind: 'reflexive' }).condense, null);
  assert.equal(rulesOf({ id: 'qca', kind: 'malterud' }).condense, null, 'Malterud keeps her own Condensation step');
  assert.equal(rulesOf({ id: 'dca', kind: 'hsiehShannon' }).strategy, STRATEGY.AT_ONCE);
  assert.deepEqual(CHANGEABLE.strategy, [STRATEGY.AT_ONCE, STRATEGY.MARK_FIRST]);
  assert.equal(rulesFor({ method: { id: 'dca', kind: 'hsiehShannon' }, ruleChanges: { strategy: 'mark first' } }).strategy, 'mark first');
  assert.equal(rulesFor({ method: { id: 'ta', kind: 'reflexive' }, ruleChanges: { condense: 'on', strategy: 'mark first' } }).condense, null, 'a kind without the field cannot be given it');
});

test('analysis table: levels in their own columns; theme only from three levels; examples with the total', () => {
  assert.deepEqual(levelsOf(['Working together']), { subcategory: '', category: 'Working together', theme: '' });
  assert.deepEqual(levelsOf(['Working together', 'Arguing']), { subcategory: 'Arguing', category: 'Working together', theme: '' });
  assert.deepEqual(levelsOf(['Growth', 'Working together', 'Arguing']), { subcategory: 'Arguing', category: 'Working together', theme: 'Growth' });
  const rows = [{ key: 'a', category: 'C' }, { key: 'b', category: '' }, { key: 'c', category: 'C' }];
  assert.deepEqual(shownLevels(rows), ['category']);
});

test('analysis table: a quote with several codes is one row; an example is the row, whichever of its codes was ticked', () => {
  const line = (answerId, segment, key) => ({ answerId, segment, key });
  const rows = [line('A1', 's1', 'a'), line('A1', 's1', 'b'), line('A1', 's2', 'c'), line('A2', null, 'd')];
  const units = unitsOf(rows);
  assert.deepEqual(units.map((u) => u.keys), [['a', 'b'], ['c'], ['d']]);
  assert.deepEqual(units.flatMap((u) => u.lines), rows, 'the screen shows every row of the file, none twice');
  assert.deepEqual(examplesOf(units, ['b']), { units: [units[0]], of: 3 });
});

test('framework: the study\'s questions are columns before any code (F7)', () => {
  const list = [{ question: 'Q1', text: 'a' }, { question: 'Q2', text: 'b' }, { question: 'Q1', text: 'c' }, { question: null, text: 'd' }];
  assert.deepEqual(questionsOf(list), ['Q1', 'Q2']);
  assert.equal(isQuestionColumn(questionColumn('Q1')), true);
  assert.equal(columnName(questionColumn('Q1')), 'Q1');
  assert.equal(columnName('a code'), 'a code');
});

test('the coding screen: condensed field before the code field, Not relevant beside the moves, M and N keys', () => {
  const tab = sourceOf('ui/coding/readCodeTab.js');
  // Design round A2: on one answer the condensed field leads the work under
  // the answer, before the code field and the moves; Not relevant follows
  // the answer's codes.
  assert.match(tab, /<div class="codeDock dockFoot">\$\{moreLinesHtml\}\$\{beside \? '' : dock\}/);
  assert.match(tab, /return `\$\{form\}\$\{moves\}\$\{surprise\}\$\{codesSlot\}`;/);
  assert.match(tab, /beside \? '' : dock\}\$\{partUnitsHtml\(ws\)\}\s+\$\{notRelevantHtml\(ws\)\}/);
  assert.match(tab, /lower === 'm' && unitButtonOf/);
  assert.match(tab, /lower === 'n' && openNotRelevant/);
  assert.doesNotMatch(tab, /data-condense-open/, 'one home for condensing');
  const bar = readFileSync(new URL('../src/ui/selectionBar.js', import.meta.url), 'utf8');
  assert.match(bar, /'Relevant', relevant: true/);
  assert.match(bar, /'Meaning unit', relevant: false/);
});

test('the project keeps meaning units, condensed text, marks, judged answers and example rows across a save', async () => {
  const { Project } = await import('../src/core/project.js');
  const p = new Project({ method: { id: 'qca', kind: 'graneheim' } });
  p.condenseUnit({ answer: 'A3' }, 'Collaboration is good', 'student 3');
  const unit = p.makeUnit('A2', 15, 31);
  p.markUnit({ answer: 'A1' }, 'not relevant', 'non-answer', 'student 1');
  p.judgedAnswers.add('A1');
  p.setExampleRows(['A3||unit||']);
  const back = new Project(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(condensedOf(back.judgements, { answer: 'A3' }), 'Collaboration is good');
  assert.deepEqual(back.codes.segmentsOf('A2').map((s) => s.id), [unit.id]);
  assert.equal(back.unitMark({ answer: 'A1' }).value, 'non-answer');
  assert.deepEqual([...back.judgedAnswers], ['A1']);
  assert.deepEqual(back.report.examples, ['A3||unit||']);
  assert.ok(back.history.entries.some((e) => e.text === 'Condensed a meaning unit (student 3)'));
  assert.ok(back.history.entries.some((e) => e.text === 'Marked not relevant: non-answer (student 1)'));
});

test('the methods draft says how many meaning units were condensed, which strategy, and the not relevant by reason', async () => {
  const { Project } = await import('../src/core/project.js');
  const { methodDraft } = await import('../src/core/methodDraft.js');
  const texts = answers.map((a) => ({ ...a }));
  const facts = { answers: 3, texts, students: 3, groupNames: [], toolOn: (id) => id === 'noCodeFits', version: 'test', notDone: [], shape: null };
  const g = new Project({ method: { id: 'qca', kind: 'graneheim' } });
  g.codeAnswer('A3', 'collaboration');
  g.condenseUnit({ answer: 'A3' }, 'Collaboration is good');
  g.codeAnswer('A2', 'learning');
  g.markUnit({ answer: 'A1' }, 'not relevant', 'non-answer');
  const text = methodDraft(g, facts).map((l) => l.text).join(' ');
  assert.match(text, /condensed 1 meaning unit of 2 into a condensed meaning unit/);
  assert.match(text, /1 answer or meaning unit was judged a non-answer/);
  const d = new Project({ method: { id: 'dca', kind: 'hsiehShannon' } });
  d.setRule('strategy', 'mark first');
  assert.match(methodDraft(d, facts).map((l) => l.text).join(' '), /first strategy: I first marked all text/);
  assert.ok(d.history.entries.some((e) => /mark relevant text first/.test(e.text)));
});

test('Mayring inductive: an answer outside the selection criterion is passed over, and counted', async () => {
  const { reasonsFor, REASON_NAMES } = await import('../src/core/meaningUnits.js');
  assert.deepEqual(reasonsFor(rulesOf({ id: 'qca', kind: 'mayringInductive' })), [REASONS.NON_ANSWER, REASONS.OUTSIDE]);
  assert.deepEqual(reasonsFor(rulesOf({ id: 'dca', kind: 'hsiehShannon' })), [REASONS.NON_ANSWER, REASONS.OFF_TOPIC]);
  assert.equal(REASON_NAMES[REASONS.OUTSIDE], 'Outside the selection criterion');
  const { codes, judgements } = books();
  markRelevance(judgements, wholeUnit('A3'), UNIT_ROLES.NOT_RELEVANT, REASONS.OUTSIDE);
  assert.equal(unitCounts({ answers, codes, judgements }).notRelevant[REASONS.OUTSIDE], 1);
});

test('Answers no code fits: buttons for the nine codes used most, the rest as you type', async () => {
  const { shortcutCodes } = await import('../src/ui/coding/noCodeTab.js');
  const codes = new CodeBook();
  for (let k = 0; k < 12; k++) for (let n = 0; n <= k; n++) codes.add(`a${n}`, `code ${k}`);
  const shown = shortcutCodes(codes);
  assert.equal(shown.length, 9);
  assert.equal(shown[0], 'code 11');
  assert.ok(!shown.includes('code 0'));
  const few = new CodeBook();
  few.add('a1', 'Trust');
  assert.deepEqual(shortcutCodes(few), ['Trust']);
});
