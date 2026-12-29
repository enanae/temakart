// The check before saving a file, on a screen of its own in the sheet (plan
// 7, part 2; 13 of 19 simulated users and 4 of 5 experts). The choices and
// Save stand at the left. Where the file quotes students, every quote
// stands at the right, by student, as it will be saved: temakart cannot find
// dialect, or details that together point to one person, so the person has
// to see the words while deciding (external cognition, Zhang and Norman 1994).
// Backlog 12.4 (26 Dec 2026): "Read the file" stood here without the file. The
// findings now show as the very text that is saved, with a note under each
// category on what it has not got yet; the quotes by student are one press
// away. Nothing says whether the report is finished: the person reads it.
import { esc } from './dom.js';
import { plural } from './plural.js';
import { choicePickHtml } from './choicePick.js';
import { leaveOutWhoHtml } from './leaveOutWho.js';
import { REASONS, NOT_LOOKED_FOR } from '../core/deidentify.js';
import { whyHtml } from './deidentifyColumns.js';
import { quotesByStudent } from '../core/exportCheck.js';
import { withoutWho } from '../core/forReaders.js';
import { whoIn, LACKS } from '../core/reportFiles.js';

// Embeddings go in only when asked for, with what they are and why to
// take care with them.
const embeddingsHtml = ({ on, dims }) => `<div class="vectorChoice"><label class="toggle"><input type="checkbox" switch id="withVectors" data-focus="withVectors"${on ? ' checked' : ''} aria-describedby="vectorsHelp"> Include the embeddings</label>
  <p class="small" id="vectorsHelp">Text can partly be rebuilt from embeddings: keep this file as safe as the answers.</p>
  <p data-help="Exports">The embedding of each answer is ${dims} numbers per answer, made from its words. Studies show text can partly be rebuilt from such numbers, so keep this file as safe as the answers themselves.</p></div>`;

const WHERE = { answer: 'in an answer', 'example answer': 'in an example answer', memo: 'in a memo', 'audit trail': 'in the audit trail', 'note in the audit trail': 'in a note in the audit trail', 'code definition': 'in a code definition', 'coding rule': 'in a coding rule', 'methods section draft': 'in the methods section draft', 'code or category name': 'in a code or category name', quote: 'in a quote', 'note on a quote': 'in your note on a quote', 'category name': 'in a category name', 'what sets a category apart': 'in what you wrote about a category', 'definition of a theme': 'in the definition of a theme', 'code name': 'in a code name', 'summary in the framework matrix': 'in a summary in the framework matrix', 'studied word': 'in a search term', 'condensed meaning unit': 'in a condensed meaning unit', 'analysis of a category': 'in your analysis text', 'condensate of a category': 'in a condensate' };

function wordItemHtml({ row, where, context: c, uses }) {
  const key = esc(row.key);
  return `<li class="checkItem"><p><b>${esc(row.word)}</b> <span class="small">${esc(row.reasons.map((r) => REASONS[r]).join('; '))} · found ${uses} ${uses === 1 ? 'time' : 'times'} in this file</span></p>
      <p class="small">${esc(WHERE[where] ?? where)}: ${esc(c.before)}<mark class="deidWord">${esc(c.word)}</mark>${esc(c.after)}</p>
      <div class="nav"><button class="btn small decide" data-check-replace="${key}" data-focus="checkReplace-${key}">Replace with a placeholder</button>
      <button class="btn small decide" data-check-not="${key}" data-focus="checkNot-${key}">Not identifying</button></div></li>`;
}

// A background column beside the quotes that nobody has decided on.
function columnItemHtml(column) {
  const name = esc(column.name);
  return `<li class="checkItem"><p><b>${name}</b> <span class="small">a column beside the answers: ${whyHtml(column)}</span></p>
      <div class="nav"><button class="btn small decide" data-check-column-replace="${name}" data-focus="checkColumnReplace-${name}">Replace with placeholders</button>
      <button class="btn small decide" data-check-column-not="${name}" data-focus="checkColumnNot-${name}">Not identifying</button></div></li>`;
}

function groupItemHtml({ key, students, quotes }) {
  return `<li class="checkItem"><p><b>${esc(key)}</b> <span class="small">a group of ${plural(students, 'student')} in the file · ${plural(quotes, 'quote')}</span></p>
      <p class="small">With fewer than five students, naming the group beside a quote can point to the student.</p>
      <div class="nav"><button class="btn small decide" data-group-leave="${esc(key)}" data-students="${students}" data-focus="groupLeave-${esc(key)}">Leave the group out</button>
      <button class="btn small decide" data-group-keep="${esc(key)}" data-students="${students}" data-focus="groupKeep-${esc(key)}">Keep it</button></div></li>`;
}

