// Epic D: the files the Report step saves, each after the check before
// export (B3), which is drawn in exportCheckView.js and takes the place of
// the list; it warns and never blocks. A file is made in this browser and
// saved to this computer only.
import { deidCount, notCheckedYet } from './stepProgress.js';
import { wordHeadOf } from './lexicon.js';
import { $, $$, esc } from './dom.js';
import { saveFile, datedName } from './saveFile.js';
import { withUncheckedCovered, wordRows } from './shownText.js';
import { columnsLeft, columnsOf, leftOutGroups, smallGroupsShown, togetherOf } from './besideAnswers.js';
import { writeSheets } from '../file/workbook.js';
import { projectTexts } from '../core/deidentify.js';
import { wordsLeft } from '../core/exportCheck.js';
import { quoteRows, quoteFileTexts, sampleQuote, findingsBlocks, findingsText, findingsFileTexts, quotesSheet } from '../core/reportFiles.js';
import { countSheets, codebookSheets, trailText, answerTable, judgementTable, settingsText } from '../core/reportTables.js';
import { quoteText } from '../core/quotes.js';
import { methodDraft, draftText } from '../core/methodDraft.js';
import { productName, mainOf, MAIN } from '../core/report.js';
import { matrixWorkbook } from '../core/frameworkMatrix.js';
import { studiedWordTables, studiedWordsWorkbook } from '../core/studiedWords.js';
import { shownUnits } from './reportMain.js';
import { mapOn } from '../map/readingMap.js';
import { mapLayoutFor, mapPicture } from '../map/mapExport.js';
import { projectQdpx, codebookQdc } from '../core/refiQda.js';
import { groupWords, inMethodWords } from '../core/methods.js';
import { bindChoicePick } from './choicePick.js';
import { namedIn, LEAVES_OUT } from './leaveOutWho.js';
import { exportCheckHtml, checkTitle, watchShown, CHECK_FIELD, READING } from './exportCheckView.js';
import { wireSmallGroups } from './smallGroups.js';
import { fillFromSelection, wireField } from './deidentifyField.js';
import { goToWrite } from './goToWrite.js';

const TEXT_TYPE = 'text/plain;charset=utf-8';
const textName = (stem) => datedName(stem).replace(/\.xlsx$/, '.txt');

const QDA_TYPE = 'application/octet-stream';
const qdaName = (stem, ext) => datedName(stem).replace(/\.xlsx$/, ext);
const origin = (context) => `temakart ${context.draftFacts?.version ?? ''}`.trim();

const encode = (text) => new TextEncoder().encode(`\uFEFF${text}`);
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

// The report shows the memos too; this file does not.
const titleOfFindings = (project) => productName(project).replace(/,? (?:and|beside) the memos by date$/, '');

