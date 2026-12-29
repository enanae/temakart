// The REFI-QDA exchange standard (qdasoftware.org, version 1.5): the open
// format NVivo, ATLAS.ti, MAXQDA, QualCoder and others read and write.
// A project file (.qdpx) moves the whole project to one of them, for
// example to go on inside TSD or to hand it to a supervisor; a codebook
// file (.qdc) moves only the codes. Pure functions: the screen saves the
// result, after the check before export.
//
// How a temakart project maps onto the standard (walked 6 December 2026,
// option A, /mnt/project-files/refi-qda/walk.md):
// - one text document per student, each answer under its question;
// - codes on whole answers and coded segments as coded selections, a
//   condensed meaning unit as the selection's description;
// - categories as codes that hold codes (isCodable false), up to three
//   levels, with a code's definition and coding rule as its description;
// - one case per student, with the group columns as variables;
// - memos as notes, linked to what they are about; the audit trail as one
//   note on the project.
// Every text goes out as it shows in the project, with placeholders.
import { writesDefinitions, definitionOf } from './themeTexts.js';
import { placeholderNote } from './deidentify.js';
import { condensedOf, partUnit } from './meaningUnits.js';
import { element, textElement, readXml } from '../file/xml.js';
import { zipStored } from '../file/zip.js';
import { piecesOfAnswer, piecesText } from './quotes.js';
import { trailText } from './reportTables.js';
import { LEFT_OUT, groupKeyOf } from './columnsTogether.js';
import { idForFile } from './besideAnswers.js';
import { sameName } from './names.js';

const PROJECT_NS = 'urn:QDA-XML:project:1.0';
const CODEBOOK_NS = 'urn:QDA-XML:codebook:1.0';
const XML_HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';

// The highlighter colours of the style guide (styles.css --hl1 to --hl10).
const HIGHLIGHTER_HEX = { '--hl1': '#a7a9f3', '--hl2': '#f6959b', '--hl3': '#c2b868', '--hl4': '#45e2c2', '--hl5': '#bfd853', '--hl6': '#fdbdf5', '--hl7': '#ffb35c', '--hl8': '#8fb3c7', '--hl9': '#c9b5a6', '--hl10': '#ead2b0' };

const RULE = 'Coding rule: ';
const EXAMPLE = 'Anchor example: ';
const isoTime = (at) => new Date(at).toISOString().replace(/\.\d{3}Z$/, 'Z');
const isoDay = (at) => new Date(at).toISOString().slice(0, 10);

const newGuid = () => globalThis.crypto.randomUUID();

// The standard counts places in a text in Unicode code points, from 0;
// JavaScript counts UTF-16 units. They differ only after characters such
// as emoji.
const codePointsBefore = (text, index) => {
  let n = 0;
  for (let i = 0; i < index; i++) {
    const unit = text.charCodeAt(i);
    if (unit < 0xdc00 || unit > 0xdfff || i === 0 || text.charCodeAt(i - 1) < 0xd800 || text.charCodeAt(i - 1) > 0xdbff) n += 1;
  }
  return n;
};

// Line breaks are written as LF only. An answer typed in Excel on Windows
// can hold CR LF; a program that reads the file and joins CR LF into one
// break (as text editors and .NET readers do) would count one character
// fewer per break, and every coded place after it would drift. With LF
// only, every reader counts the same. Lone CR becomes LF too.
const lineFeedsOnly = (text) => text.replace(/\r\n?/g, '\n');
// A place in a text, as a place in the same text with LF only.
const lfPlace = (text, index) => {
  let dropped = 0;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 13 && text.charCodeAt(i + 1) === 10) dropped += 1;
  return index - dropped;
};

// A place in the original answer, as a place in the answer as shown. A
// place inside a placeholder moves to its start, or its end when toEnd,
// so a segment that touches a placeholder takes all of it.
export function shownPlace(pieces, originalAt, toEnd = false) {
  let shown = 0;
  for (const piece of pieces) {
    const length = piece.label === undefined ? piece.text.length : piece.label.length;
    if (originalAt <= piece.to) {
      if (piece.label === undefined) return shown + Math.max(0, originalAt - piece.from);
      if (originalAt <= piece.from) return shown;
      return toEnd ? shown + length : shown;
    }
    shown += length;
  }
  return shown;
}

// Collects what the files hold, for the check before export (B3).
function collector() {
  const texts = [];
  const add = (text, where) => { if (text) texts.push({ text, where }); return text; };
  return { texts, add };
}

