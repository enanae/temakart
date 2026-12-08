// Epic A1: code cards, and renaming, merging and splitting codes
// (fix story 1 from user test round 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CodeCards } from '../src/core/codeCards.js';
import { CodeBook } from '../src/core/codes.js';
import { Project } from '../src/core/project.js';

const texts = (project) => project.history.entries.map((e) => e.text);

function codedProject() {
  const project = new Project({
    codes: { B14: ['fagspråk', 'tid'], C14: ['fagspråk'], B15: ['Fagsprak'], B16: ['tid'] },
  });
  const category = project.categories.create('Language');
  project.categories.move('fagspråk', category.id);
  return { project, category };
}

test('a code card keeps definition, example and rule; all are optional', () => {
  const cards = new CodeCards();
  assert.deepEqual(cards.of('tid'), { definition: '', example: null, rule: '', source: '', versions: [], fromCodebook: false, origin: '' });
  assert.equal(cards.set('tid', 'definition', '  Time pressure  '), true);
  assert.equal(cards.set('TID', 'definition', 'Time pressure'), false);
  assert.equal(cards.of('Tid').definition, 'Time pressure');
  assert.throws(() => cards.set('tid', 'colour', 'red'), /no field/);
  cards.set('tid', 'definition', '');
  assert.deepEqual(cards.toJSON(), {});
});

test('card changes are written to the audit trail', () => {
  const project = new Project();
  project.writeCard('tid', 'definition', 'Time pressure');
  project.writeCard('tid', 'definition', 'Time pressure');
  project.writeCard('tid', 'rule', '');
  project.writeCard('tid', 'definition', '');
  assert.deepEqual(texts(project), ['Changed the definition of “tid”', 'Cleared the definition of “tid”']);
});

test('renaming a code fixes a typo everywhere in one step', () => {
  const { project, category } = codedProject();
  project.writeCard('fagspråk', 'definition', 'Words of the discipline');
  project.challengeOf('fagspråk').kept.push('C14');
  project.noteBroughtIn(['B14', 'C14'], ['fagspråk']);
  assert.equal(project.renameCode('FAGSPRÅK', 'Fagspråk'), 'Fagspråk');
  assert.deepEqual(project.codes.codesOf('B14'), ['Fagspråk', 'tid']);
  assert.deepEqual(category.codes, ['Fagspråk']);
  assert.equal(project.codeCards.of('Fagspråk').definition, 'Words of the discipline');
  assert.deepEqual(project.challenges.Fagspråk.kept, ['C14']);
  assert.deepEqual(project.broughtIn[0].codes, ['Fagspråk']);
  assert.deepEqual(texts(project).at(-1), 'Renamed the code “fagspråk” to “Fagspråk”');
});

test('renaming to a name another code has asks for a merge instead', () => {
  const { project } = codedProject();
  assert.throws(() => project.renameCode('fagspråk', 'TID'), /already a code called “tid”. Merge/);
  assert.throws(() => project.renameCode('fagspråk', '  '), /a name for the (code|theme) first/);
});

test('merging two codes moves every answer once and keeps one card', () => {
  const { project, category } = codedProject();
  project.writeCard('Fagsprak', 'definition', 'Old spelling');
  project.writeCard('Fagsprak', 'rule', 'Only about language');
  project.writeCard('fagspråk', 'definition', 'Words of the discipline');
  project.challengeOf('Fagsprak').kept.push('B15');
  project.challengeOf('Fagsprak').notThis.push('B16');
  const result = project.mergeCodes('Fagsprak', 'fagspråk');
  assert.deepEqual(result, { into: 'fagspråk', answers: 1, lost: ['definition'] });
  assert.deepEqual(project.codes.answersWith('fagspråk'), ['B14', 'C14', 'B15']);
  assert.equal(project.codes.find('Fagsprak'), null);
  const { definition, rule } = project.codeCards.of('fagspråk');
  assert.deepEqual({ definition, rule }, { definition: 'Words of the discipline', rule: 'Only about language' });
  assert.deepEqual(project.challenges.fagspråk, { notThis: [], kept: ['B15'] });
  assert.deepEqual(category.codes, ['fagspråk']);
  assert.match(texts(project).at(-1), /^Merged the code “Fagsprak” into “fagspråk” \(1 answer\); kept the definition of “fagspråk”$/);
});

test('an answer with both codes keeps the merged code once', () => {
  const book = new CodeBook({ B14: ['a', 'b', 'c'] });
  book.merge('a', 'c');
  assert.deepEqual(book.codesOf('B14'), ['b', 'c']);
});