// Each export: make(ws, context) returns { files: [{ name, bytes, type }],
// texts (what the check reads), blocks (what the file says, where the check
// shows it as it is), quoted (answers named beside a group),
// held (a few words for the audit trail), sample (a quote as the file
// names it) }. leaves: a file for readers, which can leave out who said
// what (LEAVES_OUT); the others are for further work and need the number.
// context: from the Report step.
const EXPORTS = [
  // Epic D0: the method's own product as a file, first where there is one.
  {
    id: 'matrix',
    leaves: 'matrix',
    label: 'Framework matrix',
    short: 'Spreadsheet: a sheet per category, students by codes.',
    about: 'A spreadsheet with one sheet per category: students as rows, codes as columns, your summary in each cell (Gale et al. 2013).',
    shown: (ws) => mainOf(ws.project) === MAIN.MATRIX,
    make(ws, context) {
      const { sheets, texts, quoted, sample } = matrixWorkbook(ws.project, context);
      const cells = ws.project.matrix.all().length;
      return { files: [{ name: datedName('framework-matrix'), bytes: writeSheets(sheets) }], texts, quoted, sample, held: plural(cells, 'summary', 'summaries') };
    },
  },
  {
    id: 'words',
    leaves: 'lines',
    label: 'Word counts and concordance lines',
    short: 'Spreadsheet of your search terms and chosen lines.',
    about: 'A spreadsheet of your search terms: frequency and students in all answers and in each group, the codes applied to the answers that use them, and the lines you chose. The words you searched for go as you typed them, also if one is a name.',
    shown: (ws) => mainOf(ws.project) === MAIN.WORDS,
    make(ws, context) {
      const tables = studiedWordTables(ws.project, shownUnits(ws), { ...context, head: wordHeadOf(ws), units: ws.corpus.units });
      const { sheets, texts, sample } = studiedWordsWorkbook(ws.project, tables, context);
      const quoted = tables.flatMap((t) => t.lines.map((q) => context.answersById.get(q.answerId)));
      return { files: [{ name: datedName('word-counts'), bytes: writeSheets(sheets) }], texts, quoted, sample, held: plural(tables.length, 'word') };
    },
  },
  {
    id: 'quotesText',
    leaves: 'quotes',
    label: 'Findings as text',
    format: 'Text for Word (.txt)',
    button: 'Read and save',
    short: 'Each category with its analysis and quotes in place, for Word; or the quotes alone, for Excel.',
    about: 'Each category with what you wrote about it, its analysis with the quotes in place, and the quotes not placed yet, each with student and group unless you leave them out. Opens in Word.',
    make(ws, context) {
      const rows = quoteRows(ws.project, context);
      const blocks = findingsBlocks(ws.project, rows, { ...context, title: titleOfFindings(ws.project) });
      return { files: [{ name: textName('findings'), bytes: encode(findingsText(blocks)), type: TEXT_TYPE }], blocks, texts: findingsFileTexts(ws.project, rows), quoted: rows.map((r) => r.answer), quotes: rows, sample: sampleQuote(rows), held: plural(rows.length, 'quote') };
    },
  },
  {
    id: 'quotesSheet',
    leaves: 'quotes',
    inside: 'quotesText',
    label: 'Quotes as a spreadsheet',
    format: 'Quotes for Excel (.xlsx)',
    short: 'For sorting and filtering in Excel.',
    about: 'One row per quote, for sorting and filtering in Excel.',
    make(ws, context) {
      const rows = quoteRows(ws.project, context);
      return { files: [{ name: datedName('quotes'), bytes: writeSheets([{ name: 'Quotes', rows: quotesSheet(rows, context.groupNames, context.leaveOutWho) }]) }], texts: quoteFileTexts(rows), quoted: rows.map((r) => r.answer), quotes: rows, sample: sampleQuote(rows), held: plural(rows.length, 'quote') };
    },
  },
  {
    id: 'counts',
    namesGroups: true,
    label: 'Counts per group, student and answer',
    format: 'Counts for Excel (.xlsx)',
    short: 'Counts for Excel, one sheet per table; or one row per answer, for SPSS or R, with a file that names the settings and the embedding model.',
    about: 'A spreadsheet with one sheet per table: students per group for each category and code, codes per student, codes per answer.',
    make(ws, context) {
      const { sheets, texts } = countSheets(ws.project, context);
      return { files: [{ name: datedName('counts'), bytes: writeSheets(sheets) }], texts, quoted: [], held: plural(ws.project.codes.names().length, ...ws.project.codeNoun) };
    },
  },
  {
    id: 'codebook',
    leaves: 'codebook',
    label: 'Codebook',
    short: 'Definitions, rules and examples, for an appendix.',
    about: 'Codes with their category, definition, coding rule and example answer, the categories with what you wrote about them, and earlier versions. For an appendix, or to import into NVivo, ATLAS.ti or MAXQDA (REFI-QDA codebook).',
    format: 'Excel (.xlsx)',
    make(ws, context) {
      const { sheets, texts, sample } = codebookSheets(ws.project, context);
      return { files: [{ name: datedName('codebook-appendix'), bytes: writeSheets(sheets) }], texts, quoted: [], sample, held: plural(ws.project.codeNames().length, ...ws.project.codeNoun) };
    },
  },
  // The REFI-QDA codebook: the same codebook, in the exchange format
  // (walked 6 December 2026: users looked for it beside the Excel one).
  {
    id: 'codebookQdc',
    inside: 'codebook',
    label: 'Codebook for NVivo, ATLAS.ti or MAXQDA',
    format: 'NVivo, ATLAS.ti, MAXQDA (.qdc)',
    disabled: (ws) => !ws.project.codeNames().length,
    make(ws, context) {
      const { xml, texts } = codebookQdc(ws.project, { answersById: context.answersById, numbers: context.numbers, origin: origin(context) });
      return { files: [{ name: qdaName('codebook', '.qdc'), bytes: new TextEncoder().encode(xml), type: QDA_TYPE }], texts, quoted: [], held: `${plural(ws.project.codeNames().length, ...ws.project.codeNoun)}, REFI-QDA codebook` };
    },
  },
  // The REFI-QDA project: the whole project for another program, such as
  // NVivo inside TSD, or for a supervisor who works in one.
  {
    id: 'qdpx',
    label: 'Project for NVivo, ATLAS.ti or MAXQDA (REFI-QDA)',
    short: 'Holds the answers, with placeholders: keep it as safe as the data file.',
    about: 'The whole project in the exchange format these programs import: each student as one document and one case with their groups, your codes and coded segments under their categories, memos and the audit trail. Once your partner’s coding file is imported, their coding comes too, as a second coder. It holds the answers, with placeholders, so keep it as safe as the data file.',
    button: 'Save (.qdpx)',
    make(ws, context) {
      const made = projectQdpx(ws.project, { ...context, origin: origin(context) });
      return { files: [{ name: qdaName('project', '.qdpx'), bytes: made.bytes, type: QDA_TYPE }], texts: made.texts, quoted: context.answers,
        held: `${plural(made.students, 'student')}, ${plural(ws.project.codeNames().length, ...ws.project.codeNoun)}, REFI-QDA project` };
    },
  },
  {
    id: 'trail',
    leaves: 'trail',
    label: 'Audit trail',
    short: 'Every decision and memo, by day, and each relation between categories. Opens in Word.',
    about: 'Every decision and memo, by day and by kind, as text that opens in Word. For a supervisor or examiner.',
    make(ws, context) {
      const { text, texts } = trailText(ws.project, { ...context, title: `Audit trail: ${productName(ws.project).toLowerCase()}` });
      return { files: [{ name: textName('audit-trail'), bytes: encode(text), type: TEXT_TYPE }], texts, quoted: [], held: plural(ws.project.history.size, 'entry', 'entries') };
    },
  },
  {
    id: 'answers',
    inside: 'counts',
    label: 'One row per answer (CSV)',
    format: 'One row per answer (.csv)',
    short: 'Codes and categories per answer, for your own tools such as SPSS or R.',
    about: 'For your own tools: each answer with its codes, categories and the answer as shown, with placeholders. A settings file is saved beside it.',
    make(ws, context) {
      const vectors = ws.reportVectors && context.vectors ? context.vectors() : null;
      const { csv, texts, syntax, measured, ordinal } = answerTable(ws.project, { ...context, vectors });
      const draft = ws.project.report.draft ?? draftText(methodDraft(ws.project, context.draftFacts));
      const settings = settingsText({ draft: ws.project.deid.shown(draft, null), modelId: context.draftFacts.modelId, version: context.draftFacts.version, groupNames: context.groupNames, vectors: Boolean(vectors), measured, ordinal });
      texts.push({ text: ws.project.deid.shown(draft, null), where: 'methods section draft' });
      const files = [{ name: datedName('answers').replace(/\.xlsx$/, '.csv'), bytes: encode(csv), type: 'text/csv;charset=utf-8' },
        { name: textName('answers-settings'), bytes: encode(settings), type: TEXT_TYPE }];
      // Design round 48: value labels for SPSS beside the file.
      if (syntax) files.push({ name: textName('answers-labels').replace(/\.[a-z]+$/, '.sps'), bytes: encode(syntax), type: 'text/plain;charset=utf-8' });
      // Design round 57: the analysis table, one row per judgement (codes on
      // answers and parts, reviewing marks, placements, framework cells).
      const shownPart = (a, s) => quoteText(ws.project.deid, { ...s, personId: a.personId }, a.text);
      const table = judgementTable(ws.project, { ...context, shownPart });
      if (table.rows) {
        texts.push(...table.texts);
        files.push({ name: datedName('analysis-table').replace(/\.xlsx$/, '.csv'), bytes: encode(table.csv), type: 'text/csv;charset=utf-8' });
      }
      return {
        files,
        texts, quoted: context.answers, held: `${plural(context.answers.length, 'answer')}${vectors ? ', with embeddings' : ''}`,
      };
    },
  },
  {
    id: 'map',
    label: 'Map of all answers (picture)',
    short: 'PNG with a legend and caption.',
    about: 'The map of all answers as a PNG picture, with a legend and a caption that says what the map can and cannot show.',
    shown: (ws, context) => mapOn(ws) && Boolean(context.vectors),
    make(ws, context) {
      const { bytes, texts } = mapPicture(ws, context, ws.reportLayout.layout);
      return { files: [{ name: datedName('map-by-category').replace(/\.xlsx$/, '.png'), bytes, type: 'image/png' }], texts, quoted: [], held: 'one map, coloured by category' };
    },
  },
];

