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
