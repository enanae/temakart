// Epic F: two coders. F1 the codebook file, F4 Krippendorff's alpha, and
// the interview-file fingerprint.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { krippendorffAlpha, codeAgreement, codesOfBoth } from '../src/core/agreement.js';
import { answerFingerprints, compareFingerprints } from '../src/core/fingerprint.js';
import { codebookFileSheets, readCodebook, quoteFinder, aboutOf, FORMAT } from '../src/core/codebookFile.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const round = (x) => Math.round(x * 1000) / 1000;

test('F4: alpha matches Krippendorff’s worked nominal example (0.743)', () => {
  // Krippendorff (2011), "Computing Krippendorff's alpha-reliability", section C:
  // 4 observers, 12 units, missing values as null.
  const _ = null;
  const observers = [
    [1, 2, 3, 3, 2, 1, 4, 1, 2, _, _, _],
    [1, 2, 3, 3, 2, 2, 4, 1, 2, 5, _, 3],
    [_, 3, 3, 3, 2, 3, 4, 2, 2, 5, 1, _],
    [1, 2, 3, 3, 2, 4, 4, 1, 2, 5, 1, _],
  ];
  const units = observers[0].map((_, u) => observers.map((o) => o[u]));
  const result = krippendorffAlpha(units);
  assert.equal(round(result.alpha), 0.743);
  assert.equal(result.units, 11); // unit 12 has one value, so it cannot be paired
  assert.equal(result.values, 40);
});

test('F4: alpha is 1 for full agreement, null when nothing varies or nothing pairs', () => {
  assert.equal(krippendorffAlpha([[true, true], [false, false]]).alpha, 1);
  assert.equal(krippendorffAlpha([[false, false], [false, false]]).alpha, null);
  assert.equal(krippendorffAlpha([[true, null], [null, false]]).alpha, null);
});

test('F4: two coders, per code and overall, only answers both looked at', () => {
  const mine = { a: ['Time'], b: ['time', 'Money'], c: [], d: ['Money'], e: ['Time'] };
  const theirs = { a: ['time'], b: ['Money'], c: ['Time'], d: ['Money'], x: ['Time'] };
  const codes = codesOfBoth(mine, theirs);
  assert.deepEqual(codes, ['Time', 'Money']);
  const result = codeAgreement(mine, theirs, codes);
  assert.equal(result.answers, 4); // e and x were looked at by one coder only
  assert.deepEqual(result.codes.map(({ code, both, onlyMine, onlyTheirs }) => [code, both, onlyMine, onlyTheirs]), [['Time', 1, 1, 1], ['Money', 2, 0, 0]]);
  assert.equal(result.codes[1].alpha, 1);
  // Time: pairs (y,y) (y,n) (n,y) (n,n): n=8, n_yes=4, n_no=4, 4 disagreeing ordered pairs
  assert.equal(round(result.codes[0].alpha), round(1 - (7 * 4) / (64 - 32)));
  assert.ok(result.overall > result.codes[0].alpha && result.overall < 1);
});

test('F: fingerprints ignore spacing, and say how many answers differ', async () => {
  const one = await answerFingerprints([{ id: 'B2', text: 'Hei  på\ndeg' }, { id: 'B3', text: 'To' }]);
  const two = await answerFingerprints([{ id: 'B2', text: 'Hei på deg ' }, { id: 'B3', text: 'To' }]);
  assert.equal(one.file, two.file);
  assert.match(one.file, /^[0-9a-f]{16}$/);
  assert.match(one.byAnswer.B2, /^[0-9a-f]{8}$/);
  const other = await answerFingerprints([{ id: 'B2', text: 'Endret' }, { id: 'B4', text: 'Ny' }]);
  assert.notEqual(other.file, one.file);
  assert.deepEqual(compareFingerprints(one.byAnswer, other.byAnswer), { same: false, onlyMine: 1, onlyTheirs: 1, changed: 1 });
  assert.equal(compareFingerprints(one.byAnswer, two.byAnswer).same, true);
});

const answers = [
  { id: 'B14', text: 'Da så jeg hvor mye fagspråk jeg bruker i hverdagen.' },
  { id: 'B15', text: 'For lite tid sammen' },
];

