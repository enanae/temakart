// Selective coding (Glaser 1978), design round 5, option A2: once a core
// category emerges, code only for it and for what relates to it. Two parts,
// one at a time (29 Dec 2026): choose the core category (the same one
// Theoretical coding shows) and tick the codes that relate to it; then code
// the answers that have none of those codes, with those (remainingAnswers.js).
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { mainConcern, nameOf } from './relateTab.js';
import { studentsIn } from '../../core/report.js';

import { PARTS, inOrder, openPart, remainingHtml, showParts, stayOnChoosing, wireRemaining } from './remainingAnswers.js';

const STEP = 'selective';
const valueOf = (thing) => (thing ? `${thing.kind}:${thing.ref}` : '');
function thingOf(value) {
  if (!value) return null;
  const at = value.indexOf(':');
  return { kind: value.slice(0, at), ref: value.slice(at + 1) };
}

const codesFor = (project) => project.codesForCore();

export function renderSelectiveTab(body, ws) {
  const { project } = ws;
  const core = project.relations.core;
  const ready = Boolean(core) && codesFor(project).length > 0;
  const open = openPart(ws, STEP, { ready });
  const pass = ready ? selectivePass(ws) : null;
  body.innerHTML = `<div class="focusedStep">
    <h2 class="toolHead">Selective coding</h2>
    ${open === PARTS.CODE ? `<section class="box" aria-label="Code the remaining answers">${remainingHtml(ws, pass)}</section>` : choosingHtml(ws)}
  </div>`;
  showParts(ws, STEP, { open, ready, chooseLabel: 'Choose the core category', left: pass?.left.length });
  if (open === PARTS.CODE) wireRemaining(body, ws, pass); else wireChoosing(body, ws);
}

const choosingHtml = (ws) => `<section class="box" aria-labelledby="coreTitle">${coreHtml(ws)}</section>
    ${ws.project.relations.core ? `<section class="box" aria-labelledby="relatedTitle">${relatedHtml(ws)}</section>` : LATER}`;

// Returning-user walk (9 Dec, cause 1): before a core is chosen the step read
// as one menu, so what follows stays in view, pale.
const LATER = '<section class="box selectiveLater" aria-labelledby="relatedTitle"><h3 id="relatedTitle">2. Codes that relate to the core</h3></section>';

// Glaser's rule. Strauss and Corbin (1990) relate every category to the core
// and fill in the ones that need further development.
const CODES_ONLY_FOR_CORE = Object.freeze({
  classic: 'From here you code only for it and what relates to it. ',
  straussian: 'Relate all your categories to it, and fill in the ones that need further development. ',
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

function selectivePass(ws) {
  const { project } = ws;
  const left = project.remainingForCore(inOrder(ws));
  const off = project.relations.notRelevant.size;
  return {
    name: STEP,
    codes: codesFor(project),
    left,
    status: `<b>${plural(left.length, 'answer')} with none of these codes yet</b>${off ? ` · ${plural(off, 'answer')} not about the core` : ''}`,
    allDone: 'Every answer has one of these codes or is marked as not about the core.',
    codesTitle: `Codes for the core: <span data-own>${esc(nameOf(project, project.relations.core))}</span>`,
    none: { label: 'Not about the core', said: 'Marked: not about the core category.', mark: (id, who) => project.notRelevantToCore(id, who) },
    promote: { label: 'It relates to the core', run: (code) => project.markRelatedToCore(code, true) },
  };
}

function wireChoosing(body, ws) {
  const { project } = ws;
  const name = (thing) => nameOf(project, thing);
  $('#selectiveCore', body)?.addEventListener('change', (event) => {
    const thing = thingOf(event.target.value);
    stayOnChoosing(ws, STEP);
    project.setCoreCategory(thing, name);
    ws.focusNext('selectiveCore');
    ws.changed();
    ws.say(thing ? `${name(thing)} is the core category.` : 'No core category chosen.');
  });
  for (const box of $$('[data-related]', body)) box.onchange = () => {
    stayOnChoosing(ws, STEP);
    project.markRelatedToCore(box.dataset.related, box.checked);
    ws.focusNext(box.dataset.focus);
    ws.changed();
    ws.say(box.checked ? `“${box.dataset.related}” relates to the core.` : `“${box.dataset.related}” no longer marked as relating to the core.`);
  };
}
