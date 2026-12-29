// Epic D1 files: the chosen quotes per category or theme, as text that
// opens in Word and as a spreadsheet. Everything is written as it shows in
// the project, with placeholders in, including the person's own words
// (code and category names, notes). Made in the browser; nothing is sent.
import { aboutCategory, definitionOf, writesDefinitions } from './themeTexts.js';
import { placeholderNote } from './deidentify.js';
import { quotesByCategory, writesAnalysis } from './report.js';
import { piecesOfAnswer, quotePieces, piecesText } from './quotes.js';
import { groupKeyOf, LEFT_OUT } from './exportCheck.js';
import { ID_LEFT_OUT, idForFile } from './besideAnswers.js';
import { quotesNote, withoutWho } from './forReaders.js';
import { analysisOf, analysisTexts, hasAnalysis } from './analysis.js';

// context: { answersById, numbers (personId -> blind number), groupNames,
// leaveOut: Set of group keys left out, leaveOutWho: whether the file says
// nothing about who said what (forReaders.js), questionLabel(question): how
// the question is named beside a quote }. Returns one row per quote under
// each category it belongs to: { heading, codes, about, quote, question, student,
// personId, groups: [[name, value]], why, answerId, answer }.
export function quoteRows(project, { answersById, numbers, groupNames, leaveOut = new Set(), leaveOutWho = false, questionLabel = () => '' }) {
  const called = project.method?.called ?? 'themes';
  const { deid } = project;
  const own = ownWords(project, answersById, leaveOutWho);
  const rowsOf = (quotes, heading, codes, about, categoryId = null) => quotes.flatMap((quote) => {
    const answer = answersById.get(quote.answerId);
    if (!answer) return [];
    const text = piecesText(quotePieces(piecesOfAnswer(deid, answer.id, answer.personId, answer.text), quote)).trim();
    const hidden = leaveOut.has(groupKeyOf(answer.background, groupNames));
    return [{
      heading, codes, about,
      quote: text,
      question: questionLabel(answer.question),
      student: `Student ${numbers.get(answer.personId)}`,
      personId: answer.personId,
      idInFile: idForFile(answer),
      groups: groupNames.map((name) => [name, hidden ? LEFT_OUT : String(answer.background?.[name] || '(none)')]),
      why: own(quote.note),
      answerId: answer.id,
      answer,
      quoteId: quote.id,
      categoryId,
    }];
  });
  const { groups, loose } = quotesByCategory(project);
  return [
    ...groups.flatMap(({ category, codes, quotes }) => rowsOf(quotes, own(category.name), codes.map(own), own(aboutCategory(project.method, category)), category.id)),
    ...rowsOf(loose, `Not under any of the ${called} yet`, [], ''),
  ];
}

// The person's own words as a file holds them: with placeholders, and
// without the students' numbers and ids when those are left out.
function ownWords(project, answersById, leaveOutWho) {
  const plain = leaveOutWho ? withoutWho([...answersById.values()]) : (text) => text;
  return (text) => (text ? plain(project.deid.shown(text, null)) : '');
}

// The texts a quotes file holds, for the check before export (B3).
export function quoteFileTexts(rows) {
  const texts = [];
  const seen = new Set();
  const once = (text, where) => { if (text && !seen.has(`${where}\n${text}`)) { seen.add(`${where}\n${text}`); texts.push({ text, where }); } };
  for (const row of rows) {
    once(row.quote, 'quote');
    once(row.why, 'note on a quote');
    once(row.heading, 'category name');
    once(row.about, 'what sets a category apart');
    for (const code of row.codes) once(code, 'code name');
  }
  return texts;
}

export const whoIn = (row) => [row.student, row.idInFile === ID_LEFT_OUT ? '' : row.idInFile, ...row.groups.map(([name, value]) => `${name}: ${value}`)].filter(Boolean).join(', ');
export const cite = (row) => [whoIn(row), row.question].filter(Boolean).join(', ');
function quoteLine(row, leaveOutWho) {
  const source = leaveOutWho ? row.question : cite(row);
  return `“${row.quote}”${source ? ` (${source})` : ''}`;
}

// The first quote of a file, as the check before saving shows it.
export const sampleQuote = ([row]) => (row ? { text: `“${row.quote}”`, who: cite(row), without: row.question } : null);

// Plain text with a heading per category, for pasting into a chapter.
export function quotesText(rows, { title, groupNames, leaveOutWho = false }) {
  const lines = [title, ''];
  let heading = null;
  for (const row of rows) {
    if (row.heading !== heading) {
      heading = row.heading;
      lines.push('', heading.toUpperCase());
      if (row.about) lines.push(row.about);
      if (row.codes.length) lines.push(`Codes: ${row.codes.join(', ')}`);
      lines.push('');
    }
    lines.push(quoteLine(row, leaveOutWho));
    if (row.why) lines.push(`Why this quote: ${row.why}`);
    lines.push('');
  }
  lines.push('', `${quotesNote(groupNames, leaveOutWho)} ${placeholderNote({ columns: groupNames.length > 0 && !leaveOutWho })}`);
  return `${lines.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n')}\r\n`;
}

// The same rows as one spreadsheet sheet.
export function quotesSheet(rows, groupNames, leaveOutWho = false) {
  const questions = rows.some((row) => row.question);
  const asked = (value) => (questions ? [value] : []);
  if (leaveOutWho) return [['Category or theme', 'Quote', ...asked('Question'), 'Why this quote'], ...rows.map((row) => [row.heading, row.quote, ...asked(row.question), row.why])];
  return [
    ['Category or theme', 'Quote', ...asked('Question'), 'Student', 'Id in the file', ...groupNames, 'Why this quote', 'Answer id'],
    ...rows.map((row) => [row.heading, row.quote, ...asked(row.question), row.student, row.idInFile, ...row.groups.map(([, value]) => value), row.why, row.answerId]),
  ];
}

