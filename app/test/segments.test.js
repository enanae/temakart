// Design round 6: coding part of an answer (coded segments).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CodeBook } from '../src/core/codes.js';
import { Project } from '../src/core/project.js';

test('a code on part of an answer counts for the answer', () => {
  const book = new CodeBook({ A1: ['tid'] });
  const { code, segment } = book.addToSegment('A1', 10, 40, 'samarbeid');
  assert.equal(code, 'samarbeid');
  assert.deepEqual(book.codesOf('A1'), ['tid', 'samarbeid']);
  assert.deepEqual(book.wholeCodesOf('A1'), ['tid']);
  assert.deepEqual(book.answersWith('Samarbeid'), ['A1']);
  assert.equal(book.segmentsOf('A1')[0].id, segment.id);
  assert.equal(book.countsByStudent(() => 'p1').find((c) => c.code === 'samarbeid').students, 1);
});

test('the same stretch twice is one segment; the same code twice is refused', () => {
  const book = new CodeBook();
  const first = book.addToSegment('A1', 0, 5, 'a');
  const second = book.addToSegment('A1', 0, 5, 'b');
  assert.equal(first.segment, second.segment);
  assert.equal(book.addToSegment('A1', 0, 5, 'A').code, null);
  assert.throws(() => book.addToSegment('A1', 5, 5, 'a'));
});

test('a new segment reuses an existing code spelling', () => {
  const book = new CodeBook({ A1: ['Tverrfaglig'] });
  assert.equal(book.addToSegment('A2', 0, 4, 'tverrfaglig').code, 'Tverrfaglig');
});

test('taking the last code off a segment removes it; remove() clears the whole answer', () => {
  const book = new CodeBook({ A1: ['x'] });
  const { segment } = book.addToSegment('A1', 0, 5, 'y');
  book.addToSegment('A1', 6, 9, 'y');
  book.removeFromSegment(segment.id, 'y');
  assert.equal(book.segmentsOf('A1').length, 1);
  assert.deepEqual(book.codesOf('A1'), ['x', 'y']);
  book.remove('A1', 'y');
  assert.deepEqual(book.codesOf('A1'), ['x']);
  assert.equal(book.segmentsOf('A1').length, 0);
});

test('rename, merge and move reach coded segments', () => {
  const book = new CodeBook({ A1: ['a'] });
  book.addToSegment('A2', 0, 5, 'a');
  book.addToSegment('A3', 0, 5, 'b');
  book.rename('a', 'A');
  assert.deepEqual(book.segmentsOf('A2')[0].codes, ['A']);
  assert.equal(book.merge('b', 'A'), 1);
  assert.deepEqual(book.segmentsOf('A3')[0].codes, ['A']);
  book.move('A', 'c', ['A2']);
  assert.deepEqual(book.segmentsOf('A2')[0].codes, ['c']);
  assert.deepEqual(book.codesOf('A1'), ['A']);
});

test('old saves open unchanged, and segments survive a save', () => {
  const old = Project.fromJSON({ codes: { A1: ['tid'] } });
  assert.deepEqual(old.codes.codesOf('A1'), ['tid']);
  assert.equal(old.codes.segments.length, 0);
  old.codeSegment('A1', 3, 12, 'samarbeid', 1000);
  old.condenseUnit({ answer: 'A1', segment: old.codes.segments[0].id }, 'works with others');
  const back = Project.fromJSON(JSON.parse(JSON.stringify(old)));
  assert.deepEqual(back.codes.toJSON(), { A1: ['tid'] });
  assert.deepEqual(back.codes.segmentsOf('A1').map(({ from, to, codes }) => ({ from, to, codes })), [{ from: 3, to: 12, codes: ['samarbeid'] }]);
  assert.equal(back.judgements.find({ answer: 'A1', segment: back.codes.segments[0].id }, 'unit:condensed', 'condensed').value, 'works with others');
  assert.equal(back.codingTimes.at('A1', 'samarbeid'), 1000);
});