// What is still to decide, and in the same breath what temakart cannot find:
// on their own, the words "nothing left to check" were read as "the file is
// safe" (3 of 19).
function leftHtml({ words, columns, groups, quotes, blocks }) {
  const cannot = `miss a name, and it does not look for ${NOT_LOOKED_FOR}. Read the file for these before you share it.${blocks && quotes.length ? ' Quotes by student puts each student’s words together.' : ''}`;
  const left = words.length + columns.length + groups.length;
  const covered = [words.length && 'word', columns.length && 'column'].filter(Boolean).join(' or ');
  if (!left) return `<p class="small">temakart has nothing more to ask about in this file. It can ${cannot}</p>`;
  return `<p class="small">${plural(left, 'thing')} to look at. ${covered ? `A ${covered} not checked is saved with placeholders.` : 'You can save the file as it is.'}</p>
      <ul class="checkList">${words.map(wordItemHtml).join('')}${columns.map(columnItemHtml).join('')}${groups.map(groupItemHtml).join('')}</ul>
      <p class="small">temakart can ${cannot}</p>`;
}

// One student's quotes, together: small details can point to one person
// (jigsaw identification; Saunders, Kitzinger and Kitzinger 2015).
function studentHtml({ rows }, i, all, leftOut) {
  const [first] = rows;
  const who = leftOut ? `${esc(first.student)} <span class="notInFile">(not in the file)</span>` : esc(whoIn(first));
  return `<section class="checkStudent"><h4><span data-own>${who}</span> <span class="small">${rows.length > 1 ? `${rows.length} quotes · ` : ''}${i + 1} of ${all.length}</span></h4>
    ${rows.map((row) => `<div class="checkQuote" data-quote-shown="${esc(row.quoteId)}"><blockquote data-own>“${esc(row.quote)}”</blockquote>${row.question ? `<p class="small">${esc(row.question)}</p>` : ''}
      ${takeOutHtml(row.quoteId)}</div>`).join('')}</section>`;
}

// The file also holds what the person wrote, where a name can stand too.
const OWN_TEXT = new Set(['analysis of a category', 'condensate of a category', 'what sets a category apart', 'definition of a theme', 'note on a quote']);

// What the person reads before saving: the file, or its quotes by student.
export const READING = Object.freeze({ FILE: 'file', STUDENTS: 'students' });