// Design round 53: the findings, for the results chapter. Each category or
// theme: its name, what sets it apart, its codes, then its analysis with the
// quotes in place, each cited; then the quotes chosen for it and not placed
// in the text yet. Written as it shows in the project, with placeholders in.
// In blocks { kind, text }, so the check before saving can show the very
// file (backlog 12.4). A block of kind LACKS is a note for the person on what
// a category has not got yet: it is shown there, and never in the file.
export const LACKS = 'lacks';

export function findingsBlocks(project, rows, { title, groupNames, answersById = new Map(), leaveOutWho = false }) {
  const own = ownWords(project, answersById, leaveOutWho);
  const quoteBlock = (row) => ({ kind: 'quote', text: quoteLine(row, leaveOutWho), why: row.why ? `Why this quote: ${row.why}` : '', quoteId: row.quoteId });
  const headBlocks = (heading, about = '', codes = []) => [
    { kind: 'heading', text: heading.toUpperCase() },
    ...(about ? [{ kind: 'about', text: about }] : []),
    ...(codes.length ? [{ kind: 'codes', text: `Codes: ${codes.join(', ')}` }] : []),
  ];
  const writtenBlocks = (holder, list) => {
    const placed = new Set();
    const blocks = analysisOf(holder).flatMap((block) => {
      if (block.quote === undefined) return block.text.trim() ? [{ kind: 'text', text: own(block.text.trim()) }] : [];
      const row = list.find((r) => r.quoteId === block.quote);
      if (!row) return [];
      placed.add(row.quoteId);
      return [quoteBlock(row)];
    });
    return { blocks, placed };
  };
  const categoryBlocks = ({ category, codes }) => {
    const list = rows.filter((r) => r.categoryId === category.id);
    const { blocks, placed } = writtenBlocks(category, list);
    const rest = list.filter((r) => !placed.has(r.quoteId)).map(quoteBlock);
    const lacks = lackingIn(project, category, list.length);
    return [
      ...headBlocks(own(category.name), own(aboutCategory(project.method, category)), codes.map(own)),
      ...(category.condensate?.trim() ? [{ kind: 'text', text: own(category.condensate.trim()) }] : []),
      ...blocks,
      ...(placed.size && rest.length ? [{ kind: 'text', text: 'Quotes not in the analysis text:' }] : []),
      ...rest,
      ...(lacks.length ? [{ kind: LACKS, categoryId: category.id, parts: lacks }] : []),
    ];
  };
  // Design round 55: the kind's own result first (storyline, surprises,
  // interpretation, meanings), where something is written.
  const findings = (project.findings?.all ?? []).filter(hasAnalysis);
  const loose = rows.filter((r) => !r.categoryId);
  return [
    { kind: 'title', text: title },
    ...findings.flatMap((holder) => [...headBlocks(own(holder.name)), ...writtenBlocks(holder, rows).blocks]),
    ...quotesByCategory(project).groups.flatMap(categoryBlocks),
    ...(loose.length ? [...headBlocks(`Not under any of the ${project.method?.called ?? 'themes'} yet`), ...loose.map(quoteBlock)] : []),
    { kind: 'note', text: `${quotesNote(groupNames, leaveOutWho)} ${placeholderNote({ columns: groupNames.length > 0 && !leaveOutWho })}` },
  ];
}

// What a category has not got yet, where the method writes an analysis of each.
function lackingIn(project, category, quotes) {
  if (!writesAnalysis(project)) return [];
  return [
    writesDefinitions(project.method) && !definitionOf(category) && 'definition',
    !analysisTexts(category).length && 'analysis text',
    !quotes && 'quote',
  ].filter(Boolean);
}

const HEAD = new Set(['about', 'codes']); // follow the heading line by line; the rest stands on its own

export function findingsText(blocks) {
  const lines = blocks.filter(({ kind }) => kind !== LACKS).flatMap(({ kind, text, why }) => (HEAD.has(kind) ? [text] : kind === 'heading' ? ['', text] : ['', text, ...(why ? [why] : []), '']));
  return `${lines.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n').trim()}\r\n`;
}

// What a findings file holds, for the check before export (B3): the
// quotes file's texts, and the analysis and condensate of each category.
export function findingsFileTexts(project, rows) {
  const texts = quoteFileTexts(rows);
  const own = (text) => project.deid.shown(text, null);
  const known = new Set(texts.map(({ text }) => text));
  const add = (text, where) => { if (text && !known.has(text)) { known.add(text); texts.push({ text, where }); } };
  for (const category of project.categories.categories) {
    // A category without quotes has no row, but its name, codes and what it is
    // about stand in the file as well.
    add(own(category.name), 'category name');
    add(own(aboutCategory(project.method, category)), 'what sets a category apart');
    for (const code of category.codes) add(own(code), 'code name');
    for (const text of analysisTexts(category)) texts.push({ text: own(text), where: 'analysis of a category' });
    if (category.condensate?.trim()) texts.push({ text: own(category.condensate), where: 'condensate of a category' });
  }
  for (const holder of project.findings?.all ?? []) {
    for (const text of analysisTexts(holder)) texts.push({ text: own(text), where: `text: ${holder.name}` });
  }
  return texts;
}
