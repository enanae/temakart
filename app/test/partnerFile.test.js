// The files for a second coder leave with every unchecked or replaced word
// covered, and still match when they come back (22 Dec 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Project } from '../src/core/project.js';
import { findWords, projectTexts } from '../src/core/deidentify.js';
import { coveredSheets, inOwnWords, namesSheet } from '../src/core/partnerFile.js';
import { codebookFileSheets, readCodebook } from '../src/core/codebookFile.js';
import { codingFileSheets, readCodingFile, bringInPartner, restoreOwnCoding } from '../src/core/coders.js';
import { readSheets, writeSheets } from '../src/file/workbook.js';

const units = [{ id: 'B2', personId: 1, text: 'Kari hjalp oss mye. Så sa Per at vi var ferdige.' }, { id: 'B3', personId: 2, text: 'Vi møtte Solveig i Tromsø.' }];
const SECRET = 'the data file';
const fingerprints = { file: 'x', byAnswer: { B2: 'f2', B3: 'f3' } };
const NAMES = /Kari|Per\b|Solveig|Tromsø/;

const written = () => {
  const p = new Project();
  p.chooseMethod({ id: 'quant', kind: 'krippendorff', called: 'categories', help: 'after', label: 'quant' });
  p.codeAnswer('B2', 'hjelp fra Kari');
  p.codeAnswer('B2', 'hjelp fra Per');
  p.codeAnswer('B3', 'tid');
  p.codeCards.set('hjelp fra Kari', 'definition', 'Når Kari hjelper');
  p.codeCards.set('hjelp fra Kari', 'rule', 'Ikke Solveig');
  const c = p.categories.create('Kari og Per');
  p.categories.move('hjelp fra Kari', c.id);
  p.memos.add({ kind: 'code', ref: 'hjelp fra Kari' }, 'Spør Solveig om dette.');
  p.memos.add({ kind: 'category', ref: c.id }, 'Mest om Kari.');
  return p;
};
const found = (p) => { const texts = projectTexts(p, units); return [findWords(texts, p.deid.own), texts]; };
const covered = async (p, make) => {
  const own = p.deid;
  p.deid = own.withUncheckedCovered(...found(p));
  try {
    const { sheets, names } = coveredSheets(p, make());
    const extra = await namesSheet(p, names, SECRET);
    return extra ? [...sheets, extra] : sheets;
  } finally { p.deid = own; }
};
const throughFile = (sheets) => readSheets(writeSheets(sheets).buffer);
const codingFile = async (p) => throughFile(await covered(p, () => codingFileSheets(p, { fingerprints, coder: 'A' })));
const readBack = async (p, sheets) => readCodingFile(await inOwnWords(p, sheets, SECRET));

test('no name leaves in the codebook file or the coding file, whether replaced or not checked', async () => {
  const p = written();
  const [rows, texts] = found(p);
  p.deid.replace(rows.find((r) => r.word === 'Kari'), texts);
  for (const make of [() => codebookFileSheets(p, { fingerprint: 'x', answers: units }), () => codingFileSheets(p, { fingerprints, coder: 'A' })]) {
    const all = JSON.stringify(await covered(p, make));
    assert.doesNotMatch(all, NAMES);
    assert.match(all, /hjelp fra \[person \d\]/);
  }
});

test('a partner who has the same codes in full words gets them matched', async () => {
  const mine = written();
  const theirs = written();
  bringInPartner(mine, await readBack(mine, await codingFile(theirs)), 'coding.xlsx');
  assert.deepEqual(mine.coders.partner.coding, { B2: ['hjelp fra Kari', 'hjelp fra Per'], B3: ['tid'] });
  assert.equal(mine.coders.partner.groups[0]?.name, 'Kari og Per');
});

test('the match holds after a word is marked not identifying, or replaced with another number', async () => {
  const file = await codingFile(written());
  const mine = written();
  const [rows, texts] = found(mine);
  mine.deid.notIdentifying = { kari: true };
  mine.deid.replace(rows.find((r) => r.word === 'Solveig'), texts);
  assert.deepEqual((await readBack(mine, file)).coding.B3, ['tid']);
  assert.ok((await readBack(mine, file)).coding.B2.includes('hjelp fra Kari'));
});

test('a partner who works from the codebook file sends codes that match the first coder’s', async () => {
  const mine = written();
  const book = readCodebook(throughFile(await covered(mine, () => codebookFileSheets(mine, { fingerprint: 'x', answers: units }))));
  const theirs = new Project();
  theirs.bringInCodebook({ ...book, fileName: 'codebook.xlsx' }, () => null);
  for (const name of theirs.codeNames()) theirs.codeAnswer('B2', name);
  assert.deepEqual((await readBack(mine, await codingFile(theirs))).coding.B2.sort(), ['hjelp fra Kari', 'hjelp fra Per', 'tid']);
});

test('my own coding file, imported where the work still is, changes nothing', async () => {
  const p = written();
  restoreOwnCoding(p, await readBack(p, await codingFile(p)), 'coding.xlsx', () => null);
  assert.deepEqual(p.codeNames(), ['hjelp fra Kari', 'hjelp fra Per', 'tid']);
  assert.equal(p.codeCards.of('hjelp fra Kari').definition, 'Når Kari hjelper');
  assert.deepEqual(p.categories.categories.map((c) => c.name), ['Kari og Per']);
});

test('two codes that would look the same are kept apart', async () => {
  const p = written();
  const [rows, texts] = found(p);
  for (const word of ['Kari', 'Per']) { const row = rows.find((r) => r.word === word); p.deid.replace(row, texts); p.deid.relabel(row.key, 'a guide'); }
  const sheets = await codingFile(p);
  assert.equal(new Set(readCodingFile(sheets).coding.B2).size, 2);
  assert.deepEqual((await readBack(p, sheets)).coding.B2.sort(), ['hjelp fra Kari', 'hjelp fra Per']);
});

test('a partner’s own name that looks like one of mine is not taken for it', async () => {
  const mine = new Project();
  mine.codeAnswer('B2', 'hjelp fra Kari');
  await codingFile(mine); // sent as [person 1]
  const theirs = new Project();
  theirs.codeAnswer('B2', 'hjelp fra Per');
  const { coding } = await readBack(mine, await codingFile(theirs));
  assert.doesNotMatch(coding.B2.join(), /Kari/);
});

test('a form sent earlier is not used again once a word in it has to be covered', async () => {
  const p = written();
  p.codeAnswer('B2', 'Kari og kantina');
  await codingFile(p);
  const [row] = findWords(projectTexts(p, units), ['kantina']).filter((r) => r.word.toLowerCase() === 'kantina');
  p.deid.replace(row, projectTexts(p, units));
  assert.doesNotMatch(JSON.stringify(await codingFile(p)), /kantina/i);
});