const inWords = (parts) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} or ${parts.at(-1)}` : parts[0]);

const takeOutHtml = (quoteId) => `<button class="btn small away" data-arrow-cell data-check-out="${esc(quoteId)}" data-focus="checkOut-${esc(quoteId)}">Remove from the report</button>`;

function blockHtml({ kind, text, why, quoteId, categoryId, parts }) {
  if (kind === LACKS) return `<button class="btn small lacks" data-arrow-cell data-lacks="${esc(categoryId)}" data-focus="lacks-${esc(categoryId)}">No ${inWords(parts)} yet</button>`;
  if (kind === 'title') return `<h4 class="fileTitle" data-own>${esc(text)}</h4>`;
  if (kind === 'heading') return `<h5 class="fileHeading" data-own>${esc(text)}</h5>`;
  if (kind === 'quote') return `<div class="checkQuote" data-quote-shown="${esc(quoteId)}"><p data-own>${esc(text)}${why ? `<br>${esc(why)}` : ''}</p>${takeOutHtml(quoteId)}</div>`;
  return `<p class="file-${kind}" data-own>${esc(text)}</p>`;
}

function fileHtml(blocks, g) {
  const { length: lacking } = blocks.filter(({ kind }) => kind === LACKS);
  return `<h3 id="checkFile" tabindex="-1" data-focus="checkFile">The file as it will be saved</h3>
    <p class="small">${lacking ? `Under ${plural(lacking, g.one, g.many)}, a button says what is not done yet and takes you there. The buttons are not in the file.` : 'This is all the text in it.'}</p>
    <div class="checkRead filePage" tabindex="0" role="region" aria-label="The file as it will be saved" data-arrows>${blocks.map(blockHtml).join('')}</div>`;
}

function readingHtml({ blocks, quotes, texts }, reading, how) {
  const students = quotes.length > 0;
  if (!blocks) return `<section class="checkQuotes" aria-labelledby="checkQuotes">${quotesHtml(quotes, texts, how)}</section>`;
  const byStudent = students && reading === READING.STUDENTS;
  const items = [{ value: READING.FILE, text: 'The file', on: !byStudent }, { value: READING.STUDENTS, text: 'Quotes by student', on: byStudent }];
  return `<section class="checkQuotes" aria-labelledby="${byStudent ? 'checkQuotes' : 'checkFile'}">
    ${students ? choicePickHtml({ label: 'Show', attr: 'check-reading', items }) : ''}
    ${byStudent ? quotesHtml(quotes, [], how) : fileHtml(blocks, how.g)}</section>`;
}

function quotesHtml(quotes, texts, { leftOut, answers }) {
  const students = quotesByStudent(quotes);
  const plain = leftOut ? withoutWho(answers) : (text) => text;
  const own = texts.filter(({ where }) => OWN_TEXT.has(where));
  const count = students.reduce((n, { rows }) => n + rows.length, 0);
  return `<h3 id="checkQuotes" tabindex="-1" data-focus="checkQuotes">${plural(count, 'quote')} from ${plural(students.length, 'student')} in this file</h3>
    <p class="small">Read each student’s quotes together: small details can point to one person.</p>
    <div class="checkRead" tabindex="0" role="region" aria-label="Quotes in this file" data-arrows>${students.map((s, i) => studentHtml(s, i, students, leftOut)).join('')}
      ${own.length ? `<section class="checkStudent"><h4>Your own text in this file</h4>${own.map(({ text }) => `<p data-own>${esc(plain(text))}</p>`).join('')}</section>` : ''}</div>`;
}

// formats: the item's files that can be made now, the first the item. With
// several, the format is chosen first and the check reads that file (select,
// then act). found: { words, groups, quotes, texts, blocks } in the file as it
// will be saved; reading: which of READING the person has open;
// g: the method's word for a category; sample: a quote as the file names it, or null; leftOut: whether the
// file leaves out who said what; embeddings: { on, dims } or null.
export function exportCheckHtml({ entry, formats, context, found, reading, sample, leftOut, embeddings, g }) {
  const { words, columns, quotes, blocks } = found;
  const { answers, groupNames } = context;
  return `<div class="exportCheck${quotes.length || blocks ? ' checkWide' : ''}" role="region" aria-label="Check before saving">
    <div class="checkChoices">
    ${formats.length > 1 ? choicePickHtml({ label: 'Format', attr: 'export-format', items: formats.map((f) => ({ value: f.id, text: f.format, on: f === entry })) }) : ''}
    ${embeddings ? embeddingsHtml(embeddings) : ''}
    ${sample ? leaveOutWhoHtml({ leaves: entry.leaves, sample: quotes.length ? null : sample, groupNames, on: leftOut, answers }) : ''}
    ${leftHtml(found)}</div>
    ${quotes.length || blocks ? readingHtml(found, reading, { leftOut, answers, g }) : ''}
    <div class="nav checkFoot">${quotes.length ? '<p class="small" id="checkShown"></p>' : ''}<button class="btn small go" data-save="${entry.id}" data-focus="save-${entry.id}">Save the file${words.length || columns.length ? ' with placeholders' : ''}</button>
    <button class="btn small" data-check-close data-focus="checkClose">Cancel</button></div></div>`;
}

// Beside Save: how many quotes have not been on the screen yet. Save
// stands in view from the start, and the student easiest to recognise can be
// the last one (round 26: 9 of 18 saved after one window). It says so and
// blocks nothing. shown: a set of quote ids, kept while the check is open.
export function watchShown(box, shown) {
  const line = box.querySelector('#checkShown');
  if (!line) return;
  const quotes = [...box.querySelectorAll('[data-quote-shown]')];
  const ids = [...new Set(quotes.map((q) => q.dataset.quoteShown))]; // one quote can stand under two categories
  const say = () => {
    const left = ids.filter((id) => !shown.has(id)).length;
    line.classList.toggle('unshown', left > 0);
    line.textContent = left ? `${left} of ${plural(ids.length, 'quote')} not shown yet` : `${ids.length === 1 ? 'The quote' : `All ${ids.length} quotes`} shown`;
  };
  const watcher = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      shown.add(target.dataset.quoteShown);
      watcher.unobserve(target);
    }
    say();
  }, { threshold: 0.6 });
  for (const q of quotes) if (!shown.has(q.dataset.quoteShown)) watcher.observe(q);
  say();
}

// Only the first letter: NVivo keeps its capitals. The file type in brackets
// stands in the list the person came from.
export const checkTitle = (label) => `Check before saving: ${label.charAt(0).toLowerCase()}${label.slice(1).replace(/ \(.*\)$/, '')}`;
