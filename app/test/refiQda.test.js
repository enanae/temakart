import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectQde, projectQdpx, codebookQdc, readQdc, shownPlace } from '../src/core/refiQda.js';
import { readXml, element } from '../src/file/xml.js';
import { zipStored, crc32 } from '../src/file/zip.js';
import { findWords, projectTexts } from '../src/core/deidentify.js';
import { buildParagraphUnits } from '../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../src/core/answers.js';
import { piecesOfAnswer } from '../src/core/quotes.js';
import { Project } from '../src/core/project.js';

const raw = [
  { answerId: 'a1', personId: 's1', question: 'Fordeler', background: { Fakultet: 'HF', År: '1' }, text: 'Jeg jobbet med Kari i gruppa.' },
  { answerId: 'a2', personId: 's1', question: 'Ulemper', background: { Fakultet: 'HF', År: '1' }, text: 'Mye tid 🙂 og møter.' },
  { answerId: 'a3', personId: 's2', question: 'Fordeler', background: { Fakultet: 'SV', År: '2' }, text: 'Nyttig å se andre fag.' },
];
const units = buildParagraphUnits(raw);
const answers = answersFromUnits(units);

function setup() {
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  p.codeAnswer('a1', 'samarbeid');
  p.codeAnswer('a3', 'nytte');
  p.codeSegment('a2', 0, 8, 'tidsbruk'); // "Mye tid "
  p.codeSegment('a2', 14, 19, 'møter'); // "møter", after the emoji
  p.condenseUnit({ answer: 'a2', segment: p.codes.segments[0].id }, 'tar tid');
  const top = p.categories.create('Working together');
  top.codes.push('samarbeid');
  const sub = p.categories.create('Costs', top.id);
  sub.codes.push('tidsbruk');
  p.writeCard('samarbeid', 'definition', 'Working with Kari or others');
  p.writeCard('samarbeid', 'rule', 'Only when the student did the work');
  p.writeCard('samarbeid', 'example', 'a1');
  p.writeMemo({ kind: 'code', ref: 'samarbeid' }, 'Often about Kari.', 'the code');
  p.writeMemo({ kind: 'answer', ref: 'a3' }, 'Short but clear.', 'an answer');
  p.writeMemo({ kind: 'project', ref: null }, 'First thoughts.', 'the project');
  const texts = projectTexts(p, units);
  p.replaceWord(findWords(texts).find((r) => r.key === 'kari'), texts);
  let n = 0;
  const guid = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
  const context = { answers, numbers: blindNumbers(answers.map((a) => a.personId)), groupNames: ['Fakultet', 'År'], fileName: 'intervjuer.xlsx', origin: 'temakart test' };
  return { p, context, guid };
}

const all = (node, name) => [...(node.name === name ? [node] : []), ...node.children.flatMap((c) => all(c, name))];

test('one document and one case per student, answers under their question, with placeholders', () => {
  const { p, context, guid } = setup();
  const { qde, sources, students } = projectQde(p, context, { guid, at: Date.UTC(2026, 11, 6) });
  assert.equal(students, 2);
  assert.equal(sources.length, 2 + 3 + 1, 'two documents, three memos and the audit trail');
  const root = readXml(qde);
  assert.equal(root.name, 'Project');
  assert.equal(root.attributes.xmlns, 'urn:QDA-XML:project:1.0');
  const docs = all(root, 'TextSource');
  assert.equal(docs.length, 2);
  assert.equal(all(root, 'Note').length, 4);
  const first = sources.find((s) => docs[0].attributes.plainTextPath === `internal://${s.guid}.txt`);
  assert.ok(first.text.startsWith('Fordeler\nJeg jobbet med [person 1] i gruppa.\n\nUlemper\nMye tid'));
  assert.ok(!sources.some((s) => s.text.includes('Kari')));
  assert.ok(!qde.includes('Kari'));
  const cases = all(root, 'Case');
  assert.deepEqual(cases.map((c) => c.attributes.name).sort(), docs.map((d) => d.attributes.name).sort());
  const variables = all(root, 'Variable');
  assert.deepEqual(variables.map((v) => [v.attributes.name, v.attributes.typeOfVariable]), [['Fakultet', 'Text'], ['År', 'Integer']]);
});

