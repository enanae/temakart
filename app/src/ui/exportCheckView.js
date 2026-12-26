// The check before saving a file, on a screen of its own in the sheet (plan
// 7, part 2; 13 of 19 simulated users and 4 of 5 experts). The choices and
// Save stand at the left. Where the file quotes students, every quote
// stands at the right, by student, as it will be saved: temakart cannot find
// dialect, or details that together point to one person, so the person has
// to see the words while deciding (external cognition, Zhang and Norman 1994).
import { esc } from './dom.js';
import { plural } from './plural.js';
import { choicePickHtml } from './choicePick.js';
import { leaveOutWhoHtml } from './leaveOutWho.js';
import { REASONS, NOT_LOOKED_FOR } from '../core/deidentify.js';
import { quotesByStudent } from '../core/exportCheck.js';
import { withoutWho } from '../core/forReaders.js';
import { cite } from '../core/reportFiles.js';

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

function groupItemHtml({ key, students, quotes }) {
  return `<li class="checkItem"><p><b>${esc(key)}</b> <span class="small">a group of ${plural(students, 'student')} in the file · ${plural(quotes, 'quote')}</span></p>
      <p class="small">With fewer than five students, naming the group beside a quote can point to the student.</p>
      <div class="nav"><button class="btn small decide" data-group-leave="${esc(key)}" data-students="${students}" data-focus="groupLeave-${esc(key)}">Leave the group out</button>
      <button class="btn small decide" data-group-keep="${esc(key)}" data-students="${students}" data-focus="groupKeep-${esc(key)}">Keep it</button></div></li>`;
}

// What is still to decide, and in the same breath what temakart cannot find:
// on their own, the words "nothing left to check" were read as "the file is
// safe" (3 of 19).
function leftHtml({ words, groups }) {
  const cannot = `miss a name, and it does not look for ${NOT_LOOKED_FOR}. Read the file for these before you share it.`;
  const left = words.length + groups.length;
  if (!left) return `<p class="small">temakart has no more words to ask about in this file. It can ${cannot}</p>`;
  return `<p class="small">${plural(left, 'thing')} to look at. ${words.length ? 'A word not checked is saved as a placeholder.' : 'You can save the file as it is.'}</p>
      <ul class="checkList">${words.map(wordItemHtml).join('')}${groups.map(groupItemHtml).join('')}</ul>
      <p class="small">temakart can ${cannot}</p>`;
}

// One student's quotes, together: small details can point to one person
// (jigsaw identification; Saunders, Kitzinger and Kitzinger 2015).
function studentHtml({ personId, rows }, i, all, leftOut) {
  const [first] = rows;
  const who = leftOut ? `${esc(first.student)} <span class="notInFile">(not in the file)</span>` : esc(cite(first));
  return `<section class="checkStudent" data-student="${esc(personId)}"><h4><span data-own>${who}</span> <span class="small">${rows.length > 1 ? `${rows.length} quotes · ` : ''}${i + 1} of ${all.length}</span></h4>
    ${rows.map((row) => `<div class="checkQuote"><blockquote data-own>“${esc(row.quote)}”</blockquote>
      <button class="btn small away" data-arrow-cell data-check-out="${esc(row.quoteId)}" data-focus="checkOut-${esc(row.quoteId)}">Remove from the report</button></div>`).join('')}</section>`;
}

// The file also holds what the person wrote, where a name can stand too.
const OWN_TEXT = new Set(['analysis of a category', 'condensate of a category', 'what sets a category apart', 'definition of a theme', 'note on a quote']);

function quotesHtml(quotes, texts, { leftOut, answers }) {
  const students = quotesByStudent(quotes);
  const plain = leftOut ? withoutWho(answers) : (text) => text;
  const own = texts.filter(({ where }) => OWN_TEXT.has(where));
  const count = students.reduce((n, { rows }) => n + rows.length, 0);
  return `<section class="checkQuotes" aria-labelledby="checkQuotes"><h3 id="checkQuotes" tabindex="-1" data-focus="checkQuotes">${plural(count, 'quote')} from ${plural(students.length, 'student')} in this file</h3>
    <p class="small">Read each student’s quotes together: small details can point to one person.</p>
    <div class="checkRead" tabindex="0" role="region" aria-label="Quotes in this file" data-arrows>${students.map((s, i) => studentHtml(s, i, students, leftOut)).join('')}
      ${own.length ? `<section class="checkStudent"><h4>Your own text in this file</h4>${own.map(({ text }) => `<p data-own>${esc(plain(text))}</p>`).join('')}</section>` : ''}</div></section>`;
}

// formats: the item's files that can be made now, the first the item. With
// several, the format is chosen first and the check reads that file (select,
// then act). found: { words, groups, quotes, texts } in the file as it will be
// saved; sample: a quote as the file names it, or null; leftOut: whether the
// file leaves out who said what; embeddings: { on, dims } or null.
export function exportCheckHtml({ entry, formats, context, found, sample, leftOut, embeddings }) {
  const { words, quotes, texts } = found;
  const { answers, groupNames } = context;
  return `<div class="exportCheck${quotes.length ? ' checkWide' : ''}" role="region" aria-label="Check before saving">
    <div class="checkChoices">
    ${formats.length > 1 ? choicePickHtml({ label: 'Format', attr: 'export-format', items: formats.map((f) => ({ value: f.id, text: f.format, on: f === entry })) }) : ''}
    ${embeddings ? embeddingsHtml(embeddings) : ''}
    ${sample ? leaveOutWhoHtml({ leaves: entry.leaves, sample: quotes.length ? null : sample, groupNames, on: leftOut, answers }) : ''}
    ${leftHtml(found)}</div>
    ${quotes.length ? quotesHtml(quotes, texts, { leftOut, answers }) : ''}
    <div class="nav checkFoot">${quotes.length ? '<p class="small" id="checkShown"></p>' : ''}<button class="btn small go" data-save="${entry.id}" data-focus="save-${entry.id}">Save the file${words.length ? ' with placeholders' : ''}</button>
    <button class="btn small" data-check-close data-focus="checkClose">Cancel</button></div></div>`;
}

// Beside Save: how many students' quotes have not been on the screen yet. Save
// stands in view from the start, and the student easiest to recognise can be
// the last one (round 26: 9 of 18 saved after one window). It says so and
// blocks nothing. shown: a set of person ids, kept while the check is open.
export function watchShown(box, shown) {
  const line = box.querySelector('#checkShown');
  if (!line) return;
  const students = [...box.querySelectorAll('[data-student]')];
  const say = () => {
    const left = students.filter((s) => !shown.has(s.dataset.student)).length;
    line.classList.toggle('unshown', left > 0);
    line.textContent = left ? `Quotes from ${left} of ${students.length} students not shown yet` : `Quotes from all ${students.length} students shown`;
  };
  const watcher = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      shown.add(target.closest('[data-student]').dataset.student);
      watcher.unobserve(target);
    }
    say();
  }, { threshold: 0.6 });
  for (const s of students) if (!shown.has(s.dataset.student)) watcher.observe(s.querySelector('.checkQuote:last-child blockquote'));
  say();
}

// Only the first letter: NVivo keeps its capitals. The file type in brackets
// stands in the list the person came from.
export const checkTitle = (label) => `Check before saving: ${label.charAt(0).toLowerCase()}${label.slice(1).replace(/ \(.*\)$/, '')}`;
