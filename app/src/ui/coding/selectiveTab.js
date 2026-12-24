// Selective coding (Glaser 1978), design round 5, option A2: once a core
// category emerges, code only for it and for what relates to it. Three
// parts: 1. choose the core category (the same one Theoretical coding
// shows); 2. tick the codes that relate to it; 3. code the answers that
// have none of those codes, with only those codes. Keys in part 3: a
// number gives that code, N says the answer is not about the core, J skips.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { markedHtml } from './parts.js';
import { mainConcern, nameOf } from './relateTab.js';
import { studentsIn } from '../../core/report.js';

const key = (letter) => `<kbd class="keyHint" aria-hidden="true">${letter}</kbd>`;
const valueOf = (thing) => (thing ? `${thing.kind}:${thing.ref}` : '');
function thingOf(value) {
  if (!value) return null;
  const at = value.indexOf(':');
  return { kind: value.slice(0, at), ref: value.slice(at + 1) };
}

const codesFor = (project) => project.relations.selectiveCodes(project.categories, project.codes.names());

export function renderSelectiveTab(body, ws) {
  const { project } = ws;
  const core = project.relations.core;
  body.innerHTML = `<div class="focusedStep">
    <h2 class="toolHead">Selective coding</h2>
    <section class="box" aria-labelledby="coreTitle">${coreHtml(ws)}</section>
    ${core ? `<section class="box" aria-labelledby="relatedTitle">${relatedHtml(ws)}</section>
    <section class="box" aria-labelledby="selectiveTitle">${queueHtml(ws)}</section>` : laterHtml()}
  </div>`;
  wire(body, ws);
}

// Returning-user walk (9 Dec, cause 1): before a core is chosen the step
// read as one menu. Parts 2 and 3 stay in view, pale, so the step shows
// that it goes back to the answers to code them for the core (Glaser 1978).
const laterHtml = () => `<section class="box selectiveLater" aria-labelledby="relatedTitle"><h3 id="relatedTitle">2. Codes that relate to the core</h3></section>
    <section class="box selectiveLater" aria-labelledby="selectiveTitle"><h3 id="selectiveTitle">3. Code the remaining answers</h3></section>`;

// Glaser's rule. Strauss and Corbin (1990) relate every category to the core
// and fill in the ones that are thin.
const CODES_ONLY_FOR_CORE = Object.freeze({
  classic: 'From here you code only for it and what relates to it. ',
  straussian: 'Relate all your categories to it, and fill in the ones that are thin. ',
});

function coreHtml(ws) {
  const { project } = ws;
  const { core } = project.relations;
  const book = project.categories;
  const categories = book.ordered().map((c) => `<option value="${esc(valueOf({ kind: 'category', ref: c.id }))}"${core?.kind === 'category' && core.ref === c.id ? ' selected' : ''}>${'– '.repeat(book.depthOf(c))}${esc(c.name)} (${plural(studentsIn(project, c, (id) => ws.studentOf(id)), 'student')})</option>`).join('');
  const students = new Map(project.codes.countsByStudent((id) => ws.studentOf(id)).map((row) => [row.code, row.students]));
  const codes = project.codes.names().map((c) => `<option value="${esc(valueOf({ kind: 'code', ref: c }))}"${core?.kind === 'code' && core.ref.toLowerCase() === c.toLowerCase() ? ' selected' : ''}>${esc(c)} (${plural(students.get(c) ?? 0, 'student')})</option>`).join('');
  return `<h3 id="coreTitle">1. Choose the core category</h3>
    ${mainConcern(project.method) ? `<p class="small">${mainConcern(project.method)}</p>` : ''}
    <p data-help="Core category">The category your other categories relate to most, which explains most of what goes on in the answers. ${CODES_ONLY_FOR_CORE[project.method.kind] ?? ''}${esc(ws.routeNav?.nameOf?.(['relate'], 'Theoretical coding') ?? 'Theoretical coding')} shows the same core category.</p>
    ${categories || codes ? `<label class="small"><span class="srOnly">Core category</span><select class="field" id="selectiveCore" data-focus="selectiveCore">
      <option value="">(none chosen yet)</option>
      ${categories ? `<optgroup label="Categories">${categories}</optgroup>` : ''}${codes ? `<optgroup label="Codes">${codes}</optgroup>` : ''}</select></label>`
    : '<p>No codes yet. Code some answers in open coding first.</p>'}`;
}

function relatedHtml(ws) {
  const { project } = ws;
  const { relations, categories: book } = project;
  const own = new Set((relations.core.kind === 'code' ? [relations.core.ref] : book.byId(relations.core.ref) ? book.allCodes(book.byId(relations.core.ref)) : []).map((c) => c.toLowerCase()));
  const counts = project.codes.countsByStudent((id) => ws.studentOf(id));
  const rows = counts.map(({ code, students }, k) => {
    const inCore = own.has(code.toLowerCase());
    const name = `<span class="focusName"><b data-own>${esc(code)}</b> <span class="small">${plural(students, 'student')}${inCore ? ' · in the core category' : ''}</span></span>`;
    // Design round 32: the tick box sits by its code, not across the row.
    return `<li class="focusRow${inCore || relations.isRelated(code) ? ' chosen' : ''}">${inCore ? name
      : `<label class="relatedPick"><input type="checkbox" data-related="${esc(code)}" data-focus="related-${k}"${relations.isRelated(code) ? ' checked' : ''}>${name}</label>`}</li>`;
  }).join('');
  return `<h3 id="relatedTitle">2. Codes that relate to the core</h3>
    <p class="small">Tick the codes that relate to ${esc(nameOf(project, relations.core))}. The core's own codes count already. ${plural(codesFor(project).length, 'code')} to code with.</p>
    <ul class="focusList">${rows}</ul>`;
}

