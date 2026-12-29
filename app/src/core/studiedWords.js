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
import { groupKeyOf, LEFT_OUT } from './columnsTogether.js';
import { idForFile } from './besideAnswers.js';
import { quotesNote, withoutWho } from './forReaders.js';
import { termCheckOf, joinedFormsOf } from './termCheck.js';

export const wordKey = (word) => word.trim().toLocaleLowerCase('nb');

const PER_WORDS = 1000;
const share = (n, of) => (of ? Math.round((n / of) * 100) : 0);
const rate = (uses, words) => (words ? Math.round((uses / words) * PER_WORDS * 10) / 10 : 0);

// Expert review S10: words written per student, so a frequency can be read
// per 1,000 words (interviews differ in length) beside students out of all.
function wordsPerStudent(texts) {
  const words = new Map();
  for (const { text, personId } of texts) words.set(personId, (words.get(personId) ?? 0) + (text.match(/\p{L}[\p{L}\p{N}-]*/gu)?.length ?? 0));
  return words;
}

// texts: the paragraphs as shown, [{ text, personId, id, answerId }].
// context: { answers, answersById, groupNames, head, units }. units (the
// paragraph units in file order) let the codes be read per use. Returns
// one entry per studied word, in the order chosen: { word, forms (added by
// the person), joined (forms the counting rule joined), uses, students,
// of, share, per1000, groups: [{ label, uses, students, of, share,
// per1000 }], meanings: [{ code, students }], uncoded (uses with no
// code), lines: [quote] }.
export function studiedWordTables(project, texts, { answers, answersById, groupNames, head = null, units = null }) {
  const people = [...new Map(answers.map((a) => [a.personId, a])).values()];
  const groups = groupNames.length ? groupStudents(people.map((a) => ({ id: a.personId, groups: a.background ?? {} })), groupNames) : [];
  const wordsBy = wordsPerStudent(texts);
  const wordsOf = (ids) => ids.reduce((sum, id) => sum + (wordsBy.get(id) ?? 0), 0);
  const everyone = people.map((a) => a.personId);
  return project.studiedWords.map((word) => {
    const forms = project.formsOf(word);
    const found = keywordInContext(texts, word, forms, head);
    const joined = [...joinedFormsOf([word, ...forms], found.lines, head).values()].flat();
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
    })).map((g, k) => ({ ...g, share: share(g.students, g.of), per1000: rate(g.uses, wordsOf(groups[k].students)) }));
    const check = termCheckOf(project, word);
    const perUse = units ? meaningsPerUse(project, units, texts, found.lines) : { meanings: meaningsOf(project, answersById, answerIds), uncoded: null };
    return { word, name: project.termName?.(word) ?? word, check: check?.done ? check : null, forms, joined, uses: found.uses, students: found.students,
      of: everyone.length, share: share(found.students, everyone.length), per1000: rate(found.uses, wordsOf(everyone)),
      groups: byGroup, ...perUse, lines: linesOf(project, answersById, word, forms, head) };
  });
}