test('the coding time stays while another part of the answer has the code', () => {
  const project = new Project();
  const one = project.codeSegment('A1', 0, 5, 'a', 1000).segment;
  project.codeSegment('A1', 6, 9, 'a', 2000);
  assert.equal(project.codingTimes.at('A1', 'a'), 1000);
  project.uncodeSegment(one.id, 'a');
  assert.equal(project.codingTimes.at('A1', 'a'), 1000);
  project.uncodeSegment(project.codes.segmentsOf('A1')[0].id, 'a');
  assert.equal(project.codingTimes.at('A1', 'a'), null);
});

test('a coding file carries coded segments, and bringing it back restores them', async () => {
  const { codingFileSheets, readCodingFile, restoreOwnCoding } = await import('../src/core/coders.js');
  const project = new Project();
  project.readAnswers.add('A1');
  project.codeAnswer('A1', 'whole');
  project.codeSegment('A1', 4, 20, 'part');
  project.readAnswers.add('A2');
  const sheets = codingFileSheets(project, { fingerprints: { byAnswer: { A1: 'f1', A2: 'f2' }, file: 'x' } });
  const { readSheets, writeSheets } = await import('../src/file/workbook.js');
  const file = readCodingFile(readSheets(writeSheets(sheets).buffer));
  assert.deepEqual(file.coding.A1, ['whole', 'part']);
  assert.deepEqual(file.segments.A1, [{ from: 4, to: 20, code: 'part' }]);
  const fresh = new Project();
  restoreOwnCoding(fresh, file, 'mine.xlsx', () => null);
  assert.deepEqual(fresh.codes.wholeCodesOf('A1'), ['whole']);
  assert.deepEqual(fresh.codes.segmentsOf('A1').map((s) => [s.from, s.to, s.codes]), [[4, 20, ['part']]]);
  assert.ok(fresh.readAnswers.has('A2'));
});

test('a quote stands for the codes of the parts it overlaps', async () => {
  const { codesOfQuote } = await import('../src/core/report.js');
  const project = new Project();
  project.codeSegment('A1', 0, 10, 'first');
  project.codeSegment('A1', 20, 30, 'second');
  assert.deepEqual(codesOfQuote(project, { answerId: 'A1', from: 22, to: 28 }), ['second']);
  assert.deepEqual(codesOfQuote(project, { answerId: 'A1', from: 12, to: 18 }), ['first', 'second']);
  project.codeAnswer('A1', 'whole');
  assert.deepEqual(codesOfQuote(project, { answerId: 'A1', from: 12, to: 18 }), ['whole']);
});

test('the analysis table has one row per code and part, never more text than the part', async () => {
  const { judgementTable } = await import('../src/core/reportTables.js');
  const project = new Project();
  project.codeSegment('A1', 4, 9, 'tid');
  project.condenseUnit({ answer: 'A1', segment: project.codes.segments[0].id }, 'short of time');
  const answers = [{ id: 'A1', personId: 'P1', question: 'Q1', text: 'Det tok tid, mye tid.' }];
  const { csv, rows } = judgementTable(project, { answers, numbers: new Map([['P1', '001']]), shownPart: (a, s) => a.text.slice(s.from, s.to) });
  assert.equal(rows, 1);
  assert.match(csv, /^student,question,answer_id,unit,start,end,meaning_unit,condensed_meaning_unit,label,subcategory,category,theme,role,value,by\r\n001,Q1,A1,part 1,4,9,tok t,short of time,tid,,,,,,\r\n$/);
});

test('summative content analysis codes the uses in their own step, at the place Read and code had', async () => {
  const { presetFor } = await import('../src/core/methods.js');
  const steps = presetFor('sum').steps.map(([, tool]) => tool);
  assert.deepEqual(steps, ['wordCounts', 'concordance', 'codeUses', 'compare', 'report']);
});
