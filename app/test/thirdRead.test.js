// Story B7 (two-week plan): the fixes left by the third read of the expert
// review (9 Dec), causes 3 to 5. Going back where the method expects it
// (GT22, A6, RTA-05, Nelson F11), the framework matrix keeps its empty
// cells and names its quotes (F8, F9), and small nudges (Q13, GT14, D14,
// A12). F7 moved into story B8 (condensation), since charting by question
// is a summary per question.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { methodDraft } from '../src/core/methodDraft.js';
import { methodById, codingWords, HELPS } from '../src/core/methods.js';
import { leadOf } from '../src/core/report.js';
import { TheoryBook, SURPRISE_SCOPE } from '../src/core/theories.js';
import { surprisesSheet, readSurprises, partnerSurprises } from '../src/core/teamFile.js';
import { loopStartOf } from '../src/ui/routeBar.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const chosen = (id, kind) => {
  const p = new Project();
  p.chooseMethod({ id, kind, called: 'categories', help: 'after', label: id });
  return p;
};

test('GT22: the last step of a loop points back to its first step', () => {
  const steps = [{ label: 'De-identify' }, { label: 'Open coding', inLoop: true }, { label: 'Memos', inLoop: true }, { label: 'Selective coding', inLoop: true }, { label: 'Report' }];
  assert.equal(loopStartOf(steps, 3), 1);
  assert.equal(loopStartOf(steps, 2), -1, 'inside the loop, Next goes on');
  assert.equal(loopStartOf(steps, 4), -1, 'after the loop, no way back is offered');
});

test('A6: the answers surprising for a theory are one choice in the Read list', () => {
  const book = new TheoryBook();
  const theory = book.add('Status passage');
  assert.equal(TheoryBook.scopeOf(theory.id), `${SURPRISE_SCOPE}${theory.id}`);
});

test('RTA-05: entries in the reflexive journal, written at any step, counted in the draft', () => {
  const p = chosen('ta', 'reflexive');
  p.notePreconceptions('I expect cooperation to be praised.');
  p.writeMemo({ kind: 'project', ref: null }, 'I noticed I skip critical answers.', 'the project', [], { reflexive: true });
  p.writeMemo({ kind: 'project', ref: null }, 'Plan for tomorrow.', 'the project');
  assert.equal(p.memos.journal.length, 1);
  assert.match(p.history.entries.at(-2).text, /reflexive journal/);
  const back = Project.fromJSON(JSON.parse(JSON.stringify(p.toJSON())));
  assert.equal(back.memos.journal.length, 1, 'kept when saved');
  const text = methodDraft(p, { answers: 10, students: 5, groupNames: [], toolOn: () => false, version: 'test' }).map((s) => s.text).join(' ');
  assert.match(text, /I kept a reflexive journal alongside the analysis: 1 dated entry, after a first note on what I expected before reading/);
});

test('Q13 and GT14: inductive QCA waits with similar answers; Charmaz codes actions', () => {
  assert.equal(methodById('qca').help, HELPS.AFTER);
  assert.match(codingWords({ id: 'gt', kind: 'constructivist' }).field, /what is happening/);
});

test('D14: Mayring’s deductive report leads with the counts per category', () => {
  assert.deepEqual(leadOf(chosen('dca', 'mayringDeductive')), ['counts']);
  assert.deepEqual(leadOf(chosen('dca', 'hsiehShannon')), []);
});

test('A12: the exchange file carries the surprises, and the partner’s show by answer', () => {
  const p = chosen('abd', 'timmermans');
  const t = p.theories.add('Status passage');
  p.toggleSurprise('a1', t.id, 'student 1');
  p.theories.setWhy('a1', t.id, 'No passage at all');
  const sheet = surprisesSheet(p);
  assert.deepEqual(sheet.rows[1], ['Status passage', 'a1', 'No passage at all']);
  // Through a real file, as the rows come back keyed by the header.
  const read = readSurprises(readSheets(writeSheets([sheet]).buffer));
  assert.deepEqual(read, [{ theory: 'Status passage', answerId: 'a1', why: 'No passage at all' }]);
  assert.equal(partnerSurprises({ surprises: read }, 'a1').length, 1);
  assert.equal(surprisesSheet(chosen('abd', 'timmermans')), null, 'no sheet without surprises');
});