test('a merged code without a category takes the other code\'s place', () => {
  const { project, category } = codedProject();
  project.mergeCodes('fagspråk', 'tid');
  assert.deepEqual(category.codes, ['tid']);
});

test('splitting moves chosen answers to a new code without reading again', () => {
  const { project } = codedProject();
  project.writeCard('fagspråk', 'example', 'C14');
  project.noteBroughtIn(['B14', 'C14', 'D14'], ['fagspråk', 'tid']);
  const to = project.splitCode('fagspråk', ['C14', 'B16'], 'Academic writing');
  assert.equal(to, 'Academic writing');
  assert.deepEqual(project.codes.answersWith('fagspråk'), ['B14']);
  assert.deepEqual(project.codes.answersWith('Academic writing'), ['C14']);
  assert.equal(project.codeCards.of('fagspråk').example, null);
  assert.deepEqual(project.broughtIn, [
    { answerIds: ['B14', 'C14', 'D14'], codes: ['tid'] },
    { answerIds: ['B14', 'D14'], codes: ['fagspråk'] },
  ]);
  assert.equal(texts(project).at(-1), 'Split “fagspråk”: moved 1 answer to the new code “Academic writing”');
});

test('splitting into an existing code says so and needs a chosen answer', () => {
  const { project } = codedProject();
  assert.throws(() => project.splitCode('fagspråk', [], 'x'), /at least one answer/);
  assert.throws(() => project.splitCode('fagspråk', ['B14'], 'Fagspråk'), /different name/);
  project.splitCode('fagspråk', ['C14'], 'TID');
  assert.deepEqual(project.codes.codesOf('C14'), ['tid']);
  assert.equal(texts(project).at(-1), 'Split “fagspråk”: moved 1 answer to the code “tid”');
});

test('code cards survive saving and loading', () => {
  const project = new Project();
  project.writeCard('tid', 'rule', 'Only time for studying');
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.equal(again.codeCards.of('tid').rule, 'Only time for studying');
  assert.deepEqual(Project.fromJSON({ codes: { B14: ['tid'] } }).codeCards.toJSON(), {});
});

test('A2: each finished change to a definition or rule is kept as a version', () => {
  const project = new Project();
  project.codes.add('B14', 'tid');
  project.draftCard('tid', 'definition', 'Time');
  project.draftCard('tid', 'definition', 'Time pressure');
  project.noteCard('tid', 'definition');
  project.writeCard('tid', 'rule', 'Only study time');
  project.writeCard('tid', 'example', 'B14');
  const cards = project.codeCards;
  assert.deepEqual(cards.of('tid').versions.map(({ definition, rule }) => [definition, rule]), [['Time pressure', ''], ['Time pressure', 'Only study time']]);
  assert.deepEqual(cards.earlier('tid').map((v) => v.rule), ['']);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.equal(again.codeCards.of('tid').versions.length, 2);
});

test('A2: answers coded before the last change can be rechecked', () => {
  const project = new Project();
  project.codes.add('OLD', 'tid'); // coded before times were kept
  project.codeAnswer('B14', 'tid', 100);
  project.codeAnswer('B15', 'tid', 300);
  project.codeCards.set('tid', 'definition', 'Time pressure');
  project.codeCards.commit('tid', 200);
  assert.deepEqual(project.codedBeforeChange('tid'), ['OLD', 'B14']);
  project.stillFits('tid', 'B14', 'student 012');
  assert.deepEqual(project.codedBeforeChange('tid'), ['OLD']);
  assert.equal(project.history.entries.at(-1).text, 'Rechecked “tid” for student 012: still fits');
  assert.deepEqual(new Project().codedBeforeChange('tid'), []);
});

test('A2: coding times follow a rename, a merge and a split', () => {
  const project = new Project();
  project.codeAnswer('B14', 'tid', 100);
  project.codeAnswer('B15', 'time', 100);
  project.codeAnswer('B15', 'tid', 50);
  project.renameCode('tid', 'Tid');
  assert.equal(project.codingTimes.at('B14', 'Tid'), 100);
  project.mergeCodes('time', 'Tid');
  assert.equal(project.codingTimes.at('B15', 'Tid'), 50);
  assert.equal(project.codingTimes.at('B15', 'time'), null);
  project.splitCode('Tid', ['B14'], 'study time');
  assert.ok(project.codingTimes.at('B14', 'study time') > 1000);
  assert.equal(project.codingTimes.at('B14', 'Tid'), null);
});