// Whether the map's layout is ready to be saved.
function mapChoiceHtml(ws, context) {
  const answers = context.answers;
  const ready = mapLayoutFor(ws, answers, context.vectors ? (ws.reportVectorsOfMap ??= context.vectors()) : null, () => { if (ws.tab === 'report') ws.render(); });
  return `<div class="vectorChoice">${ready ? '' : '<p class="small" role="status">Laying out the map on this computer…</p>'}</div>`;
}

const exportById = (id) => EXPORTS.find((e) => e.id === id);
// An item's formats that can be made now: the item first, then the same
// thing in other formats.
const formatsFor = (ws, context, id) => EXPORTS.filter((e) => (e.id === id || e.inside === id) && (!e.shown || e.shown(ws, context)) && !e.disabled?.(ws));

// Whether this file leaves out who said what: ticked in the open check.
const leavesOutWho = (ws, entry) => Boolean(entry.leaves && ws.reportLeaveOutWho);

const settled = (ws, entry, context) => ({ ...context, leaveOut: leftOutGroups(ws, context.asInFile), leaveOutWho: leavesOutWho(ws, entry) });

// The file to save: a word nobody has checked shows as a placeholder.
const fileOf = (ws, entry, context) => withUncheckedCovered(ws, () => entry.make(ws, settled(ws, entry, context)));