// The description of a code: its definition, coding rule and anchor
// example, each on its own paragraph, so another program shows all three
// and a .qdc from temakart can be read back into the same fields.
function codeDescription(project, code, own, exampleName) {
  const card = project.codeCards.of(code);
  return [own(card.definition, 'code definition'), card.rule ? `${RULE}${own(card.rule, 'coding rule')}` : '', exampleName(card.example)]
    .filter(Boolean).join('\n\n');
}

// The code tree: categories (not codable) holding their subcategories and
// codes, then the codes in no category. Returns { xml, guidOf } where
// guidOf(code name or category id) gives the element's guid.
// extra: codes to add at the top level, such as the partner's own codes.
function codeTree(project, { own, guid, noteRefs = () => [], exampleName = () => '', withNotes, extra = [] }) {
  const book = project.categories;
  const codes = [...project.codeNames(), ...extra];
  const guids = new Map();
  const guidOf = (key) => { if (!guids.has(key)) guids.set(key, guid()); return guids.get(key); };
  const codeKey = (code) => `code:${code.toLocaleLowerCase()}`;
  const colourOf = (category) => HIGHLIGHTER_HEX[book.topOf(category).colour];
  const codeXml = (code, colour) => element('Code', { guid: guidOf(codeKey(code)), name: own(code, 'code name'), isCodable: 'true', color: colour },
    [textElement('Description', codeDescription(project, code, own, exampleName)), ...(withNotes ? noteRefs('code', code) : [])]);
  const categoryXml = (category) => element('Code', { guid: guidOf(`category:${category.id}`), name: own(category.name, 'category name'), isCodable: 'false', color: colourOf(category) }, [
    textElement('Description', [own(category.difference, 'what sets a category apart'), own(writesDefinitions(project.method) && definitionOf(category) ? `Definition: ${definitionOf(category)}` : '', 'definition of a theme'), own(book.propertiesLine(category) && `Properties: ${book.propertiesLine(category)}`, 'category properties')].filter(Boolean).join('\n')),
    ...(withNotes ? noteRefs('category', category.id) : []),
    ...book.childrenOf(category).map(categoryXml),
    ...codes.filter((code) => book.categoryOf(code) === category).map((code) => codeXml(code, colourOf(category))),
  ]);
  const xml = [...book.top.map(categoryXml), ...codes.filter((code) => !book.categoryOf(code)).map((code) => codeXml(code))];
  return { xml, codeGuid: (code) => guidOf(codeKey(project.findCode(code) ?? code)) };
}

// ---- the codebook file (.qdc) ----

// Returns { xml, texts } or throws when there are no codes, which the
// standard does not allow.
export function codebookQdc(project, { answersById, numbers, origin, guid = newGuid }) {
  if (!project.codeNames().length) throw new Error('The codebook has no codes yet.');
  const { texts, add } = collector();
  const own = (text, where) => add(project.deid.shown(text ?? '', null), where);
  const exampleName = exampleNamer(answersById, numbers);
  const { xml } = codeTree(project, { own, guid, exampleName });
  return { xml: `${XML_HEAD}${element('CodeBook', { xmlns: CODEBOOK_NS, origin }, [element('Codes', {}, xml)])}`, texts };
}

// The anchor example is named, never quoted: the answer is in the project
// file already, and a codebook file holds no interview text.
const exampleNamer = (answersById, numbers) => (answerId) => {
  const answer = answerId && answersById.get(answerId);
  return answer ? `${EXAMPLE}the answer of student ${numbers.get(answer.personId)} (answer id ${answer.id})` : '';
};

// ---- the project file (.qdpx) ----

// What a memo is about, in words, for the note's name.
const subjectNamer = (project, answersById, numbers, own) => ({ kind, ref }) => {
  if (kind === 'code') return `the code “${own(project.findCode(ref) ?? ref, 'code name')}”`;
  if (kind === 'category') return `the category “${own(project.categories.byId(ref)?.name ?? ref, 'category name')}”`;
  if (kind === 'answer') { const a = answersById.get(ref); return a ? `an answer of student ${numbers.get(a.personId)}` : 'an answer'; }
  if (kind === 'interview') return numbers.has(ref) ? `student ${numbers.get(ref)}` : 'a student';
  return 'the project';
};

