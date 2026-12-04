// Epic D: the files the Report step saves, each after the check before
// export (B3). The check opens in place under the button that was
// pressed; it warns and never blocks. A file is made in this browser and
// saved to this computer only.
import { $, $$, esc } from './dom.js';
import { saveFile, datedName } from './saveFile.js';
import { wordRows } from './shownText.js';
import { writeSheets } from '../file/workbook.js';
import { projectTexts, REASONS } from '../core/deidentify.js';
import { wordsLeft, smallGroups } from '../core/exportCheck.js';
import { quoteRows, quoteFileTexts, quotesText, quotesSheet } from '../core/reportFiles.js';
import { productName } from '../core/report.js';

const TEXT_TYPE = 'text/plain;charset=utf-8';
const textName = (stem) => datedName(stem).replace(/\.xlsx$/, '.txt');

// Each export: what it holds for the check, and how its file is made.
// context: from the Report step (answers, numbers, group names).
const EXPORTS = [
  {
    id: 'quotesText',
    label: 'Quotes as text',
    about: 'Each category or theme with its quotes, student and group. Opens in Word.',
    rows: quoteRows,
    file(ws, rows, context) {
      const text = quotesText(rows, { title: productName(ws.project), groupNames: context.groupNames });
      return { name: textName('quotes'), bytes: new TextEncoder().encode(`﻿${text}`), type: TEXT_TYPE };
    },
  },
  {
    id: 'quotesSheet',
    label: 'Quotes as a spreadsheet',
    about: 'One row per quote, for sorting and filtering in Excel.',
    rows: quoteRows,
    file(ws, rows, context) {
      return { name: datedName('quotes'), bytes: writeSheets([{ name: 'Quotes', rows: quotesSheet(rows, context.groupNames) }]) };
    },
  },
];

const exportById = (id) => EXPORTS.find((e) => e.id === id);

function rowsFor(ws, entry, context) {
  const leaveOut = new Set(Object.entries(ws.project.report.smallGroups).filter(([, c]) => c === 'leave').map(([k]) => k));
  return entry.rows(ws.project, { ...context, leaveOut });
}

// What the check finds in one export, as it stands now.
function checkOf(ws, entry, context) {
  const rows = rowsFor(ws, entry, context);
  const words = wordsLeft(wordRows(ws), ws.project.deid, quoteFileTexts(rows));
  const decided = ws.project.report.smallGroups;
  const groups = smallGroups(context.answers, rows.map((r) => r.answer), context.groupNames).filter((g) => !decided[g.key]);
  return { rows, words, groups };
}

export function exportsHtml(ws, context) {
  const open = ws.reportCheck;
  const items = EXPORTS.map((entry) => `<li class="exportItem"><div><b>${esc(entry.label)}</b><p class="small">${esc(entry.about)}</p></div>
    <button class="btn small go" data-export="${entry.id}" data-focus="export-${entry.id}" aria-expanded="${open === entry.id}">Save</button>
    ${open === entry.id ? checkHtml(ws, entry, context) : ''}</li>`).join('');
  const saved = ws.reportSaved ? `<p class="small" role="status">Saved to this computer only: ${esc(ws.reportSaved)}.</p>` : '';
  return `<h3 id="exportsTitle">Other exports</h3>
    <p class="small">Each file is checked for words that may identify a student first. Files are made in this browser and saved to this computer only; nothing is sent.</p>
    ${saved}<ul class="exportList">${items}</ul>`;
}

const WHERE = { quote: 'in a quote', 'note on a quote': 'in your note on a quote', 'category name': 'in a category name', 'what sets a category apart': 'in what sets a category apart', 'code name': 'in a code name' };

function checkHtml(ws, entry, context) {
  const { words, groups } = checkOf(ws, entry, context);
  const wordItems = words.map(({ row, where, context: c, uses }) => {
    const key = esc(row.key);
    return `<li class="checkItem"><p><b>${esc(row.word)}</b> <span class="small">${esc(row.reasons.map((r) => REASONS[r]).join('; '))} · ${uses} ${uses === 1 ? 'use' : 'uses'} in this file</span></p>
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
    <h4 id="checkTitle" tabindex="-1" data-focus="checkTitle">Check before saving: ${esc(entry.label.toLowerCase())}</h4>
    ${left ? `<p class="small">${left} ${left === 1 ? 'thing' : 'things'} to look at. This check warns; it never stops you saving.</p>
      <ul class="checkList">${wordItems}${groupItems}</ul>` : '<p class="small">Nothing left to check in this file.</p>'}
    <p class="small">The file is saved only to this computer.</p>
    <div class="nav"><button class="btn small go" data-save="${entry.id}" data-focus="save-${entry.id}">Save the file${left ? ' as it is' : ''}</button>
    <button class="btn small" data-check-close data-focus="checkClose">Cancel</button></div></div>`;
}

function save(ws, entry, context) {
  const { rows, words, groups } = checkOf(ws, entry, context);
  const { name, bytes, type } = entry.file(ws, rows, context);
  saveFile(name, bytes, type);
  const left = words.length + groups.length;
  const quotes = new Set(rows.map((r) => r.answerId + r.quote)).size;
  ws.project.history.add(`Saved ${entry.label.toLowerCase()} (${quotes} ${quotes === 1 ? 'quote' : 'quotes'}) to this computer`,
    { about: 'export', flag: left ? `Saved with ${left} ${left === 1 ? 'thing' : 'things'} from the export check not looked at` : '' });
  ws.reportCheck = null;
  ws.reportSaved = name;
  ws.focusNext(`export-${entry.id}`);
  ws.say(`Saved to this computer only: ${name}.`);
  ws.changed();
}

export function wireExports(body, ws, context) {
  const { project } = ws;
  const redraw = (focus, said) => { ws.focusNext(focus); if (said) ws.say(said); ws.changed(); };
  for (const button of $$('[data-export]', body)) {
    button.onclick = () => {
      const entry = exportById(button.dataset.export);
      const { words, groups } = checkOf(ws, entry, context);
      ws.reportSaved = null;
      if (!words.length && !groups.length) { save(ws, entry, context); return; }
      ws.reportCheck = entry.id;
      redraw('checkTitle', `${words.length + groups.length} things to look at before saving.`);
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
  for (const button of $$('[data-save]', body)) button.onclick = () => save(ws, exportById(button.dataset.save), context);
  const close = $('[data-check-close]', body);
  if (close) close.onclick = () => { const id = ws.reportCheck; ws.reportCheck = null; redraw(`export-${id}`); };
}