// What a file for readers says about a student, or null.
const sampleOf = (ws, entry, context) => (entry.leaves ? withUncheckedCovered(ws, () => namedIn(entry.make(ws, { ...settled(ws, entry, context), leaveOutWho: false }), context.answers)) : null);

// The students in a file who are in a group of fewer than five, from the
// background columns together, or null. quoted: the answers a file quotes; a
// file that quotes none and names the groups is about every student.
function smallGroupsIn(ws, { asInFile }, quoted) {
  const together = togetherOf(ws);
  const ids = new Set(quoted.map((a) => a.id));
  const about = ids.size ? asInFile.filter((a) => ids.has(a.id)) : asInFile;
  const studentsOf = (answers) => new Set(answers.map((a) => a.personId)).size;
  const students = studentsOf(about.filter(together.isSmall));
  return students ? { names: together.names, students, of: studentsOf(about), together, shown: smallGroupsShown(ws) } : null;
}

// What the check finds in one export, as it stands now: the words are
// looked for in the text as it is before unchecked words are covered.
function checkOf(ws, entry, context) {
  const made = entry.make(ws, settled(ws, entry, context));
  const words = wordsLeft(wordRows(ws), ws.project.deid, made.texts);
  // What the file quotes and what the person wrote in it, as it will be saved.
  const saved = made.quotes ? fileOf(ws, entry, context) : null;
  // Columns nobody has decided on, where this file names the students' groups.
  const columns = !leavesOutWho(ws, entry) && (made.quoted.length || entry.namesGroups) ? columnsLeft(ws) : [];
  const small = !leavesOutWho(ws, entry) && (made.quoted.length || entry.namesGroups) ? smallGroupsIn(ws, context, made.quoted) : null;
  return { words, columns, small, quotes: saved?.quotes ?? [], texts: saved?.texts ?? [], blocks: saved?.blocks ?? null };
}

// The format chosen in an open check: the one pressed, else the first.
const chosenOf = (ws, formats) => formats.find((f) => f.id === ws.reportFormat) ?? formats[0];