test('whole-answer codes cover the answer; segments keep their place, counted in code points', () => {
  const { p, context, guid } = setup();
  const { qde, sources } = projectQde(p, context, { guid });
  const root = readXml(qde);
  const codeName = new Map(all(root, 'Code').map((c) => [c.attributes.guid, c.attributes.name]));
  const doc = all(root, 'TextSource').find((d) => all(d, 'PlainTextSelection').length === 3);
  const text = [...sources.find((s) => doc.attributes.plainTextPath.includes(s.guid)).text]; // code points
  const coded = all(doc, 'PlainTextSelection').map((s) => ({
    words: text.slice(Number(s.attributes.startPosition), Number(s.attributes.endPosition)).join(''),
    codes: all(s, 'CodeRef').map((r) => codeName.get(r.attributes.targetGUID)),
    condensed: s.children.find((c) => c.name === 'Description')?.text,
  }));
  assert.deepEqual(coded[0], { words: 'Jeg jobbet med [person 1] i gruppa.', codes: ['samarbeid'], condensed: undefined });
  assert.deepEqual(coded[1], { words: 'Mye tid ', codes: ['tidsbruk'], condensed: 'tar tid' });
  assert.equal(coded[2].words, 'møter');
  assert.deepEqual(coded[2].codes, ['møter']);
});

test('categories hold their subcategories and codes; codes carry definition, rule and memos', () => {
  const { p, context, guid } = setup();
  const { qde, sources } = projectQde(p, context, { guid });
  const root = readXml(qde);
  const textOf = (note) => sources.find((s) => note.attributes.plainTextPath === `internal://${s.guid}.txt`)?.text;
  const book = all(root, 'CodeBook')[0];
  const top = book.children[0].children;
  assert.deepEqual(top.map((c) => [c.attributes.name, c.attributes.isCodable]), [['Working together', 'false'], ['nytte', 'true'], ['møter', 'true']]);
  const working = top[0];
  assert.deepEqual(working.children.filter((c) => c.name === 'Code').map((c) => c.attributes.name), ['Costs', 'samarbeid']);
  const samarbeid = all(working, 'Code').find((c) => c.attributes.name === 'samarbeid');
  const description = samarbeid.children.find((c) => c.name === 'Description').text;
  assert.match(description, /^Working with \[person 1\] or others\n\nCoding rule: Only when the student did the work\n\nAnchor example: the answer of student \d+ \(answer id a1\)$/);
  assert.equal(samarbeid.attributes.color, '#a7a9f3');
  const notes = all(root, 'Note');
  const memo = notes.find((n) => textOf(n) === 'Often about [person 1].');
  assert.match(memo.attributes.name, /^Memo 1 on the code “samarbeid” \(\d{4}-\d\d-\d\d\)$/);
  assert.ok(memo, 'memo text goes out with placeholders');
  assert.ok(samarbeid.children.some((c) => c.name === 'NoteRef' && c.attributes.targetGUID === memo.attributes.guid));
  assert.ok(notes.some((n) => n.attributes.name === 'Audit trail'));
  const projectRefs = root.children.filter((c) => c.name === 'NoteRef').map((r) => notes.find((n) => n.attributes.guid === r.attributes.targetGUID).attributes.name);
  assert.equal(projectRefs.length, 2);
  const answerMemo = notes.find((n) => textOf(n) === 'Short but clear.');
  assert.match(answerMemo.attributes.name, /^Memo 2 on an answer of student \d+/);
  const selection = all(root, 'PlainTextSelection').find((s) => s.children.some((c) => c.name === 'NoteRef' && c.attributes.targetGUID === answerMemo.attributes.guid));
  assert.ok(selection, 'a memo on an answer is linked to that answer');
});