// One document per student: each answer under its question, in file
// order. Returns { text, answers: [{ answer, from, to, pieces }] }, from
// and to in UTF-16 units of text.
function studentDocument(project, answers) {
  let text = '';
  const placed = [];
  for (const answer of answers) {
    if (text) text += '\n\n';
    if (answer.question) text += `${answer.question}\n`;
    const pieces = piecesOfAnswer(project.deid, answer.id, answer.personId, answer.text);
    const shown = piecesText(pieces);
    placed.push({ answer, from: text.length, to: text.length + shown.length, pieces });
    text += shown;
  }
  return { text, answers: placed };
}

// context: { answers, numbers, groupNames, leaveOut, fileName, origin }.
// Returns { qde, sources: [{ guid, text }], texts, students } where qde
// is the project.qde XML and sources the text files: documents and notes.
export function projectQde(project, context, { guid = newGuid, at = Date.now() } = {}) {
  const { answers, numbers, groupNames, leaveOut = new Set(), fileName = '', origin } = context;
  const { texts, add } = collector();
  const own = (text, where) => add(project.deid.shown(text ?? '', null), where);
  const userGuid = guid();
  const answersById = new Map(answers.map((a) => [a.id, a]));

  // Notes first, so everything that a memo is about can point to it.
  const notes = [];
  const notesAbout = new Map(); // "kind\nref" -> [note guid]
  const keyOf = (kind, ref) => `${kind}\n${kind === 'code' ? String(ref).toLocaleLowerCase() : ref}`;
  // A note's text goes in its own file, as journals and memos do in
  // NVivo, ATLAS.ti and QualCoder; names are unique, as some programs need.
  const sources = [];
  const note = (name, text, when) => {
    const noteGuid = guid();
    const fileGuid = guid();
    sources.push({ guid: fileGuid, text });
    notes.push(element('Note', { guid: noteGuid, name, plainTextPath: `internal://${fileGuid}.txt`, creatingUser: userGuid, creationDateTime: isoTime(when) }));
    return noteGuid;
  };
  const subjectName = subjectNamer(project, answersById, numbers, own);
  project.memos.memos.forEach((memo, i) => {
    const subjects = [memo.about, ...(memo.also ?? [])];
    const noteGuid = note(`Memo ${i + 1} on ${subjects.map(subjectName).join(' and ')} (${isoDay(memo.at)})`, own(memo.text, 'memo'), memo.at);
    for (const { kind, ref } of subjects) {
      const key = keyOf(kind, kind === 'code' ? (project.findCode(ref) ?? ref) : ref);
      notesAbout.set(key, [...(notesAbout.get(key) ?? []), noteGuid]);
    }
  });
  const trail = trailText(project, { title: 'Audit trail', answers, numbers });
  texts.push(...trail.texts);
  const trailGuid = note('Audit trail', trail.text, at);
  const noteRefs = (kind, ref) => (notesAbout.get(keyOf(kind, ref)) ?? []).map((target) => element('NoteRef', { targetGUID: target }));

  const exampleName = exampleNamer(answersById, numbers);
  const partner = partnerOf(project, guid);
  const tree = codeTree(project, { own, guid, noteRefs, exampleName, withNotes: true, extra: partner?.ownCodes ?? [] });
  const codings = (codes, user = userGuid) => codes.map((code) => element('Coding', { guid: guid(), creatingUser: user }, [element('CodeRef', { targetGUID: tree.codeGuid(code) })]));

  // Variables: one per group column; numbers when every value is a whole number.
  const people = [...new Map(answers.map((a) => [a.personId, a])).keys()];
  const answersOf = new Map(people.map((id) => [id, answers.filter((a) => a.personId === id)]));
  const valueOf = (personId, name) => {
    const first = answersOf.get(personId)[0];
    if (leaveOut.has(groupKeyOf(first.background, groupNames))) return LEFT_OUT;
    return String(first.background?.[name] ?? '').trim();
  };
  const variables = groupNames.map((name) => {
    const values = people.map((id) => valueOf(id, name)).filter((value) => value && value !== LEFT_OUT);
    return { name, guid: guid(), integer: values.length > 0 && values.every((v) => /^-?\d+$/.test(v)) };
  });
  const variableValues = (personId) => variables.map((v) => {
    const value = valueOf(personId, v.name);
    // A column of numbers stays one: a value left out is a missing value there.
    if (!value || (v.integer && value === LEFT_OUT)) return '';
    return element('VariableValue', {}, [element('VariableRef', { targetGUID: v.guid }), v.integer ? textElement('IntegerValue', value) : textElement('TextValue', value)]);
  });

  // Documents and cases.
  const sourceXml = [];
  const cases = [];
  for (const personId of people) {
    const name = `Student ${numbers.get(personId)}`;
    const doc = studentDocument(project, answersOf.get(personId));
    const sourceGuid = guid();
    const selections = [];
    for (const { answer, from, to, pieces } of doc.answers) {
      add(piecesText(pieces), 'answer');
      const whole = project.codes.wholeCodesOf(answer.id);
      const memoRefs = noteRefs('answer', answer.id);
      if (whole.length || memoRefs.length) {
        selections.push({ from, to, xml: (s, e) => element('PlainTextSelection', { guid: guid(), name: `${name}, ${answer.question || 'answer'}`, startPosition: s, endPosition: e, creatingUser: userGuid }, [...codings(whole), ...memoRefs]) });
      }
      for (const segment of project.codes.segmentsOf(answer.id)) {
        const s = from + shownPlace(pieces, segment.from);
        const e = from + shownPlace(pieces, segment.to, true);
        if (e <= s) continue;
        selections.push({ from: s, to: e, xml: (cs, ce) => element('PlainTextSelection', { guid: guid(), name: `${name}, coded segment`, startPosition: cs, endPosition: ce, creatingUser: userGuid },
          [textElement('Description', own(condensedOf(project.judgements, partUnit(segment)), 'condensed meaning unit')), ...codings(segment.codes)]) });
      }
      if (partner) selections.push(...partnerSelections(partner, { answer, from, pieces, name, guid, codings }));
    }
    const fileGuid = guid();
    const text = lineFeedsOnly(doc.text);
    const place = (at) => codePointsBefore(text, lfPlace(doc.text, at));
    sources.push({ guid: fileGuid, text });
    sourceXml.push(element('TextSource', { guid: sourceGuid, name, plainTextPath: `internal://${fileGuid}.txt`, creatingUser: userGuid, creationDateTime: isoTime(at) }, [
      ...selections.sort((a, b) => a.from - b.from || a.to - b.to).map((s) => s.xml(place(s.from), place(s.to))),
      ...noteRefs('interview', personId),
      ...variableValues(personId),
    ]));
    cases.push(element('Case', { guid: guid(), name }, [textElement('Description', `Id in the file: ${idForFile(answersOf.get(personId)[0])}`), ...variableValues(personId), element('SourceRef', { targetGUID: sourceGuid })]));
  }

  const days = answers.length ? `${people.length} students, ${answers.length} answers` : 'no answers';
  const users = [{ guid: userGuid, name: partner ? project.coders.me.trim() || 'Coder 1' : 'temakart' }, ...(partner ? [{ guid: partner.guid, name: partner.name }] : [])];
  const coders = partner ? ` Coded by two coders, ${users[0].name} and ${users[1].name}, each alone: every coding names its coder as its creating user.` : '';
  const description = `Exported from temakart on ${isoDay(at)}${fileName ? ` from the file “${fileName}”` : ''}: ${days}. Each student is one document and one case. ${placeholderNote({ columns: true })}${coders}`;
  const qde = `${XML_HEAD}${element('Project', {
    xmlns: PROJECT_NS, name: fileName ? `${fileName.replace(/\.[^.]+$/, '')} (temakart)` : 'temakart project', origin,
    creatingUserGUID: userGuid, creationDateTime: isoTime(at), modifiedDateTime: isoTime(at),
  }, [
    element('Users', {}, users.map((u) => element('User', { guid: u.guid, name: u.name }))),
    tree.xml.length ? element('CodeBook', {}, [element('Codes', {}, tree.xml)]) : '',
    variables.length ? element('Variables', {}, variables.map((v) => element('Variable', { guid: v.guid, name: v.name, typeOfVariable: v.integer ? 'Integer' : 'Text' }))) : '',
    cases.length ? element('Cases', {}, cases) : '',
    sourceXml.length ? element('Sources', {}, sourceXml) : '',
    element('Notes', {}, notes),
    textElement('Description', description),
    ...noteRefs('project', null),
    element('NoteRef', { targetGUID: trailGuid }),
  ])}`;
  return { qde, sources, texts, students: people.length };
}

