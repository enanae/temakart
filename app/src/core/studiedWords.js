// Epic D0, summative content analysis (Hsieh and Shannon 2005): the words
// the person studies, counted (manifest content) and read in context
// (latent content). A word is chosen in its concordance; the report shows
// for each word its uses and students, overall and per group, the forms
// counted, the codes applied to the answers that use it, and the lines the
// person chose as quotes. It reads the text as shown, so a word hidden by
// de-identification is never counted.
import { keywordInContext } from './concordance.js';
import { groupStudents } from './groups.js';
import { quoteText, piecesOfAnswer, piecesText, originalPlace, trimmedRange, wordsIn } from './quotes.js';
import { groupKeyOf, LEFT_OUT } from './exportCheck.js';
import { termCheckOf } from './termCheck.js';

export const wordKey = (word) => word.trim().toLocaleLowerCase('nb');

// texts: the paragraphs as shown, [{ text, personId, id, answerId }].
// context: { answers, answersById, groupNames }. Returns one entry per
// studied word, in the order chosen: { word, forms, uses, students,
// groups: [{ label, uses, students, of }], meanings: [{ code, students }],
// lines: [quote] }.
export function studiedWordTables(project, texts, { answers, answersById, groupNames, head = null }) {
  const people = [...new Map(answers.map((a) => [a.personId, a])).values()];
  const groups = groupNames.length ? groupStudents(people.map((a) => ({ id: a.personId, groups: a.background ?? {} })), groupNames) : [];
  return project.studiedWords.map((word) => {
    const forms = project.formsOf(word);
    const found = keywordInContext(texts, word, forms, head);
    const usesBy = new Map(); // personId -> uses
    const answerIds = new Set();
    for (const line of found.lines) {
      const { personId, answerId } = texts[line.i];
      usesBy.set(personId, (usesBy.get(personId) ?? 0) + 1);
      answerIds.add(answerId);
    }
    const byGroup = groups.map((g) => ({
      label: g.label,
      of: g.students.length,
      students: g.students.filter((id) => usesBy.has(id)).length,
      uses: g.students.reduce((sum, id) => sum + (usesBy.get(id) ?? 0), 0),
    }));
    const check = termCheckOf(project, word);
    return { word, name: project.termName?.(word) ?? word, check: check?.done ? check : null, forms, uses: found.uses, students: found.students, groups: byGroup, meanings: meaningsOf(project, answersById, answerIds), lines: linesOf(project, answersById, word, forms, head) };
  });
}

// The codes applied to the answers that use the word, with how many
// students: what the uses were read to mean. Most students first.
function meaningsOf(project, answersById, answerIds) {
  const students = new Map(); // code -> Set of personIds
  for (const id of answerIds) {
    const personId = answersById.get(id)?.personId;
    for (const code of project.codes.codesOf(id)) {
      if (!students.has(code)) students.set(code, new Set());
      students.get(code).add(personId);
    }
  }
  return [...students].map(([code, set]) => ({ code, students: set.size }))
    .sort((a, b) => b.students - a.students || a.code.localeCompare(b.code, 'nb'));
}

// The quotes that hold a use of the word: the lines chosen for it.
function linesOf(project, answersById, word, forms, head) {
  return project.quotes.quotes.filter((quote) => {
    const answer = answersById.get(quote.answerId);
    if (!answer) return false;
    return keywordInContext([{ text: quoteText(project.deid, quote, answer.text) }], word, forms, head).uses > 0;
  });
}

// The sentence around a use, as a place in the shown text: the quote a
// concordance line becomes. text: the shown paragraph; at, end: the use.
export function sentenceAround(text, at, end) {
  const stops = /[.!?…]\s|\n/g;
  let from = 0;
  for (const m of text.slice(0, at).matchAll(stops)) from = m.index + m[0].length;
  stops.lastIndex = end;
  const after = stops.exec(text);
  const to = after ? after.index + 1 : text.length;
  return { from, to: Math.max(to, end) };
}

// A concordance line as a quote: the sentence around the use, as a place
// in the original answer, so later de-identification still applies.
// units: the paragraph units in file order; shown: the paragraph as it
// shows; unitId, at, end: the line. Returns { answerId, personId, from,
// to, words }.
export function quoteOfLine(deid, units, shown, unitId, at, end) {
  const unit = units.find((u) => u.id === unitId);
  const paragraphs = units.filter((u) => u.answerId === unit.answerId);
  const text = paragraphs.map((u) => u.text).join('\n\n');
  const pieces = piecesOfAnswer(deid, unit.answerId, unit.personId, text);
  const shownAnswer = piecesText(pieces);
  let start = 0;
  for (const u of paragraphs) {
    if (u.id === unitId) break;
    start += deid.shown(u.text, u.personId, u.id).length + 2;
  }
  const sentence = sentenceAround(shown, at, end);
  const { from, to } = trimmedRange(shownAnswer, start + sentence.from, start + sentence.to);
  return { answerId: unit.answerId, personId: unit.personId, from: originalPlace(pieces, from), to: originalPlace(pieces, to, true), words: wordsIn(shownAnswer.slice(from, to)) };
}

// The spreadsheet: one sheet of counts, one of lines. context as for
// studiedWordTables, plus numbers. Returns { sheets, texts }.
export function studiedWordsWorkbook(project, tables, { numbers, answersById, groupNames, leaveOut = new Set() }) {
  const texts = [];
  const add = (text, where) => { texts.push({ text, where }); return text; };
  const groupHeads = tables[0]?.groups.map((g) => [`${g.label}: uses`, `${g.label}: students (of ${g.of})`]).flat() ?? [];
  const counts = [['Word', 'Search term name', 'Forms counted', 'Frequency', 'Students', ...groupHeads, 'Codes applied to answers that use it (students)', 'Blind check: hits that fit', 'Blind check: answers without a hit that fit'],
    ...tables.map((t) => [add(t.word, 'studied word'), add(t.name ?? t.word, 'search term name'), [t.word, ...t.forms].join(', '), t.uses, t.students,
      ...t.groups.flatMap((g) => [g.uses, g.students]),
      t.meanings.map((m) => `${add(project.deid.shown(m.code, null), 'code name')} (${m.students})`).join('; '),
      t.check ? `${t.check.hits.fits} of ${t.check.hits.of}` : '', t.check ? `${t.check.others.fits} of ${t.check.others.of}` : ''])];
  const lines = [['Word', 'Concordance line', 'Student', 'Id in the file', ...groupNames, 'Why this concordance line'],
    ...tables.flatMap((t) => t.lines.map((q) => {
      const answer = answersById.get(q.answerId);
      return [t.word, add(quoteText(project.deid, q, answer.text), 'quote'), `Student ${numbers.get(answer.personId)}`, answer.personId,
        ...groupNames.map((n) => (leaveOut.has(groupKeyOf(answer.background, groupNames)) ? LEFT_OUT : String(answer.background?.[n] || '(none)'))), add(project.deid.shown(q.note, null), 'note on a quote')];
    }))];
  return { texts, sheets: [{ name: 'Word counts', rows: counts }, { name: 'Concordance lines', rows: lines }, { name: 'About', rows: [
    ['About', ''],
    ['Word counts', 'Uses and students for each word studied, in all answers and in each group, by the counting rules: the word, its other forms when all forms of a word count together, and the forms added in the concordance (a * matches any letters). Words hidden by de-identification are not counted.'],
    ['Codes', 'The codes applied to the answers that use the word: what its uses were read to mean (latent content, Hsieh and Shannon 2005).'],
    ['Concordance lines', 'The quotes chosen that hold a use of the word.'],
  ] }] };
}
