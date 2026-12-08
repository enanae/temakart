// Epic D1 files: the chosen quotes per category or theme, as text that
// opens in Word and as a spreadsheet. Everything is written as it shows in
// the project, with placeholders in, including the person's own words
// (code and category names, notes). Made in the browser; nothing is sent.
import { quotesByCategory } from './report.js';
import { piecesOfAnswer, quotePieces, piecesText } from './quotes.js';
import { groupKeyOf, LEFT_OUT } from './exportCheck.js';
import { analysisOf, analysisTexts, hasAnalysis } from './analysis.js';

// context: { answersById, numbers (personId -> blind number), groupNames,
// leaveOut: Set of group keys left out }. Returns one row per quote under
// each category it belongs to: { heading, codes, about, quote, student,
// personId, groups: [[name, value]], why, answerId, answer }.
export function quoteRows(project, { answersById, numbers, groupNames, leaveOut = new Set() }) {
  const called = project.method?.called ?? 'themes';
  const { deid } = project;
  const own = (text) => (text ? deid.shown(text, null) : '');
  const rowsOf = (quotes, heading, codes, about, categoryId = null) => quotes.flatMap((quote) => {
    const answer = answersById.get(quote.answerId);
    if (!answer) return [];
    const text = piecesText(quotePieces(piecesOfAnswer(deid, answer.id, answer.personId, answer.text), quote)).trim();
    const hidden = leaveOut.has(groupKeyOf(answer.background, groupNames));
    return [{
      heading, codes, about,
      quote: text,
      student: `Student ${numbers.get(answer.personId)}`,
      personId: answer.personId,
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
    ...groups.flatMap(({ category, codes, quotes }) => rowsOf(quotes, own(category.name), codes.map(own), own(category.difference), category.id)),
    ...rowsOf(loose, `Not under any of the ${called} yet`, [], ''),
  ];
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

const cite = (row) => [row.student, row.personId, ...row.groups.map(([name, value]) => `${name}: ${value}`)].join(', ');

// Plain text with a heading per category, for pasting into a chapter.
export function quotesText(rows, { title, groupNames }) {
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
    lines.push(`“${row.quote}” (${cite(row)})`);
    if (row.why) lines.push(`Why this quote: ${row.why}`);
    lines.push('');
  }
  lines.push('', `Each quote names the student's blind number in this project and the id in the file${groupNames.length ? `, with ${groupNames.join(' and ')}` : ''}. Names and details that could identify a student are shown as placeholders such as [person 1].`);
  return `${lines.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n')}\r\n`;
}

// The same rows as one spreadsheet sheet.
export function quotesSheet(rows, groupNames) {
  return [
    ['Category or theme', 'Quote', 'Student', 'Id in the file', ...groupNames, 'Why this quote', 'Answer id'],
    ...rows.map((row) => [row.heading, row.quote, row.student, row.personId, ...row.groups.map(([, value]) => value), row.why, row.answerId]),
  ];
}

// Design round 53: the findings as text, for the results chapter. Each
// category or theme: its name, what sets it apart, its codes, then its
// analysis with the quotes in place, each cited; then the quotes chosen
// for it and not placed in the text yet. Written as it shows in the
// project, with placeholders in.
export function findingsText(project, rows, { title, groupNames }) {
  const own = (text) => (text ? project.deid.shown(text, null) : '');
  const lines = [title, ''];
  const quoteLine = (row) => [`“${row.quote}” (${cite(row)})`, ...(row.why ? [`Why this quote: ${row.why}`] : [])];
  const called = project.method?.called ?? 'themes';
  const section = (heading, about, codes, category, list) => {
    lines.push('', heading.toUpperCase());
    if (about) lines.push(about);
    if (codes.length) lines.push(`Codes: ${codes.join(', ')}`);
    lines.push('');
    if (category?.condensate?.trim()) lines.push(own(category.condensate.trim()), '');
    const placed = new Set();
    for (const block of category ? analysisOf(category) : []) {
      if (block.quote === undefined) { if (block.text.trim()) lines.push(own(block.text.trim()), ''); continue; }
      const row = list.find((r) => r.quoteId === block.quote);
      if (row) { placed.add(row.quoteId); lines.push(...quoteLine(row), ''); }
    }
    const rest = project.findings?.byId(category?.id) ? [] : list.filter((r) => !placed.has(r.quoteId));
    if (placed.size && rest.length) lines.push('Quotes not in the text yet:', '');
    for (const row of rest) lines.push(...quoteLine(row), '');
  };
  // Design round 55: the kind's own result first (storyline, surprises,
  // interpretation, meanings), where something is written.
  for (const holder of project.findings?.all ?? []) {
    if (hasAnalysis(holder)) section(own(holder.name), '', [], holder, rows);
  }
  for (const { category, codes } of quotesByCategory(project).groups) {
    section(own(category.name), own(category.difference), codes.map(own), category, rows.filter((r) => r.categoryId === category.id));
  }
  const loose = rows.filter((r) => !r.categoryId);
  if (loose.length) section(`Not under any of the ${called} yet`, '', [], null, loose);
  lines.push('', `Each quote names the student's blind number in this project and the id in the file${groupNames.length ? `, with ${groupNames.join(' and ')}` : ''}. Names and details that could identify a student are shown as placeholders such as [person 1].`);
  return `${lines.join('\r\n').replace(/(\r\n){3,}/g, '\r\n\r\n')}\r\n`;
}

// What a findings file holds, for the check before export (B3): the
// quotes file's texts, and the analysis and condensate of each category.
export function findingsFileTexts(project, rows) {
  const texts = quoteFileTexts(rows);
  const own = (text) => project.deid.shown(text, null);
  for (const category of project.categories.categories) {
    for (const text of analysisTexts(category)) texts.push({ text: own(text), where: 'analysis of a category' });
    if (category.condensate?.trim()) texts.push({ text: own(category.condensate), where: 'condensate of a category' });
  }
  for (const holder of project.findings?.all ?? []) {
    for (const text of analysisTexts(holder)) texts.push({ text: own(text), where: `text: ${holder.name}` });
  }
  return texts;
}