test('A3: dated memos on a code, a category, an answer and the project', async () => {
  const { MemoBook } = await import('../src/core/memos.js');
  const project = new Project({ codes: { B14: ['tid'] } });
  const category = project.categories.create('Pressure');
  project.writeMemo({ kind: 'code', ref: 'tid' }, ' Maybe two ideas here ', 'the code “tid”');
  project.writeMemo({ kind: 'category', ref: category.id }, 'Mostly first year?', 'the category “Pressure”');
  project.writeMemo({ kind: 'answer', ref: 'B14' }, 'Irony?', 'student 012\'s answer');
  project.writeMemo({ kind: 'project' }, 'I expected more about jobs.');
  assert.throws(() => project.writeMemo({ kind: 'project' }, '  '), /Write the memo/);
  assert.deepEqual(project.memos.about('code', 'TID').map((m) => m.text), ['Maybe two ideas here']);
  assert.deepEqual(project.memos.newestFirst().map((m) => m.about.kind), ['project', 'answer', 'category', 'code']);
  assert.deepEqual(texts(project).slice(-4), ['Wrote a memo on the code “tid”', 'Wrote a memo on the category “Pressure”', 'Wrote a memo on student 012\'s answer', 'Wrote a memo on the project']);
  project.renameCode('tid', 'time');
  assert.equal(project.memos.about('code', 'time').length, 1);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.ok(again.memos instanceof MemoBook);
  assert.equal(again.memos.size, 4);
  assert.equal(again.memos.add({ kind: 'project' }, 'Next').id, 'm5');
});

test('A4: a codebook table is read in English or Norwegian, name column only needed', async () => {
  const { readCodebook, findExampleAnswer } = await import('../src/core/codebookFile.js');
  const sheet = (name, columns, rows) => ({ name, columns, rows: rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, r[i] ?? '']))) });
  const book = readCodebook([
    sheet('Notes', ['Note'], [['x']]),
    sheet('Koder', ['Kode', 'Definisjon', 'Eksempel', 'Kodingsregel'], [['fagspråk', 'Ord fra faget', 'fagspråk jeg bruker', 'Bare språk'], ['', 'no name'], ['Fagspråk', 'twice']]),
  ]);
  assert.equal(book.sheetName, 'Koder');
  assert.deepEqual(book.rows, [{ name: 'fagspråk', definition: 'Ord fra faget', example: 'fagspråk jeg bruker', rule: 'Bare språk' }]);
  assert.throws(() => readCodebook([sheet('A', ['Note'], [['x']])]), /No column called “Code”/);
  const answers = [{ id: 'B14', text: 'Da så jeg hvor mye  Fagspråk jeg bruker.' }, { id: 'B15', text: 'Annet.' }];
  assert.equal(findExampleAnswer('«fagspråk jeg bruker»', answers), 'B14');
  assert.equal(findExampleAnswer('Not there', answers), null);
});

test('A4: bringing in a codebook fills empty card fields and lists unused codes', () => {
  const project = new Project({ codes: { B14: ['Fagspråk'] } });
  project.writeCard('Fagspråk', 'definition', 'My own definition');
  const report = project.bringInCodebook({
    fileName: 'codebook.xlsx',
    sheetName: 'Koder',
    rows: [
      { name: 'fagspråk', definition: 'Lead definition', example: 'quote', rule: 'Only language' },
      { name: 'time pressure', definition: 'Too little time', example: 'missing', rule: '' },
    ],
  }, (row) => (row.example === 'quote' ? 'B14' : null));
  assert.deepEqual(report, { codes: 2, added: 1, kept: ['definition of “Fagspråk”'], examplesFound: 1, examplesMissing: 1 });
  assert.equal(project.codeCards.of('Fagspråk').definition, 'My own definition');
  assert.equal(project.codeCards.of('Fagspråk').rule, 'Only language');
  assert.equal(project.codeCards.of('Fagspråk').example, 'B14');
  assert.deepEqual(project.codeNames(), ['Fagspråk', 'time pressure']);
  assert.equal(project.codeAnswer('B15', 'TIME PRESSURE'), 'time pressure');
  assert.match(texts(project).at(-1), /^Imported a codebook with 2 codes from “codebook.xlsx” \(sheet Koder\); kept your own definition of “Fagspråk”$/);
  assert.throws(() => project.renameCode('Fagspråk', 'Time Pressure'), /already a code/);
});
