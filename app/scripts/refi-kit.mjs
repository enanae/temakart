// Two-week plan C2: the REFI-QDA import kit. Writes a small made-up project
// as .qdpx and .qdc, and a check sheet listing, for every coding, the exact
// words it must cover in NVivo, ATLAS.ti or MAXQDA after import. Codings sit
// late in documents with many line breaks, after Norwegian letters and an
// emoji, so a program that counts places differently (CR LF, UTF-16 units)
// shows a coding shifted off its words at once. Made-up text only.
//
//   node scripts/refi-kit.mjs /mnt/project-files/refi-qda/kit
import fs from 'node:fs';
import path from 'node:path';
import { projectQdpx, codebookQdc } from '../src/core/refiQda.js';
import { zipStored } from '../src/file/zip.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { Project } from '../src/core/project.js';

const out = process.argv[2] ?? 'refi-kit';
fs.mkdirSync(out, { recursive: true });

const Q1 = 'What did you gain from working across subjects?';
const Q2 = 'What was hard about it?';
const raw = [
  ['s1', 'HF', '1', Q1, 'We met every week.\nAt first we talked past each other.\nThen we built a shared word list.\nThe word list helped the most.'],
  ['s1', 'HF', '1', Q2, 'Finding a time to meet. Everyone had different timetables.'],
  ['s2', 'SV', '2', Q1, 'I learnt how economists think about cost.\r\nThat changed my own thesis.\r\nI now ask who pays.'],
  ['s2', 'SV', '2', Q2, 'Grading was unclear 🙂 and nobody owned the report.'],
  ['s3', 'MN', '3', Q1, 'Practical uses for my models.\nA nurse showed me what a ward needs.\nÆrlig talt var det øyeåpnende.'],
  ['s3', 'MN', '3', Q2, 'Too many meetings.'],
  ['s4', 'HF', '2', Q1, 'Nothing much.'],
  ['s4', 'HF', '2', Q2, 'The group never agreed on a question.\n\nWe split the work and wrote separate parts.\n\nThe report read like four reports.'],
];
const units = buildParagraphUnits(raw.map(([personId, Fakultet, År, question, text], i) => ({ answerId: `k${i + 1}`, personId, question, background: { Fakultet, År }, text })));
const answers = answersFromUnits(units);
const byText = (person, question) => answers.find((a) => a.personId === person && a.question === question);

const p = new Project();
p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
const checks = [];
// A coding on a whole answer.
const whole = (person, question, code) => { const a = byText(person, question); p.codeAnswer(a.id, code); checks.push({ code, student: person, words: a.text.replace(/\r\n?/g, '\n') }); };
// A coding on the given words inside an answer.
const part = (person, question, words, code) => {
  const a = byText(person, question);
  const from = a.text.indexOf(words);
  if (from < 0) throw new Error(`"${words}" is not in ${a.id}`);
  p.codeSegment(a.id, from, from + words.length, code);
  checks.push({ code, student: person, words });
};
part('s1', Q1, 'The word list helped the most.', 'shared language');
whole('s1', Q2, 'time');
part('s2', Q1, 'I now ask who pays.', 'own thinking changed');
part('s2', Q2, 'nobody owned the report.', 'unclear roles');
part('s3', Q1, 'Ærlig talt var det øyeåpnende.', 'eye-opening');
whole('s3', Q2, 'time');
part('s4', Q2, 'The report read like four reports.', 'unclear roles');
const gains = p.categories.create('Gains');
gains.codes.push('shared language', 'own thinking changed', 'eye-opening');
const costs = p.categories.create('Costs');
costs.codes.push('time', 'unclear roles');
p.writeCard('time', 'definition', 'The student names time or meetings as a cost.');
p.writeCard('time', 'rule', 'Only when time is the main point of the answer.');
p.writeMemo({ kind: 'code', ref: 'unclear roles' }, 'Seen in SV and HF, not MN yet.', 'the code');
p.writeMemo({ kind: 'project', ref: null }, 'Made-up project for checking imports.', 'the project');

const numbers = blindNumbers(answers.map((a) => a.personId));
const context = { answers, numbers, groupNames: ['Fakultet', 'År'], fileName: 'refi-kit.xlsx', origin: 'temakart REFI-QDA kit' };
const at = Date.UTC(2026, 11, 9);
const { bytes } = projectQdpx(p, context, { at });
fs.writeFileSync(path.join(out, 'temakart-kit.qdpx'), bytes);
// A second file for MAXQDA: the same places, counted with one character per
// line break, but the document files written with CR LF. QualCoder offers
// the same for export ("Add line ending character for MAXQDA importation"),
// which suggests MAXQDA may want CR LF files. Try the first file first.
const made = projectQdpx(p, context, { at });
const encoder = new TextEncoder();
const documents = new Set([...made.qde.matchAll(/<TextSource [^>]*plainTextPath="internal:\/\/([^"]+)"/g)].map((m) => m[1]));
const crlf = zipStored([
  { name: 'project.qde', bytes: encoder.encode(made.qde) },
  ...made.sources.map((s) => ({ name: `sources/${s.guid}.txt`, bytes: encoder.encode(documents.has(`${s.guid}.txt`) ? s.text.replace(/\n/g, '\r\n') : s.text) })),
], at);
fs.writeFileSync(path.join(out, 'temakart-kit-crlf-for-maxqda.qdpx'), crlf);
const answersById = new Map(answers.map((a) => [a.id, a]));
fs.writeFileSync(path.join(out, 'temakart-kit.qdc'), codebookQdc(p, { answersById, numbers, origin: context.origin }).xml);
const studentName = (id) => `Student ${numbers.get(id)}`;
const sheet = checks.map((c, i) => `| ${i + 1} | ${studentName(c.student)} | ${c.code} | ${c.words.replace(/\n/g, ' ⏎ ')} |`).join('\n');
fs.writeFileSync(path.join(out, 'check-sheet.md'), `# Check sheet: every coding and the exact words it must cover\n\n⏎ marks a line break inside the coded words.\n\n| # | Document | Code | Words, first to last character |\n|---|---|---|---|\n${sheet}\n`);
console.log(`Wrote ${out}: temakart-kit.qdpx (${bytes.length} bytes), temakart-kit.qdc, check-sheet.md, ${checks.length} codings`);