test('a group left out after the check is not named in the variables', () => {
  const { p, context, guid } = setup();
  const { qde } = projectQde(p, { ...context, leaveOut: new Set(['Fakultet: HF · År: 1']) }, { guid });
  assert.ok(!qde.includes('>HF<'));
  assert.ok(qde.includes('left out: a group of fewer than five students'));
  assert.ok(qde.includes('>SV<'));
});

test('the .qdpx is a zip with project.qde and one source file per student', () => {
  const { p, context, guid } = setup();
  const { bytes, sources } = projectQdpx(p, context, { guid, at: Date.UTC(2026, 11, 6) });
  assert.deepEqual([...bytes.slice(0, 4)], [0x50, 0x4b, 0x03, 0x04]);
  const names = new TextDecoder().decode(bytes);
  assert.ok(names.includes('project.qde'));
  for (const s of sources) assert.ok(names.includes(`sources/${s.guid}.txt`));
});

test('crc32 matches the known value and a zip names its files', () => {
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const zip = zipStored([{ name: 'a.txt', bytes: new TextEncoder().encode('hei') }], Date.UTC(2026, 0, 1));
  assert.equal(zip.length, 30 + 5 + 3 + 46 + 5 + 22);
});

test('a .qdc written by temakart reads back into the same codebook fields', () => {
  const { p, context, guid } = setup();
  const { xml } = codebookQdc(p, { answersById: new Map(answers.map((a) => [a.id, a])), numbers: context.numbers, origin: 'temakart test', guid });
  assert.ok(xml.includes('xmlns="urn:QDA-XML:codebook:1.0"'));
  assert.ok(!xml.includes('NoteRef'), 'the codebook schema has no notes');
  const { rows, groups } = readQdc(xml);
  assert.equal(groups, 2);
  assert.deepEqual(rows.find((r) => r.name === 'samarbeid'), { name: 'samarbeid', definition: 'Working with [person 1] or others', rule: 'Only when the student did the work', example: '' });
  assert.equal(rows.length, 4);
});

test('a .qdc from another program: nested codes, prefixes, entities and CDATA', () => {
  const qdc = `<?xml version="1.0" encoding="utf-8"?>
    <!-- made elsewhere -->
    <qda:CodeBook xmlns:qda="urn:QDA-XML:codebook:1.0" origin="NVivo">
      <qda:Codes>
        <qda:Code guid="1" name="Benefits &amp; gains" isCodable="true">
          <qda:Description><![CDATA[What <students> gain]]></qda:Description>
          <qda:Code guid="2" name="Skills" isCodable="true"/>
        </qda:Code>
        <qda:Code guid="3" name="Costs" isCodable="false"><qda:Code guid="4" name="Time &#248;" isCodable="true"/></qda:Code>
      </qda:Codes>
    </qda:CodeBook>`;
  const { rows, groups } = readQdc(qdc);
  assert.deepEqual(rows.map((r) => r.name), ['Benefits & gains', 'Skills', 'Time ø']);
  assert.equal(rows[0].definition, 'What <students> gain');
  assert.equal(groups, 1);
});