function sharedProject() {
  const project = new Project({ codes: { B14: ['fagspråk'], B15: ['tid'] } });
  project.chooseMethod({ id: 'ta', kind: 'reliability', called: 'themes', help: 'while', label: 'Thematic analysis' });
  project.writeCard('fagspråk', 'definition', 'Words from the subject');
  project.writeCard('fagspråk', 'rule', 'Only language');
  project.writeCard('fagspråk', 'example', 'B14');
  project.writeMemo({ kind: 'code', ref: 'fagspråk' }, 'Close to identity, maybe.', 'the code');
  project.writeMemo({ kind: 'code', ref: 'tid' }, 'She wrote: hvor mye fagspråk jeg bruker, which is about time too.', 'the code');
  project.writeMemo({ kind: 'answer', ref: 'B15' }, 'An answer memo stays home.', 'student 1');
  return project;
}

test('F1: a memo quotes an answer when it holds five of its words in a row, or a whole short answer', () => {
  const quotes = quoteFinder(answers);
  assert.equal(quotes('She said hvor mye fagspråk jeg bruker here'), true);
  assert.equal(quotes('About fagspråk and time'), false);
  assert.equal(quotes('«For lite tid sammen» says it all'), true);
});

test('F1: the codebook file holds codes, cards, settings and plain memos on codes, never text or coding', () => {
  const project = sharedProject();
  const sheets = codebookFileSheets(project, { fingerprint: 'abc123', answers, at: Date.UTC(2026, 11, 4) });
  const all = JSON.stringify(sheets);
  for (const { text } of answers) assert.ok(!all.includes(text), 'no answer text in the file');
  assert.ok(!all.includes('An answer memo'), 'memos on answers stay out');
  assert.ok(!all.includes('She wrote'), 'a memo that quotes an answer stays out unless ticked');
  assert.deepEqual(sheets.map((s) => s.name), ['Codebook', 'About this file', 'Memos on codes']);
  assert.deepEqual(sheets[0].rows, [['Code', 'Definition', 'Coding rule', 'Example answer id', 'Source'], ['fagspråk', 'Words from the subject', 'Only language', 'B14', ''], ['tid', '', '', '', '']]);
  const about = Object.fromEntries(sheets[1].rows);
  assert.match(about['Memos that quote an answer'], /^1 memo quotes an answer, so it was left out\.$/);
  assert.equal(about['Method'], 'Thematic analysis, Coding reliability');
  assert.equal(about['Data file fingerprint'], 'abc123');
  const ticked = JSON.stringify(codebookFileSheets(project, { fingerprint: 'abc123', answers, withQuoting: true }));
  assert.ok(ticked.includes('She wrote') && ticked.includes('are included') === false && ticked.includes('is included'));
});

test('F1: the saved file comes back in through Bring in a codebook, with examples by answer id', () => {
  const sheets = codebookFileSheets(sharedProject(), { fingerprint: 'abc123', answers });
  const book = readCodebook(readSheets(writeSheets(sheets).buffer));
  assert.equal(book.sheetName, 'Codebook');
  assert.deepEqual(book.rows[0], { name: 'fagspråk', definition: 'Words from the subject', example: '', rule: 'Only language', exampleId: 'B14' });
  assert.deepEqual(book.about, { fingerprint: 'abc123', method: 'ta/reliability', called: 'themes', sampleSize: null, sampleSkip: [], sampleEarlier: [], finalSample: [] });
  const partner = new Project();
  const report = partner.bringInCodebook({ ...book, fileName: 'codebook.xlsx' }, (row) => (row.exampleId === 'B14' ? 'B14' : null));
  assert.equal(report.examplesFound, 1);
  assert.equal(partner.codeCards.of('fagspråk').example, 'B14');
  assert.deepEqual(partner.codeNames(), ['fagspråk', 'tid']);
  assert.equal(partner.codes.names().length, 0, 'no coding came with it');
  assert.ok(FORMAT);
});

