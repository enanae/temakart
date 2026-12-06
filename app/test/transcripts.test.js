import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseTranscript, interviewerOf, transcriptRows } from '../src/core/transcripts.js';
import { transcriptsAsSheet } from '../src/file/transcriptFiles.js';
import { docxText } from '../src/file/docx.js';
import { readSheets } from '../src/file/workbook.js';
import { qdpxTranscripts } from '../src/file/qdpx.js';
import { zipStored } from '../src/file/zip.js';

const DIR = new URL('../../test-data/transcripts/', import.meta.url);
const bytesOf = (name) => { const b = fs.readFileSync(new URL(name, DIR)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('speaker labels used twice are speakers; a label used once at the top is a variable', () => {
  const { meta, turns } = parseTranscript('Faculty: Humanities\n\nI: How was it?\n\nR: Good.\nReally good: yes.\n\nI: Why?\n\nR: Because.');
  assert.deepEqual(meta, { Faculty: 'Humanities' });
  assert.deepEqual(turns.map((t) => t.speaker), ['I', 'R', 'I', 'R']);
  assert.equal(turns[1].text, 'Good.\nReally good: yes.');
  assert.equal(interviewerOf(turns), 'I');
});

test('guide questions are the ones asked in most interviews; follow-ups count under the one before', () => {
  const a = 'I: What do you study?\nR: Physics.\nI: And what did your friends say about that?\nR: Not much.\nI: How was the group work?\nR: Fine.';
  const b = 'I: What do you study?\nR: History.\nI: How was the group work?\nR: Hard.';
  const { rows, summary } = transcriptRows([{ name: 'b.txt', text: b }, { name: 'a.txt', text: a }]);
  assert.equal(summary.guide, 2);
  assert.deepEqual(rows[0].slice(0, 4), ['Interview', 'Question number', 'Question', 'Answer']);
  // a.txt comes first in file-name order, so it is Interview 1
  assert.deepEqual(rows.slice(1, 4).map((r) => [r[0], r[1], r[3]]), [['Interview 1', 1, 'Physics.'], ['Interview 1', 1, 'Not much.'], ['Interview 1', 2, 'Fine.']]);
});

test('a text without speaker labels gives one answer per paragraph', () => {
  const { rows } = transcriptRows([{ name: 'x.txt', text: 'First thought.\n\nSecond thought.' }]);
  assert.deepEqual(rows.slice(1).map((r) => r[3]), ['First thought.', 'Second thought.']);
});

test('a Word transcript is read paragraph by paragraph', async () => {
  const text = await docxText(bytesOf('INT-013.docx'));
  assert.match(text, /^I: /);
  assert.ok(parseTranscript(text).turns.length >= 8);
});

test('the synthetic transcripts and their variables become one sheet the app reads like any spreadsheet', async () => {
  const names = fs.readdirSync(DIR).sort();
  const { bytes, name, summary } = await transcriptsAsSheet(names.map((n) => ({ name: n, bytes: bytesOf(n) })));
  assert.equal(summary.interviews, 15);
  assert.equal(summary.guide, 6);
  assert.equal(name, '15 interview transcripts.xlsx');
  const [sheet] = readSheets(bytes);
  assert.ok(sheet.columns.includes('Faculty') && sheet.columns.includes('Gender'));
  assert.ok(sheet.rows.every((r) => !/^(I|R):/.test(r.Answer)));
  assert.ok(sheet.rows.every((r) => !/INT-0/.test(r.Interview)));
});

test('a REFI-QDA project gives its text sources and case variables', async () => {
  const qde = `<?xml version="1.0"?><Project xmlns="urn:QDA-XML:project:1.0"><Variables><Variable guid="v1" name="Faculty" typeOfVariable="Text"/></Variables>
    <Cases><Case guid="c1" name="A"><VariableValue><VariableRef targetGUID="v1"/><TextValue>Humanities</TextValue></VariableValue><SourceRef targetGUID="s1"/></Case></Cases>
    <Sources><TextSource guid="s1" name="Anna" plainTextPath="internal://f1.txt"/></Sources></Project>`;
  const enc = new TextEncoder();
  const zip = zipStored([{ name: 'project.qde', bytes: enc.encode(qde) }, { name: 'sources/f1.txt', bytes: enc.encode('I: Why?\nA: Because.\nI: Really?\nA: Yes.') }]);
  const { files, variables } = await qdpxTranscripts(zip.buffer);
  assert.deepEqual(files.map((f) => f.name), ['Anna']);
  assert.deepEqual(variables, { anna: { Faculty: 'Humanities' } });
});

test('codes in a REFI-QDA project land on the answers they were put on, whole or in part', async () => {
  const text = 'I: Why did you join? 🙂\nAnna: Because of my friends, mostly.\nI: Anything else?\nAnna: The teacher was good. And the topic.';
  const at = (words) => [...text.slice(0, text.indexOf(words))].length; // REFI-QDA counts code points
  const span = (words) => `startPosition="${at(words)}" endPosition="${at(words) + [...words].length}"`;
  const qde = `<?xml version="1.0"?><Project xmlns="urn:QDA-XML:project:1.0">
    <CodeBook><Codes><Code guid="g1" name="Reasons" isCodable="false"><Code guid="c1" name="friends" isCodable="true"><Description>Joined because of people they know</Description></Code>
      <Code guid="c2" name="teaching" isCodable="true"/></Code></Codes></CodeBook>
    <Sources><TextSource guid="s1" name="Anna" plainTextPath="internal://f1.txt">
      <PlainTextSelection guid="p1" ${span('Because of my friends, mostly.')}><Coding guid="k1"><CodeRef targetGUID="c1"/></Coding></PlainTextSelection>
      <PlainTextSelection guid="p2" ${span('The teacher was good.')}><Coding guid="k2"><CodeRef targetGUID="c2"/></Coding></PlainTextSelection>
      <PlainTextSelection guid="p3" ${span('Why did you join?')}><Coding guid="k3"><CodeRef targetGUID="c2"/></Coding></PlainTextSelection>
    </TextSource></Sources></Project>`;
  const enc = new TextEncoder();
  const zip = zipStored([{ name: 'project.qde', bytes: enc.encode(qde) }, { name: 'sources/f1.txt', bytes: enc.encode(text) }]);
  const { bytes, codes } = await transcriptsAsSheet([{ name: 'anna.qdpx', bytes: zip.buffer }]);
  const [sheet] = readSheets(bytes);
  const answerOf = (row) => sheet.rows[row].Answer;
  // The interviewer's question is not an answer, so its code is not brought in.
  assert.equal(codes.codings.length, 2);
  const [friends, teaching] = codes.codings;
  assert.deepEqual([friends.code, friends.from, friends.to], ['friends', null, null]);
  assert.equal(answerOf(friends.row), 'Because of my friends, mostly.');
  assert.equal(teaching.code, 'teaching');
  assert.equal(answerOf(teaching.row).slice(teaching.from, teaching.to), 'The teacher was good.');
  assert.deepEqual(codes.definitions, { friends: { definition: 'Joined because of people they know', rule: '' } });
});

test('parent codes in a REFI-QDA project become categories, at most three levels', async () => {
  const { Project } = await import('../src/core/project.js');
  const p = new Project();
  for (const [id, code] of [['R2', 'friends'], ['R3', 'teacher'], ['R4', 'deep'], ['R5', 'alone']]) p.codeAnswer(id, code);
  const node = (name, ...children) => ({ name, children });
  const tree = [
    node('Reasons', node('People', node('friends'), node('teacher')), node('never used')),
    node('L1', node('L2', node('L3', node('L4', node('deep'))))),
    node('alone'),
  ];
  const report = p.bringInCodeTree(tree);
  const cats = p.categories;
  const named = (n) => cats.categories.find((c) => c.name === n);
  assert.deepEqual(named('People').codes, ['friends', 'teacher']);
  assert.equal(cats.parentOf(named('People')).name, 'Reasons');
  assert.ok(!cats.categories.some((c) => c.name === 'never used'), 'codes not put on any answer are left out');
  assert.deepEqual(named('L3').codes, ['deep'], 'below the third level, codes go in the third-level category');
  assert.ok(!named('L4'));
  assert.equal(cats.categoryOf('alone'), null, 'a code with nothing above it stays ungrouped');
  assert.deepEqual(report, { made: 5, placed: 3, left: 0 });
  assert.match(p.history.entries?.at?.(-1)?.text ?? JSON.stringify(p.history), /Grouped 3 imported codes into 5 categories/);
  // Opening the same project again changes nothing.
  assert.deepEqual(p.bringInCodeTree(tree), { made: 0, placed: 0, left: 0 });
});