// Backlog 5.2: both coders' coding in one project, one user per coder.
test('the partner’s coding goes in the same .qdpx as a second user', () => {
  const { p, context, guid } = setup();
  p.coders.me = 'AE';
  p.coders.partner = {
    name: 'KB', coding: { a1: ['samarbeid'], a2: ['egen kode'] },
    parts: { a1: { whole: ['samarbeid'], parts: [] }, a2: { whole: [], parts: [{ from: 0, to: 8, code: 'egen kode' }, { from: 0, to: 8, code: 'tidsbruk' }] } },
  };
  const { qde } = projectQde(p, context, { guid, at: Date.UTC(2026, 11, 9) });
  const root = readXml(qde);
  const users = all(root, 'User').map((u) => u.attributes);
  assert.deepEqual(users.map((u) => u.name), ['AE', 'KB']);
  const kb = users[1].guid;
  const codeNameOf = new Map(all(root, 'Code').map((c) => [c.attributes.guid, c.attributes.name]));
  const theirs = all(root, 'Coding').filter((c) => c.attributes.creatingUser === kb).map((c) => codeNameOf.get(c.children[0].attributes.targetGUID)).sort();
  assert.deepEqual(theirs, ['egen kode', 'samarbeid', 'tidsbruk'], 'every partner code, with their own code added to the codebook');
  const mine = all(root, 'Coding').filter((c) => c.attributes.creatingUser === users[0].guid).length;
  assert.equal(mine, 4, 'my own codings are unchanged');
  const segment = all(root, 'PlainTextSelection').find((s) => s.attributes.creatingUser === kb && s.attributes.name.includes('coded segment'));
  assert.equal(segment.children.filter((c) => c.name === 'Coding').length, 2, 'two codes on the same part share one selection');
  assert.match(all(root, 'Description').at(-1).text, /two coders, AE and KB/);
});

test('recoding yourself is not a second coder', () => {
  const { p, context, guid } = setup();
  p.coders.partner = { name: 'me', self: true, coding: { a1: ['nytte'] } };
  const { qde } = projectQde(p, context, { guid });
  assert.deepEqual(all(readXml(qde), 'User').map((u) => u.attributes.name), ['temakart']);
});

// Backlog 5.3: a .qdc codebook's parent codes become categories, with
// their levels, as in the project it came from.
test('a .qdc imported into a new project brings its categories and levels', () => {
  const { p, context, guid } = setup();
  const { xml } = codebookQdc(p, { answersById: new Map(answers.map((a) => [a.id, a])), numbers: context.numbers, origin: 'temakart test', guid });
  const { rows, tree } = readQdc(xml);
  const partner = new Project();
  partner.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  const report = partner.bringInCodebook({ rows, tree, fileName: 'codebook.qdc' }, () => null);
  assert.equal(report.categories, 2);
  assert.equal(report.grouped, 2);
  const top = partner.categories.categories.find((c) => c.name === 'Working together');
  const sub = partner.categories.categories.find((c) => c.name === 'Costs');
  assert.deepEqual(top.codes, ['samarbeid']);
  assert.deepEqual(sub.codes, ['tidsbruk']);
  assert.equal(sub.parent, top.id);
  assert.equal(partner.categories.categoryOf('nytte'), null);
  assert.match(partner.history.entries.at(-1).text, /grouped 2 codes into 2 categories from its parent codes/);
  const again = partner.bringInCodebook({ rows, tree, fileName: 'codebook.qdc' }, () => null);
  assert.equal(again.grouped, undefined, 'importing twice makes no second set of categories');
  assert.equal(partner.categories.categories.length, 2);
});

test('a codable parent code from another program becomes a category holding itself and its children', () => {
  const { rows, tree } = readQdc(`<CodeBook><Codes><Code name="Benefits" isCodable="true"><Code name="Skills" isCodable="true"/></Code><Code name="Alone" isCodable="true"/></Codes></CodeBook>`);
  const p = new Project();
  const report = p.bringInCodebook({ rows, tree, fileName: 'nvivo.qdc' }, () => null);
  assert.equal(report.categories, 1);
  assert.deepEqual([...p.categories.categories[0].codes].sort(), ['Benefits', 'Skills']);
  assert.equal(p.categories.categoryOf('Alone'), null);
});