// Expert review S3: the codes on the sentence that holds each use (as Code
// the uses codes it), and codes on the whole answer, not every code
// anywhere in an answer that uses the word. Returns { meanings: [{ code,
// students }], uncoded: uses with no code yet }.
function meaningsPerUse(project, units, texts, lines) {
  const students = new Map(); // code -> Set of personIds
  let uncoded = 0;
  for (const line of lines) {
    const place = quoteOfLine(project.deid, units, texts[line.i].text, line.id, line.at, line.end);
    const onSentence = project.codes.segmentsOf(place.answerId).filter((s) => s.from < place.to && s.to > place.from).flatMap((s) => s.codes);
    const onWhole = project.codes.codesOf(place.answerId).filter((c) => project.codes.onWhole(place.answerId, c));
    const codes = new Set([...onSentence, ...onWhole]);
    if (!codes.size) uncoded += 1;
    for (const code of codes) {
      if (!students.has(code)) students.set(code, new Set());
      students.get(code).add(place.personId);
    }
  }
  const meanings = [...students].map(([code, set]) => ({ code, students: set.size }))
    .sort((a, b) => b.students - a.students || a.code.localeCompare(b.code, 'nb'));
  return { meanings, uncoded };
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
export function studiedWordsWorkbook(project, tables, { numbers, answersById, groupNames, leaveOut = new Set(), leaveOutWho = false }) {
  // Counts per group go too: a word one student of a group used, beside
  // its one line, would say which group the line is from.
  const groupsOf = (t) => (leaveOutWho ? [] : t.groups);
  const plain = leaveOutWho ? withoutWho([...answersById.values()]) : (text) => text;
  const texts = [];
  const add = (text, where) => { texts.push({ text, where }); return text; };
  const groupHeads = groupsOf(tables[0] ?? { groups: [] }).map((g) => [`${g.label}: frequency`, `${g.label}: students (of ${g.of})`, `${g.label}: % of students`, `${g.label}: frequency per 1,000 words`]).flat();
  const counts = [['Word', 'Search term name', 'Words and forms you added', 'Forms joined by the dictionary', 'Frequency', 'Students', '% of students', 'Frequency per 1,000 words', ...groupHeads, 'Codes on the uses (students)', 'Uses not coded yet', 'Blind check: hits that fit', 'Blind check: answers without a hit that fit'],
    ...tables.map((t) => [add(t.word, 'studied word'), add(project.deid.shown(t.name ?? t.word, null), 'search term name'), t.forms.map((f) => add(f, 'form added')).join(', '), (t.joined ?? []).map((f) => add(f.form, 'form joined')).join(', '), t.uses, t.students, t.share ?? '', t.per1000 ?? '',
      ...groupsOf(t).flatMap((g) => [g.uses, g.students, g.share ?? '', g.per1000 ?? '']),
      t.meanings.map((m) => `${add(project.deid.shown(m.code, null), 'code name')} (${m.students})`).join('; '), t.uncoded ?? '',
      t.check ? `${t.check.hits.fits} of ${t.check.hits.of}` : '', t.check ? `${t.check.others.fits} of ${t.check.others.of}` : ''])];
  const lines = [['Word', 'Concordance line', ...(leaveOutWho ? [] : ['Student', 'Id in the file', ...groupNames]), 'Why this concordance line'],
    ...tables.flatMap((t) => t.lines.map((q) => {
      const answer = answersById.get(q.answerId);
      const who = [`Student ${numbers.get(answer.personId)}`, idForFile(answer),
        ...groupNames.map((n) => (leaveOut.has(groupKeyOf(answer.background, groupNames)) ? LEFT_OUT : String(answer.background?.[n] || '(none)')))];
      return [t.word, add(quoteText(project.deid, q, answer.text), 'quote'), ...(leaveOutWho ? [] : who), add(plain(project.deid.shown(q.note, null)), 'note on a quote')];
    }))];
  const [, first] = lines;
  const sample = first && !leaveOutWho ? { text: first[1], who: first.slice(2, -1).join(', '), without: '' } : null;
  return { texts, sample, sheets: [{ name: 'Word counts', rows: counts }, { name: 'Concordance lines', rows: lines }, { name: 'About', rows: [
    ['About', ''],
    ['Word counts', `Frequency and students for each search term, in all answers${leaveOutWho ? '' : ' and in each group'}, by the counting rules: the word, its other forms when all forms of a word count together (lemmatisation), and the words and forms added in the concordance (a * matches any letters). Students are also shown as a share of the students${leaveOutWho ? '' : ' in the group'}, and frequency per 1,000 words${leaveOutWho ? '' : ' the group wrote'}, since answers differ in length. Words replaced in De-identify are not counted. The words searched for are as they were typed, also if one is a name.`],
    ['Codes', 'The codes on the sentence that holds each use, and codes on the whole answer: what the uses were read to mean (latent content, Hsieh and Shannon 2005). Uses not coded yet are counted apart.'],
    ['Concordance lines', `The quotes chosen that hold a use of the word. ${quotesNote(groupNames, leaveOutWho)}${leaveOutWho ? ' The counts for each group are left out too.' : ''}`],
  ] }] };
}