// The check before saving a file, in place of the list of files while it is
// open (plan 7, part 2: under a file in the list, its Save stood 190 px
// below a laptop window). Returns '' when no file is being checked.
export function openCheckHtml(ws, context) {
  if (!ws.reportCheck) return '';
  const formats = formatsFor(ws, context, ws.reportCheck);
  if (!formats.length) return '';
  const entry = chosenOf(ws, formats);
  return exportCheckHtml({
    ws, entry, formats, context,
    found: checkOf(ws, entry, context), reading: ws.reportReading, g: groupWords(ws.project.method),
    sample: sampleOf(ws, entry, context),
    leftOut: leavesOutWho(ws, entry),
    embeddings: entry.id === 'answers' && context.vectors ? { on: ws.reportVectors, dims: ws.corpus.vectors[0]?.length ?? 0 } : null,
  });
}

export const openCheckTitle = (ws) => checkTitle(inMethodWords(exportById(ws.reportCheck).label, ws.project.method));

export function exportsHtml(ws, context) {
  const shown = EXPORTS.filter((entry) => !entry.shown || entry.shown(ws, context));
  // An entry inside another is the same thing in another format: its
  // button sits beside the first one, in the same item.
  const formatsOf = (entry) => [entry, ...shown.filter((e) => e.inside === entry.id)];
  // Lane A, 9 Dec (route check, 12 closed menus on quant): one Save per
  // item opens the check; an item with several formats offers them as the
  // check's save buttons (select, then act), not as one door each.
  const buttonHtml = (entry, formats) => {
    const disabled = (entry.id === 'map' && !ws.reportLayout) || formats.every((f) => f.disabled?.(ws));
    const label = entry.button ?? 'Save';
    return `<button class="btn small" data-export="${entry.id}" data-focus="export-${entry.id}"${disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  };
  const items = shown.filter((entry) => !entry.inside).map((entry) => {
    const formats = formatsOf(entry);
    const buttons = buttonHtml(entry, formats);
    // Design round 23: one short line here; what the file holds is under Help.
    const own = (text) => esc(inMethodWords(text, ws.project.method)); // design round 47
    return `<li class="exportItem"><div><b>${own(entry.label)}</b><p class="small">${own(entry.short ?? entry.about)}</p>${entry.short ? `<p data-help="Exports"><b>${own(entry.label)}:</b> ${own(entry.about)}</p>` : ''}</div>
    ${buttons}
    ${entry.id === 'map' ? mapChoiceHtml(ws, context) : ''}</li>`;
  }).join('');
  const saved = ws.reportSaved ? `<p class="small" role="status">Saved to this computer only: ${esc(ws.reportSaved)}.</p>` : '';
  return `<h3 id="exportsTitle">Exports</h3>
    <p class="small">${deidLeftHtml(ws)}Before a file is saved, temakart looks in it for names, places, institutions, course codes and a few other words that can identify a student. The file is made in this browser and saved to this computer only; none of it is sent anywhere.</p>
    ${saved}<ul class="exportList">${items}</ul>`;
}

// Week 5 (3 of 3 evaluators): De-identify's unchecked words are said where
// the data leaves the tool, not only on step 1. A warning; nothing waits on it.
function deidLeftHtml(ws) {
  const count = deidCount(ws);
  return count && count.done < count.of ? `De-identify has ${notCheckedYet(count)}. ` : '';
}

// What the audit trail says about a file saved before everything in its
// check was decided.
function savedUnchecked(words, columns) {
  const parts = [words && `${plural(words, 'word')} not checked, saved as ${words === 1 ? 'a placeholder' : 'placeholders'}`, columns && `${plural(columns, 'column')} not checked, saved with placeholders`].filter(Boolean);
  return parts.length ? `From the export check: ${parts.join('; ')}` : '';
}

function save(ws, entry, context, after = () => {}) {
  const { words, columns } = checkOf(ws, entry, context);
  const made = fileOf(ws, entry, context);
  made.files.forEach(({ name, bytes, type }, i) => setTimeout(() => saveFile(name, bytes, type), i * 400));
  const name = made.files.map((f) => f.name).join(' and ');
  const without = leavesOutWho(ws, entry) ? `, without ${LEAVES_OUT[entry.leaves].what(context.groupNames)}` : '';
  ws.project.history.add(`Saved ${entry.label.toLowerCase()} (${made.held}${without}) to this computer`,
    { about: 'export', flag: savedUnchecked(words.length, columns.length) });
  ws.reportCheck = null;
  ws.reportSaved = name;
  const item = `export-${entry.inside ?? entry.id}`;
  ws.focusNext(item);
  ws.say(`Saved to this computer only: ${name}.`);
  ws.changed({ carriesOn: false });
  after(item);
}

// after(focusKey): the sheet that holds the exports draws itself again
// (design round 35: they live in the Draft and exports sheet).
export function wireExports(body, ws, context, after = () => {}) {
  const { project } = ws;
  const redraw = (focus, said) => { ws.focusNext(focus); if (said) ws.say(said); ws.changed({ carriesOn: false }); after(focus); };
  for (const button of $$('[data-export]', body)) {
    button.onclick = () => {
      const entry = exportById(button.dataset.export);
      const formats = formatsFor(ws, context, entry.id);
      ws.reportFormat = null;
      ws.reportLeaveOutWho = false; // each file has its own readers
      const { words, columns, small } = checkOf(ws, formats[0], context);
      ws.reportSaved = null;
      // With one format, nothing to check and nobody named, Save saves;
      // otherwise the check opens.
      const named = sampleOf(ws, formats[0], context);
      if (!words.length && !columns.length && !small && !named && formats.length === 1) { save(ws, entry, context, after); return; }
      ws.reportCheck = entry.id;
      ws.reportShown = new Set();
      ws.reportReading = READING.FILE;
      const left = words.length + columns.length;
      redraw('checkTitle', left ? `${left} things to look at before saving.` : formats.length > 1 ? 'Choose the format to save.' : 'Check before saving.');
    };
  }
  const rowOf = (key) => wordRows(ws).find((r) => r.key === key);
  for (const button of $$('[data-check-replace]', body)) {
    button.onclick = () => { project.replaceWord(rowOf(button.dataset.checkReplace), projectTexts(project, ws.corpus.units)); redraw('checkTitle', 'Replaced with a placeholder everywhere.'); };
  }
  for (const button of $$('[data-check-not]', body)) {
    button.onclick = () => { project.markNotIdentifying(rowOf(button.dataset.checkNot)); redraw('checkTitle', 'Marked as not identifying.'); };
  }
  const columnOf = (name) => columnsOf(ws).find((c) => c.name === name);
  for (const button of $$('[data-check-column-replace]', body)) {
    button.onclick = () => { project.replaceColumn(columnOf(button.dataset.checkColumnReplace)); redraw('checkTitle', 'Replaced with placeholders.'); };
  }
  for (const button of $$('[data-check-column-not]', body)) {
    button.onclick = () => { project.markColumnNotIdentifying(columnOf(button.dataset.checkColumnNot)); redraw('checkTitle', 'Marked as not identifying.'); };
  }
  wireSmallGroups(body, ws, (said) => redraw('smallGroups', said));
  bindChoicePick(body, 'export-format', (id, focus) => { ws.reportFormat = id; redraw(focus); });
  for (const button of $$('[data-save]', body)) button.onclick = () => save(ws, exportById(button.dataset.save), context, after);
  for (const button of $$('[data-check-out]', body)) {
    button.onclick = () => {
      const { checkOut: id } = button.dataset;
      const { answerId } = project.quotes.byId(id);
      project.removeQuote(id, ws.quoteWho?.(answerId) ?? `answer ${answerId}`);
      redraw($('#checkFile', body) ? 'checkFile' : 'checkQuotes', 'Removed the quote from the report and from this file. You can choose it again from the answer.');
    };
  }
  bindChoicePick(body, 'check-reading', (value, focus) => { ws.reportReading = value; redraw(focus); });
  for (const button of $$('[data-lacks]', body)) button.onclick = () => goToWrite(ws, button.dataset.lacks);
  if ($(`#${CHECK_FIELD}`, body)) {
    wireField(body, ws, projectTexts(project, ws.corpus.units), { id: CHECK_FIELD, done: (id) => redraw(id) });
    fillFromSelection($('.checkRead', body), $(`#${CHECK_FIELD}`, body));
  }
  watchShown(body, ws.reportShown ?? new Set());
  const who = $('#leaveOutWho', body);
  if (who) who.onchange = () => { ws.reportLeaveOutWho = who.checked; redraw('leaveOutWho'); };
  const vectors = $('#withVectors', body);
  if (vectors) vectors.onchange = () => { ws.reportVectors = vectors.checked; };
  const close = $('[data-check-close]', body);
  if (close) close.onclick = () => { const id = ws.reportCheck; ws.reportCheck = null; redraw(`export-${id}`); };
}