// Backlog 5.2: the partner's coding from Compare coders goes in the same
// project as a second user, as NVivo, ATLAS.ti and MAXQDA keep each
// coder's coding apart in a team project. Recoding yourself is not a
// second coder, so it stays out. Returns null when there is no partner.
function partnerOf(project, guid) {
  const partner = project.coders.partner;
  if (!partner || partner.self) return null;
  const entryOf = (id) => partner.parts?.[id] ?? (partner.coding?.[id] ? { whole: partner.coding[id], parts: [] } : null);
  const used = new Map();
  for (const id of Object.keys(partner.coding ?? {})) {
    const entry = entryOf(id);
    for (const code of [...entry.whole, ...entry.parts.map((p) => p.code)]) if (!project.findCode(code)) used.set(code.toLocaleLowerCase(), code);
  }
  return { guid: guid(), name: (partner.name ?? '').trim() || 'Coder 2', entryOf, ownCodes: [...used.values()] };
}

// The partner's codes on one answer: one selection for the whole answer
// and one per coded part, each coding made by the partner.
function partnerSelections(partner, { answer, from, pieces, name, guid, codings }) {
  const entry = partner.entryOf(answer.id);
  if (!entry) return [];
  const made = [];
  const select = (s, e, label, codes) => made.push({ from: s, to: e, xml: (cs, ce) => element('PlainTextSelection', { guid: guid(), name: `${name}, ${label} (${partner.name})`, startPosition: cs, endPosition: ce, creatingUser: partner.guid }, codings(codes, partner.guid)) });
  const length = piecesText(pieces).length;
  if (entry.whole.length) select(from, from + length, answer.question || 'answer', entry.whole);
  const byPlace = new Map();
  for (const part of entry.parts) {
    const key = `${part.from}:${part.to}`;
    byPlace.set(key, { ...part, codes: [...(byPlace.get(key)?.codes ?? []), part.code] });
  }
  for (const part of byPlace.values()) {
    const s = from + shownPlace(pieces, part.from);
    const e = from + shownPlace(pieces, part.to, true);
    if (e > s) select(s, e, 'coded segment', part.codes);
  }
  return made;
}