test('F2: the coding file holds answer ids, fingerprints and codes for answers looked at, never text', async () => {
  const { codingFileSheets, readCodingFile, sameInterviewFile, codingOf } = await import('../src/core/coders.js');
  const project = sharedProject();
  project.readAnswers.add('B16'); // read, given no code
  const all = [...answers, { id: 'B16', text: 'Ingen kommentar her nei' }, { id: 'B17', text: 'Not looked at' }];
  const fingerprints = await answerFingerprints(all);
  const sheets = codingFileSheets(project, { fingerprints, coder: 'KH' });
  const json = JSON.stringify(sheets);
  for (const { text } of all) assert.ok(!json.includes(text));
  // Backlog 5.4: memos travel, in their own sheet only.
  assert.ok(JSON.stringify(sheets.filter((s) => s.name !== 'Memos')).indexOf('Close to identity') < 0, 'memos only in the Memos sheet');
  assert.deepEqual(sheets[0].rows.slice(1).map(([id, , code]) => [id, code]), [['B16', ''], ['B14', 'fagspråk'], ['B15', 'tid']]);
  const file = readCodingFile(readSheets(writeSheets(sheets).buffer));
  assert.equal(file.coder, 'KH');
  assert.equal(file.fingerprint, fingerprints.file);
  assert.deepEqual(file.coding, codingOf(project));
  assert.equal(file.book.rows[0].exampleId, 'B14');
  assert.equal(sameInterviewFile(fingerprints, file).same, true, 'a file may cover fewer answers than the interview file');
  const changed = await answerFingerprints([{ id: 'B14', text: 'Another text' }, ...all.slice(1)]);
  assert.deepEqual(sameInterviewFile(changed, file), { same: false, onlyTheirs: 0, changed: 1 });
  const codebook = readSheets(writeSheets(codebookFileSheets(project, { fingerprint: 'x', answers })).buffer);
  assert.throws(() => readCodingFile(codebook), /codebook file, not a coding file/);
  // Bring in a codebook with a coding file reads its Codebook sheet, not the Coding sheet
  assert.equal(readCodebook(readSheets(writeSheets(sheets).buffer)).sheetName, 'Codebook');
});

test('F2: on a wiped lab PC, bringing back my own coding file restores codes, reading and cards', async () => {
  const { codingFileSheets, readCodingFile, restoreOwnCoding } = await import('../src/core/coders.js');
  const fingerprints = await answerFingerprints(answers);
  const file = readCodingFile(readSheets(writeSheets(codingFileSheets(sharedProject(), { fingerprints })).buffer));
  const fresh = new Project();
  const result = restoreOwnCoding(fresh, file, 'coding.xlsx', (row) => row.exampleId || null);
  assert.deepEqual(result, { answers: 2, codes: 2, judged: 0, memos: 3, patterns: 0 });
  assert.deepEqual(fresh.codes.codesOf('B14'), ['fagspråk']);
  assert.ok(fresh.readAnswers.has('B15'));
  assert.equal(fresh.codeCards.of('fagspråk').definition, 'Words from the subject');
  const saved = Project.fromJSON(JSON.parse(JSON.stringify(fresh)));
  assert.equal(saved.coders.me, '');
});

test('F2: bringing back my own coding file puts the codes back in their categories', async () => {
  const { codingFileSheets, readCodingFile, restoreOwnCoding } = await import('../src/core/coders.js');
  const fingerprints = await answerFingerprints(answers);
  const project = sharedProject();
  const language = project.categories.create('Language');
  project.categories.putIn(language, 'fagspråk');
  project.categories.putIn(project.categories.create('Time'), 'tid');
  const file = readCodingFile(readSheets(writeSheets(codingFileSheets(project, { fingerprints })).buffer));
  const fresh = new Project();
  restoreOwnCoding(fresh, file, 'coding.xlsx', (row) => row.exampleId || null);
  assert.deepEqual(fresh.categories.categories.map((c) => [c.name, c.codes]), [['Language', ['fagspråk']], ['Time', ['tid']]]);
});

test('F: Intercoder reliability is a route step in coding reliability TA, quantitative and directed content analysis, one switch away elsewhere', async () => {
  const { routeOf } = await import('../src/core/route.js');
  const route = (id, kind) => { const p = new Project(); p.chooseMethod({ id, kind, called: 'codes', help: 'after', label: id }); return routeOf(p); };
  for (const [id, kind] of [['ta', 'reliability'], ['quant', 'krippendorff'], ['dca', 'hsiehShannon'], ['dca', 'mayringDeductive']]) {
    const step = route(id, kind).find((s) => s.tool === 'intercoder');
    assert.deepEqual(step?.home, { screen: 'coding', tab: 'coders' }, `${id}/${kind}`);
  }
  assert.ok(!route('qca', 'eloKyngas').some((s) => s.tool === 'intercoder'));
  assert.ok(!route('ta', 'reflexive').some((s) => s.tool === 'intercoder'));
});

