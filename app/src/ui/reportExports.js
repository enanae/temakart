// Epic D: the files the Report step saves, each after the check before
// export (B3). The check opens in place under the button that was
// pressed; it warns and never blocks. A file is made in this browser and
// saved to this computer only.
import { deidCount } from './stepProgress.js';
import { wordHeadOf } from './lexicon.js';
import { $, $$, esc } from './dom.js';
import { saveFile, datedName } from './saveFile.js';
import { withUncheckedCovered, wordRows } from './shownText.js';
import { writeSheets } from '../file/workbook.js';
import { projectTexts, REASONS, NOT_LOOKED_FOR } from '../core/deidentify.js';
import { wordsLeft, smallGroups, quotedOften } from '../core/exportCheck.js';
import { quoteRows, quoteFileTexts, sampleQuote, findingsText, findingsFileTexts, quotesSheet } from '../core/reportFiles.js';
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
import { inMethodWords } from '../core/methods.js';
import { choicePickHtml, bindChoicePick } from './choicePick.js';
import { leaveOutWhoHtml, namedIn, LEAVES_OUT } from './leaveOutWho.js';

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
// texts (what the check reads), quoted (answers named beside a group),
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
    short: 'Each category with its analysis and quotes in place, for Word; or the quotes alone, for Excel.',
    about: 'Each category with what sets it apart, its analysis with the quotes in place, and the quotes not placed yet, each with student and group unless you leave them out. Opens in Word.',
    make(ws, context) {
      const rows = quoteRows(ws.project, context);
      const text = findingsText(ws.project, rows, { ...context, title: titleOfFindings(ws.project) });
      return { files: [{ name: textName('findings'), bytes: encode(text), type: TEXT_TYPE }], texts: findingsFileTexts(ws.project, rows), quoted: rows.map((r) => r.answer), quotes: rows, sample: sampleQuote(rows), held: plural(rows.length, 'quote') };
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
    about: 'Codes with their category, definition, coding rule and example answer, the categories with what sets them apart, and earlier versions. For an appendix, or to import into NVivo, ATLAS.ti or MAXQDA (REFI-QDA codebook).',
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

const groupsLeftOut = (ws) => new Set(Object.entries(ws.project.report.smallGroups).filter(([, c]) => c === 'leave').map(([k]) => k));

// Whether this file leaves out who said what: ticked in the open check.
const leavesOutWho = (ws, entry) => Boolean(entry.leaves && ws.reportLeaveOutWho);

const settled = (ws, entry, context) => ({ ...context, leaveOut: groupsLeftOut(ws), leaveOutWho: leavesOutWho(ws, entry) });

// The file to save: a word nobody has checked shows as a placeholder.
const fileOf = (ws, entry, context) => withUncheckedCovered(ws, () => entry.make(ws, settled(ws, entry, context)));

// What a file for readers says about a student, or null.
const sampleOf = (ws, entry, context) => (entry.leaves ? withUncheckedCovered(ws, () => namedIn(entry.make(ws, { ...settled(ws, entry, context), leaveOutWho: false }), context.answers)) : null);

// What the check finds in one export, as it stands now: the words are
// looked for in the text as it is before unchecked words are covered.
function checkOf(ws, entry, context) {
  const made = entry.make(ws, settled(ws, entry, context));
  const words = wordsLeft(wordRows(ws), ws.project.deid, made.texts);
  const decided = ws.project.report.smallGroups;
  // With the groups left out of the whole file there is no group to ask about.
  const groups = leavesOutWho(ws, entry) ? [] : smallGroups(context.answers, made.quoted, context.groupNames).filter((g) => !decided[g.key]);
  return { words, groups, often: quotedOften(made.quotes ?? []) };
}

// The format chosen in an open check: the one pressed, else the first.
const chosenOf = (ws, formats) => formats.find((f) => f.id === ws.reportFormat) ?? formats[0];

export function exportsHtml(ws, context) {
  const open = ws.reportCheck;
  const shown = EXPORTS.filter((entry) => !entry.shown || entry.shown(ws, context));
  // An entry inside another is the same thing in another format: its
  // button sits beside the first one, in the same item.
  const formatsOf = (entry) => [entry, ...shown.filter((e) => e.inside === entry.id)];
  // Lane A, 9 Dec (route check, 12 closed menus on quant): one Save per
  // item opens the check; an item with several formats offers them as the
  // check's save buttons (select, then act), not as one door each.
  const buttonHtml = (entry, formats) => {
    const disabled = (entry.id === 'map' && !ws.reportLayout) || formats.every((f) => f.disabled?.(ws));
    const label = formats.length > 1 ? 'Save' : entry.button ?? 'Save';
    return `<button class="btn small" data-export="${entry.id}" data-focus="export-${entry.id}" aria-expanded="${open === entry.id}"${disabled ? ' disabled' : ''}>${esc(label)}</button>`;
  };
  const items = shown.filter((entry) => !entry.inside).map((entry) => {
    const formats = formatsOf(entry);
    const buttons = buttonHtml(entry, formats);
    // Design round 23: one short line here; what the file holds is under Help.
    const own = (text) => esc(inMethodWords(text, ws.project.method)); // design round 47
    return `<li class="exportItem"><div><b>${own(entry.label)}</b><p class="small">${own(entry.short ?? entry.about)}</p>${entry.short ? `<p data-help="Exports"><b>${own(entry.label)}:</b> ${own(entry.about)}</p>` : ''}</div>
    ${buttons}
    ${entry.id === 'map' ? mapChoiceHtml(ws, context) : ''}
    ${open === entry.id ? checkHtml(ws, formats.filter((f) => !f.disabled?.(ws)), context) : ''}</li>`;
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
  const left = count ? count.of - count.done : 0;
  return left ? `De-identify has ${left.toLocaleString('en-GB')} found word${left === 1 ? '' : 's'} not checked yet. ` : '';
}

// Embeddings go in only when asked for, with what they are and why to
// take care with them.
const vectorsHtml = (ws, dims) => `<div class="vectorChoice"><label class="toggle"><input type="checkbox" switch id="withVectors" data-focus="withVectors"${ws.reportVectors ? ' checked' : ''} aria-describedby="vectorsHelp"> Include the embeddings</label>
  <p class="small" id="vectorsHelp">Text can partly be rebuilt from embeddings: keep this file as safe as the answers.</p>
  <p data-help="Exports">The embedding of each answer is ${dims} numbers per answer, made from its words. Studies show text can partly be rebuilt from such numbers, so keep this file as safe as the answers themselves.</p></div>`;

const WHERE = { answer: 'in an answer', 'example answer': 'in an example answer', memo: 'in a memo', 'audit trail': 'in the audit trail', 'note in the audit trail': 'in a note in the audit trail', 'code definition': 'in a code definition', 'coding rule': 'in a coding rule', 'methods section draft': 'in the methods section draft', 'code or category name': 'in a code or category name', quote: 'in a quote', 'note on a quote': 'in your note on a quote', 'category name': 'in a category name', 'what sets a category apart': 'in what sets a category apart', 'code name': 'in a code name', 'summary in the framework matrix': 'in a summary in the framework matrix', 'studied word': 'in a search term', 'condensed meaning unit': 'in a condensed meaning unit' };

// formats: the item's files that can be made now, the first the item.
// With several, the format is chosen first and the check reads that file
// (select, then act).
function checkHtml(ws, formats, context) {
  const entry = chosenOf(ws, formats);
  const { words, groups, often } = checkOf(ws, entry, context);
  const sample = sampleOf(ws, entry, context);
  const wordItems = words.map(({ row, where, context: c, uses }) => {
    const key = esc(row.key);
    return `<li class="checkItem"><p><b>${esc(row.word)}</b> <span class="small">${esc(row.reasons.map((r) => REASONS[r]).join('; '))} · found ${uses} ${uses === 1 ? 'time' : 'times'} in this file</span></p>
      <p class="small">${esc(WHERE[where] ?? where)}: ${esc(c.before)}<mark class="deidWord">${esc(c.word)}</mark>${esc(c.after)}</p>
      <div class="nav"><button class="btn small decide" data-check-replace="${key}" data-focus="checkReplace-${key}">Replace with a placeholder</button>
      <button class="btn small decide" data-check-not="${key}" data-focus="checkNot-${key}">Not identifying</button></div></li>`;
  }).join('');
  const groupItems = groups.map((g) => `<li class="checkItem"><p><b>${esc(g.key)}</b> <span class="small">a group of ${g.students} ${g.students === 1 ? 'student' : 'students'} in the file · ${g.quotes} ${g.quotes === 1 ? 'quote' : 'quotes'}</span></p>
      <p class="small">With fewer than five students, naming the group beside a quote can point to the student.</p>
      <div class="nav"><button class="btn small decide" data-group-leave="${esc(g.key)}" data-students="${g.students}" data-focus="groupLeave-${esc(g.key)}">Leave the group out</button>
      <button class="btn small decide" data-group-keep="${esc(g.key)}" data-students="${g.students}" data-focus="groupKeep-${esc(g.key)}">Keep it</button></div></li>`).join('');
  const left = words.length + groups.length;
  return `<div class="exportCheck" role="region" aria-labelledby="checkTitle">
    <h4 id="checkTitle" tabindex="-1" data-focus="checkTitle">Check before saving: ${esc(formats[0].label.toLowerCase())}</h4>
    ${formats.length > 1 ? choicePickHtml({ label: 'Format', attr: 'export-format', items: formats.map((f) => ({ value: f.id, text: f.format, on: f === entry })) }) : ''}
    ${entry.id === 'answers' && context.vectors ? vectorsHtml(ws, ws.corpus.vectors[0]?.length ?? 0) : ''}
    ${sample ? leaveOutWhoHtml({ leaves: entry.leaves, sample, groupNames: context.groupNames, on: leavesOutWho(ws, entry), answers: context.answers }) : ''}
    ${left ? `<p class="small">${left} ${left === 1 ? 'thing' : 'things'} to look at. ${words.length ? 'A word not checked is saved as a placeholder.' : 'You can save the file as it is.'}</p>
      <ul class="checkList">${wordItems}${groupItems}</ul>` : '<p class="small">You have checked every word that temakart found in this file.</p>'}
    <p class="small">temakart can miss a name, and it does not look for ${NOT_LOOKED_FOR}. Read the file for these before you share it.</p>
    ${oftenHtml(often, leavesOutWho(ws, entry))}
    <div class="nav"><button class="btn small go" data-save="${entry.id}" data-focus="save-${entry.id}">Save the file${words.length ? ' with placeholders' : ''}</button>
    <button class="btn small" data-check-close data-focus="checkClose">Cancel</button></div></div>`;
}

// Design walk of plan 5, week 6 (11 of 19 chose it): each student quoted
// more than once opens to their quotes, to read together (external
// cognition: the comparison is laid out, not remembered).
function oftenHtml(often, leftOut) {
  if (!often.length) return '';
  return `<section class="quotedOften" aria-labelledby="quotedOften"><h5 id="quotedOften">Students quoted more than once</h5>
    <p class="small">Read each student’s quotes together: small details can point to one person.${leftOut ? ' These numbers are shown here only, not in the file.' : ''}</p>
    <div class="oftenList">${often.map(({ student, quotes }) => `<details><summary>${esc(student)} · ${quotes.length} quotes</summary><ul data-own>${quotes.map((q) => `<li>${esc(q)}</li>`).join('')}</ul></details>`).join('')}</div></section>`;
}

// What the audit trail says about a file saved before everything in its
// check was decided.
function savedUnchecked(words, groups) {
  const parts = [words && `${plural(words, 'word')} not checked, saved as ${words === 1 ? 'a placeholder' : 'placeholders'}`, groups && `${plural(groups, 'small group')} not decided on`].filter(Boolean);
  return parts.length ? `From the export check: ${parts.join('; ')}` : '';
}

function save(ws, entry, context, after = () => {}) {
  const { words, groups } = checkOf(ws, entry, context);
  const made = fileOf(ws, entry, context);
  made.files.forEach(({ name, bytes, type }, i) => setTimeout(() => saveFile(name, bytes, type), i * 400));
  const name = made.files.map((f) => f.name).join(' and ');
  const without = leavesOutWho(ws, entry) ? `, without ${LEAVES_OUT[entry.leaves].what(context.groupNames)}` : '';
  ws.project.history.add(`Saved ${entry.label.toLowerCase()} (${made.held}${without}) to this computer`,
    { about: 'export', flag: savedUnchecked(words.length, groups.length) });
  ws.reportCheck = null;
  ws.reportSaved = name;
  const item = `export-${entry.inside ?? entry.id}`;
  ws.focusNext(item);
  ws.say(`Saved to this computer only: ${name}.`);
  ws.changed();
  after(item);
}

// after(focusKey): the sheet that holds the exports draws itself again
// (design round 35: they live in the Draft and exports sheet).
export function wireExports(body, ws, context, after = () => {}) {
  const { project } = ws;
  const redraw = (focus, said) => { ws.focusNext(focus); if (said) ws.say(said); ws.changed(); after(focus); };
  for (const button of $$('[data-export]', body)) {
    button.onclick = () => {
      const entry = exportById(button.dataset.export);
      const formats = formatsFor(ws, context, entry.id);
      ws.reportFormat = null;
      ws.reportLeaveOutWho = false; // each file has its own readers
      const { words, groups } = checkOf(ws, formats[0], context);
      ws.reportSaved = null;
      // With one format, nothing to check and nobody named, Save saves;
      // otherwise the check opens.
      const named = sampleOf(ws, formats[0], context);
      if (!words.length && !groups.length && !named && formats.length === 1) { save(ws, entry, context, after); return; }
      ws.reportCheck = entry.id;
      const left = words.length + groups.length;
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
  for (const button of $$('[data-group-leave], [data-group-keep]', body)) {
    button.onclick = () => {
      const leave = button.dataset.groupLeave !== undefined;
      project.decideSmallGroup(leave ? button.dataset.groupLeave : button.dataset.groupKeep, leave ? 'leave' : 'keep', Number(button.dataset.students));
      redraw('checkTitle', leave ? 'The group is left out of this file.' : 'The group stays in the file.');
    };
  }
  bindChoicePick(body, 'export-format', (id, focus) => { ws.reportFormat = id; redraw(focus); });
  for (const button of $$('[data-save]', body)) button.onclick = () => save(ws, exportById(button.dataset.save), context, after);
  const who = $('#leaveOutWho', body);
  if (who) who.onchange = () => { ws.reportLeaveOutWho = who.checked; redraw('leaveOutWho'); };
  const vectors = $('#withVectors', body);
  if (vectors) vectors.onchange = () => { ws.reportVectors = vectors.checked; };
  const close = $('[data-check-close]', body);
  if (close) close.onclick = () => { const id = ws.reportCheck; ws.reportCheck = null; redraw(`export-${id}`); };
}