// The .qdpx file: project.qde and one text file per student in sources/.
export function projectQdpx(project, context, options = {}) {
  const made = projectQde(project, context, options);
  const encoder = new TextEncoder();
  const bytes = zipStored([
    { name: 'project.qde', bytes: encoder.encode(made.qde) },
    ...made.sources.map((s) => ({ name: `sources/${s.guid}.txt`, bytes: encoder.encode(s.text) })),
  ], options.at);
  return { ...made, bytes };
}

// ---- importing a codebook (.qdc) ----

const MAX_QDC = 5 * 1024 * 1024;

// Reads a REFI-QDA codebook into the rows Import a codebook takes:
// [{ name, definition, rule, example: '' }]. Codes inside other codes are
// read too; a code that only holds others (isCodable false) is counted
// as a group and left out, as groups of codes are made as categories.
// Returns { rows, groups } or throws with a message for the person.
export function readQdc(text) {
  if (text.length > MAX_QDC) throw new Error('This codebook file is larger than 5 MB, which is far more than a codebook needs. Check that it is a .qdc file.');
  const root = readXml(text);
  if (root.name !== 'CodeBook' && root.name !== 'Project') throw new Error('This file is XML, but not a REFI-QDA codebook: it has no CodeBook.');
  const codesOf = (node) => node.children.filter((c) => c.name === 'Code');
  const book = root.name === 'CodeBook' ? root : root.children.find((c) => c.name === 'CodeBook');
  const top = book?.children.find((c) => c.name === 'Codes');
  if (!top) throw new Error('The codebook file has no codes in it.');
  const rows = [];
  let groups = 0;
  // tree: every named code with the codes under it, for categories.
  const visit = (code) => {
    const name = (code.attributes.name ?? '').trim();
    const codable = code.attributes.isCodable !== 'false';
    const description = code.children.find((c) => c.name === 'Description')?.text.trim() ?? '';
    if (name && codable && !rows.some((r) => sameName(r.name, name))) rows.push({ name, ...fieldsOf(description), example: '' });
    else if (name && !codable) groups += 1;
    const children = codesOf(code).flatMap(visit);
    return name ? [{ name, children }] : children;
  };
  const tree = codesOf(top).flatMap(visit);
  if (!rows.length) throw new Error('The codebook file has no codes in it.');
  return { rows, groups, tree };
}

// A description written by temakart holds the definition, then "Coding
// rule: ..." and "Anchor example: ..." paragraphs; any other program's
// description is the definition.
function fieldsOf(description) {
  const parts = description.split(/\n\s*\n/);
  const rule = parts.find((p) => p.startsWith(RULE));
  const definition = parts.filter((p) => !p.startsWith(RULE) && !p.startsWith(EXAMPLE)).join('\n\n').trim();
  return { definition, rule: rule ? rule.slice(RULE.length).trim() : '' };
}