test('F3: disagreements are listed, settled one by one, each an audit trail entry; alpha uses the independent codings', async () => {
  const { bringInPartner, disagreements, settle, agreementOf, switchAlpha, CoderWork } = await import('../src/core/coders.js');
  const project = new Project({ codes: { a: ['Time'], b: ['Time', 'Money'], c: ['Money'] }, readAnswers: ['d'] });
  const file = { coder: 'KH', fingerprint: 'f', coding: { a: ['time'], b: ['Money'], c: ['Place'], d: ['Time'], e: ['Time'] }, book: { rows: [{ name: 'Place', definition: 'Where it happens', rule: '' }] } };
  assert.deepEqual(bringInPartner(project, file, 'coding-KH.xlsx'), { both: 4, differ: 3 });
  const rows = disagreements(project, new Map([['d', 0], ['c', 1], ['b', 2]]));
  assert.deepEqual(rows.map((r) => r.id), ['d', 'c', 'b']);
  assert.deepEqual(rows[2], { id: 'b', shared: ['Money'], onlyMine: ['Time'], onlyTheirs: [], parts: [], relevance: { mine: null, theirs: null }, relevanceDiffers: false });
  const before = agreementOf(project);
  settle(project, rows[1], { choice: 'theirs', reason: 'Place fits better', who: 'student 3’s answer' });
  assert.deepEqual(project.codes.codesOf('c'), ['Place']);
  assert.equal(project.codeCards.of('Place').definition, 'Where it happens', 'a new code takes the partner’s card');
  const entry = project.history.newestFirst()[0];
  assert.equal(entry.text, 'Compare coders, student 3’s answer: took the partner’s codes. I had “Money”, KH had “Place”');
  assert.equal(entry.note, 'Place fits better');
  settle(project, rows[2], { choice: 'new', code: 'Cost', who: 'x' });
  assert.deepEqual(project.codes.codesOf('b'), ['Money', 'Cost']);
  assert.throws(() => settle(project, rows[0], { choice: 'new', code: ' ', who: 'x' }), /Type the new code/);
  settle(project, rows[0], { choice: 'mine', who: 'x' });
  assert.deepEqual(project.codes.codesOf('d'), []);
  assert.deepEqual(Object.keys(project.coders.decisions).sort(), ['b', 'c', 'd']);
  assert.deepEqual(agreementOf(project), before, 'settling never changes the agreement figure');
  assert.equal(disagreements(project).length, 3, 'the list keeps the settled ones, with their decisions');
  assert.equal(project.coders.alphaOn, false, 'off by default');
  switchAlpha(project, true);
  const again = Project.fromJSON(JSON.parse(JSON.stringify(project)));
  assert.ok(again.coders instanceof CoderWork);
  assert.equal(again.coders.alphaOn, true);
  assert.deepEqual(agreementOf(again), before);
});

test('F4, design round 50: the loop line shows alpha as soon as the partner file is in, with no switch', async () => {
  const { evidenceLines } = await import('../src/ui/loopBar.js');
  const { bringInPartner } = await import('../src/core/coders.js');
  const project = new Project({ codes: { a: ['Time'], b: ['Money'] } });
  const loop = { evidence: 'agreement' };
  assert.match(evidenceLines(project, loop, [])[0], /once the two codings of the sample are compared/);
  bringInPartner(project, { coder: '', coding: { a: ['Time'], b: ['Time'] }, book: null }, 'x.xlsx');
  assert.match(evidenceLines(project, loop, [])[0], /^Krippendorff’s alpha, all codes: -?\d\.\d{3}, from 2 answers coded by both\.$/);
});