test('files that are not codebooks get a message that says so', () => {
  assert.throws(() => readQdc('<a><b></a>'), /could not be read as XML/);
  assert.throws(() => readQdc('<Other/>'), /not a REFI-QDA codebook/);
  assert.throws(() => readQdc('<CodeBook><Codes></Codes></CodeBook>'), /no codes/);
});

test('a codebook with no codes cannot be saved as .qdc', () => {
  assert.throws(() => codebookQdc(new Project(), { answersById: new Map(), numbers: new Map() }), /no codes yet/);
});

test('a segment that touches a placeholder takes all of it', () => {
  const { p } = setup();
  const pieces = piecesOfAnswer(p.deid, 'a1', 's1', raw[0].text);
  const at = raw[0].text.indexOf('Kari');
  assert.equal(shownPlace(pieces, at + 2), at);
  assert.equal(shownPlace(pieces, at + 2, true), at + '[person 1]'.length);
  assert.equal(shownPlace(pieces, raw[0].text.length, true), 'Jeg jobbet med [person 1] i gruppa.'.length);
});

test('the writer escapes text and attributes and drops characters XML cannot hold', () => {
  assert.equal(element('A', { name: 'a "b" <c>\nd' }, [{ text: 'x & y\u0001' }]), '<A name="a &quot;b&quot; &lt;c&gt;&#10;d">x &amp; y</A>');
});

test('a .qdpx saved by this app opens again with its codes on the same words', async () => {
  const { qdpxTranscripts } = await import('../src/file/qdpx.js');
  const { p, context, guid } = setup();
  const { bytes } = projectQdpx(p, context, { guid, at: Date.UTC(2026, 11, 6) });
  const { files } = await qdpxTranscripts(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  const coded = files.flatMap((f) => f.codings.map((c) => [c.code, f.text.slice(c.start, c.end)]));
  assert.ok(coded.some(([code, words]) => code === 'møter' && words === 'møter'), 'a part after an emoji keeps its place');
  assert.ok(coded.some(([code, words]) => code === 'tidsbruk' && words.startsWith('Mye tid')));
  assert.ok(coded.some(([code, words]) => code === 'nytte' && words === 'Nyttig å se andre fag.'));
});

// Two-week plan C2: an answer typed in Excel on Windows can hold CR LF. The
// file is written with LF only, so a reader that joins CR LF into one break
// and a reader that does not count the same places.
test('line breaks are LF only, and coded places stay on their words after a CR LF', () => {
  const crlf = [
    { answerId: 'b1', personId: 's1', question: 'Fordeler', background: {}, text: 'Første linje.\r\nAndre linje.\r\nTredje.' },
    { answerId: 'b2', personId: 's1', question: 'Ulemper', background: {}, text: 'Gammel Mac\rlinje og tid.' },
  ];
  const list = answersFromUnits(buildParagraphUnits(crlf));
  const p = new Project();
  p.chooseMethod({ id: 'qca', kind: 'eloKyngas', called: 'categories', help: 'while', label: 'Qualitative content analysis' });
  p.codeSegment('b1', 15, 27, 'andre'); // "Andre linje."
  p.codeSegment('b1', 29, 36, 'tredje'); // "Tredje."
  p.codeAnswer('b2', 'tid');
  const context = { answers: list, numbers: blindNumbers(list.map((a) => a.personId)), groupNames: [], fileName: 'crlf.xlsx', origin: 'temakart test' };
  const { qde, sources } = projectQde(p, context);
  const root = readXml(qde);
  const doc = all(root, 'TextSource')[0];
  const source = sources.find((s) => doc.attributes.plainTextPath.includes(s.guid)).text;
  assert.ok(!source.includes('\r'), 'no CR in the document');
  const text = [...source];
  const words = all(doc, 'PlainTextSelection').map((s) => text.slice(Number(s.attributes.startPosition), Number(s.attributes.endPosition)).join(''));
  assert.deepEqual(words, ['Andre linje.', 'Tredje.', 'Gammel Mac\nlinje og tid.']);
});