// The answers with none of the selective codes, not marked as off the core.
function remaining(ws) {
  const { project } = ws;
  const codes = codesFor(project).map((c) => c.toLowerCase());
  return ws.order.map((i) => ws.answers[i].id).filter((id) => !project.relations.notRelevant.has(id)
    && !project.codes.codesOf(id).some((c) => codes.includes(c.toLowerCase())));
}

function queueHtml(ws) {
  const { project } = ws;
  const codes = codesFor(project);
  const title = '<h3 id="selectiveTitle">3. Code the remaining answers</h3>';
  if (!codes.length) return `${title}<p class="small">Tick at least one code above, or choose a core category with codes.</p>`;
  const left = remaining(ws);
  ws.selectiveSkipped ??= new Set();
  const next = left.find((id) => !ws.selectiveSkipped.has(id));
  const off = project.relations.notRelevant.size;
  const head = `${title}<p class="small" role="status"><b>${plural(left.length, 'answer')} with none of these codes yet</b>${off ? ` · ${plural(off, 'answer')} not about the core` : ''}. Code them only for the core and what relates to it.</p>`;
  if (!left.length) return `${head}<p>Every answer has one of these codes or is marked as not about the core.</p>`;
  if (next === undefined) return `${head}<p>You skipped the ${plural(left.length, 'answer')} left.</p><button class="btn small" id="selectiveAgain" data-focus="selectiveAgain">Go through the skipped answers again</button>`;
  const i = ws.indexById.get(next);
  const had = project.codes.codesOf(next);
  return `${head}
    <div class="recodeCard" data-answer="${esc(next)}">
      <p class="small">${esc(ws.studentName(i))} · ${had.length ? `codes now: ${had.map(esc).join(', ')}` : 'no codes yet'}</p>
      <p class="quote recodeQuote" tabindex="-1" data-focus="selectiveQuote">${markedHtml(ws, ws.answers[i])}</p>
      <div class="nav recodeButtons" role="group" aria-label="Codes for the core">
        ${codes.map((code, k) => `<button class="btn small make" data-apply="${esc(code)}" data-focus="apply-${k}"${k < 9 ? ` aria-keyshortcuts="${k + 1}"` : ''}>${esc(code)}${k < 9 ? ` ${key(k + 1)}` : ''}</button>`).join('')}
        <button class="btn small" id="notCore" data-focus="notCore" aria-keyshortcuts="N">Not about the core ${key('N')}</button>
        <button class="btn small go" id="selectiveSkip" data-focus="selectiveSkip" aria-keyshortcuts="J">Skip ${key('J')}</button>
      </div>
    </div>`;
}

function wire(body, ws) {
  const { project } = ws;
  const name = (thing) => nameOf(project, thing);
  $('#selectiveCore', body)?.addEventListener('change', (event) => {
    const thing = thingOf(event.target.value);
    project.setCoreCategory(thing, name);
    ws.focusNext('selectiveCore');
    ws.changed();
    ws.say(thing ? `${name(thing)} is the core category.` : 'No core category chosen.');
  });
  for (const box of $$('[data-related]', body)) box.onchange = () => {
    project.markRelatedToCore(box.dataset.related, box.checked);
    ws.focusNext(box.dataset.focus);
    ws.changed();
    ws.say(box.checked ? `“${box.dataset.related}” relates to the core.` : `“${box.dataset.related}” no longer marked as relating to the core.`);
  };
  $('#selectiveAgain', body)?.addEventListener('click', () => { ws.selectiveSkipped = new Set(); ws.focusNext('selectiveQuote'); ws.render(); });
  const card = $('.recodeCard', body);
  if (!card) return;
  const id = card.dataset.answer;
  const label = ws.studentName(ws.indexById.get(id));
  const codes = codesFor(project);
  // Glaser and Holton (2004): open coding ends at the core category, so coding
  // for the core is what the remaining answers are for.
  const leaveSample = () => { if (project.activeSample) project.codeRemainingAnswers(); };
  const apply = (code) => {
    leaveSample();
    project.codeAnswer(id, code);
    ws.focusNext('selectiveQuote');
    ws.changed();
    ws.say(`Coded the answer from ${label} “${code}”.`);
  };
  const off = () => {
    leaveSample();
    project.notRelevantToCore(id, label);
    ws.focusNext('selectiveQuote');
    ws.changed();
    ws.say('Marked: not about the core category.');
  };
  const skip = () => { ws.selectiveSkipped.add(id); ws.focusNext('selectiveQuote'); ws.render(); };
  for (const button of $$('[data-apply]', body)) button.onclick = () => apply(button.dataset.apply);
  $('#notCore', body).onclick = off;
  $('#selectiveSkip', body).onclick = skip;
  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const k = event.key.toLowerCase();
    const n = Number(k);
    if (Number.isInteger(n) && n >= 1 && n <= Math.min(9, codes.length)) { event.preventDefault(); apply(codes[n - 1]); }
    else if (k === 'n') { event.preventDefault(); off(); }
    else if (k === 'j') { event.preventDefault(); skip(); }
  };
}