test('F1 with B2: de-identification decisions travel by fingerprint, never as words', async () => {
  const { Deidentification, findWords } = await import('../src/core/deidentify.js');
  const { deidSheet, readDeidSheet, applySharedDeid } = await import('../src/core/sharedDeid.js');
  const texts = [{ text: 'Jeg snakket med Kari i Tromsø.', personId: 'S1' }, { text: 'Kari var der.', personId: 'S2' }];
  const rows = findWords(texts);
  const kari = rows.find((r) => r.key === 'kari');
  const tromso = rows.find((r) => r.key === 'tromsø');
  const mine = new Deidentification({ own: ['snakket med'] });
  mine.replace(kari, texts);
  mine.relabel(kari.key, 'a friend');
  mine.notIdentifying = { tromsø: true };
  mine.replace(findWords(texts, mine.own).find((r) => r.key === 'snakket med'), texts);
  const { secret } = await answerFingerprints([{ id: 'a', text: texts[0].text }, { id: 'b', text: texts[1].text }]);
  const { sheet, ownLeftOut } = await deidSheet(mine, secret);
  assert.equal(ownLeftOut, 1);
  const json = JSON.stringify(sheet);
  for (const word of ['Kari', 'kari', 'Tromsø', 'tromsø', 'snakket', 'S1', 'S2']) assert.ok(!json.includes(word), `no “${word}” in the file`);
  assert.equal(sheet.rows.length, 3);
  const back = readDeidSheet(readSheets(writeSheets([sheet]).buffer));
  const partner = new Deidentification();
  const result = await applySharedDeid(partner, back, texts, secret);
  assert.deepEqual(result, { applied: 2, kept: 0, notFound: 0 });
  assert.equal(partner.replaced.kari.form, 'Kari', 'the word comes from the partner’s own file');
  assert.equal(partner.labelFor('kari', 'S2'), '[a friend]');
  assert.deepEqual(partner.replaced.kari.numbers, mine.replaced.kari.numbers);
  assert.equal(partner.notIdentifying[tromso.key], true);
  const other = new Deidentification();
  assert.equal((await applySharedDeid(other, back, texts, 'another file')).applied, 0, 'without the same interview file nothing matches');
});

test('Walk of 5 Dec, T6: the coding file names the embedding model, and a different one is noticed', async () => {
  const { codingFileSheets, readCodingFile, bringInPartner, otherModel } = await import('../src/core/coders.js');
  const theirs = new Project({ codes: { a: ['Time'] }, computerTools: { model: { id: 'nb-sbert-v2-base', version: 'e339220' } } });
  const fingerprints = await answerFingerprints([{ id: 'a', text: 'Tid er viktig' }]);
  const file = readCodingFile(readSheets(writeSheets(codingFileSheets(theirs, { fingerprints })).buffer));
  assert.equal(file.model, 'nb-sbert-v2-base, version e339220');
  const mine = new Project({ codes: { a: ['Time'] }, computerTools: { model: { id: 'paraphrase-multilingual-MiniLM-L12-v2', version: '66fc00f' } } });
  bringInPartner(mine, file, 'coding.xlsx');
  assert.deepEqual(otherModel(mine), { mine: 'paraphrase-multilingual-MiniLM-L12-v2, version 66fc00f', theirs: 'nb-sbert-v2-base, version e339220' });
  const same = new Project({ codes: { a: ['Time'] }, computerTools: { model: { id: 'nb-sbert-v2-base', version: 'e339220' } } });
  bringInPartner(same, file, 'coding.xlsx');
  assert.equal(otherModel(same), null);
  const older = new Project({ codes: { a: ['Time'] }, computerTools: { model: { id: 'x', version: '1' } } });
  bringInPartner(older, { ...file, model: '' }, 'old.xlsx');
  assert.equal(otherModel(older), null, 'a file from before says nothing, so nothing is claimed');
});

test('a codebook file saved before the phrasing audit (fingerprint key named after the interview file) still reads', () => {
  const sheets = codebookFileSheets(sharedProject(), { fingerprint: 'abc123', answers, at: Date.UTC(2026, 11, 4) });
  const about = sheets[1].rows.map(([key, value]) => [key === 'Data file fingerprint' ? ['Interview', 'file', 'fingerprint'].join(' ') : key, value]);
  const old = [sheets[0], { name: sheets[1].name, grid: about }, sheets[2]];
  assert.equal(aboutOf(old)?.fingerprint, 'abc123');
});
