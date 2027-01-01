// The form under a category that is not saturated yet: what is still missing in
// it, beside the answers, and what to do about it (plan 10, session 3B, 30 Dec
// 2026). Of five sketches walked with 18 simulated users and three teachers of
// grounded theory, writing what is missing and seeing the answers at once was
// the way of acting most would start with. All three teachers wanted the other two ways
// on as well: ask it in new interviews, or state it as a limitation.
import { $, $$, esc } from '../dom.js';
import { keepTyped, usesTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { MOVES, MOVE_NAMES, lackOf } from '../../core/notSaturated.js';
import { SAMPLE_SIZE } from '../../core/theoreticalSampling.js';
import { besideMissingHtml, prepareForMissing, wireMissingSearch } from './missingSearch.js';

// Where the next answers are read from: every group, or one (Glaser and Strauss
// 1967: minimise or maximise the differences between groups).
function groupOptions(ws, category) {
  if (!ws.hidden.length) return '';
  const codes = new Set(ws.project.categories.allCodes(category).map((c) => c.toLocaleLowerCase()));
  const has = new Set(ws.answers.filter((a) => ws.project.codes.codesOf(a.id).some((c) => codes.has(c.toLocaleLowerCase()))).map((a) => a.personId));
  const students = ws.students();
  return ws.hidden.map((by) => {
    const values = [...new Set(students.map((s) => s.groups[by] ?? ''))].filter(Boolean);
    const options = values.map((value) => {
      const inIt = students.filter((s) => s.groups[by] === value);
      const n = inIt.filter((s) => has.has(s.id)).length;
      return `<option value="${esc(JSON.stringify({ by, value }))}">${esc(value)} · ${n} of ${plural(inIt.length, 'student')} have it</option>`;
    }).join('');
    return `<optgroup label="${esc(by)}">${options}</optgroup>`;
  }).join('');
}

const HELP = `Theoretical sampling looks for data that fills out a category, not for a representative sample (Glaser and Strauss 1967; Charmaz 2014). Write what is still missing in the category. The search looks in the answers that are not in the category, whether you have opened them or not (Corbin and Strauss 2015 on data already collected). It compares what you type with every sentence in the answers most similar to it, and lists those that say nearly the same as another one last. A sentence as a participant might say it finds more than a question about the category does. An answer that says the same in very different words can be missing from the list. “Read these answers” opens, in the coding step, the ${SAMPLE_SIZE} answers most similar to those in the category, among the answers you have not opened. What the answers do not hold can be asked in new interviews, or stated as a limitation. Both are kept with the category and shown in the report.`;

const DECISIONS = [
  { move: MOVES.INTERVIEWS, button: 'Ask in new interviews', hint: 'What to ask, and whom' },
  { move: MOVES.LIMITATION, button: 'State as a limitation', hint: 'What you cannot say about it, and why' },
];

const decided = (ws, category, move) => ws.sampleDraft?.[move] ?? lackOf(ws.project, category)?.[move] ?? '';
const isOpen = (ws, category, move) => Boolean(ws.sampleOpen?.includes(move) || decided(ws, category, move));

function decisionHtml(ws, category, { move, button, hint }) {
  if (!isOpen(ws, category, move)) return `<button type="button" class="btn small" data-decide="${move}" data-focus="decide-${move}">${button}</button>`;
  return `<label class="decided"><b>${MOVE_NAMES[move]}</b>
      <textarea class="field" data-decided="${move}" data-focus="decided-${move}" ${keepTyped(category.id)} rows="2" placeholder="${hint}">${esc(decided(ws, category, move))}</textarea></label>`;
}

function readNextHtml(ws, category) {
  if (ws.answers.every(({ id }) => ws.project.readAnswers.has(id))) return '';
  const groups = groupOptions(ws, category);
  return `<div class="readNext">${groups ? `<label class="small" for="sampleWhere">Read answers from</label>
      <select class="field" id="sampleWhere" data-focus="sampleWhere"><option value="">all groups</option>${groups}</select>` : ''}
      <button class="btn small" type="button" id="sampleRead" data-focus="sampleRead" ${usesTyped('sampleMemo')}${ws.hasMeaning ? '' : ' disabled'}>Read these answers</button></div>`;
}

export function sampleFormHtml(ws) {
  const category = ws.project.categories.byId(ws.samplingCategory);
  if (!category) return '';
  // What was typed survives a redraw (the similar answers can finish while the form is open).
  // The found answers have forms of their own, so they stand beside this one, not in it.
  return `<section class="satJudge sampleForm" aria-label="Theoretical sampling for “${esc(category.name)}”">
    <form class="sampleAsk" id="sampleForm">
      <label for="sampleMemo"><b>What is still missing in it?</b> <span class="small">(kept as a memo)</span></label>
      <textarea class="field" id="sampleMemo" data-focus="sampleMemo" ${keepTyped(category.id)} rows="3">${esc(ws.sampleDraft?.memo ?? ws.project.missingIn(category))}</textarea>
      ${ws.hasMeaning ? '' : ws.meaningStatus.slot()}
      ${readNextHtml(ws, category)}
      ${DECISIONS.map((decision) => decisionHtml(ws, category, decision)).join('')}
      <div class="nav"><button class="btn small decide" type="button" id="sampleSave" data-focus="sampleSave" ${usesTyped('sampleMemo', ...DECISIONS.map(({ move }) => `decided-${move}`))}>Save as not saturated yet</button><button class="btn small" type="button" id="sampleCancel" ${usesTyped('sampleMemo', ...DECISIONS.map(({ move }) => `decided-${move}`))}>Cancel</button></div>
      <p class="formError" id="sampleError" role="alert"></p>
    </form>
    <div class="sampleBeside">${besideMissingHtml(ws, category)}</div>
    <p data-help="Theoretical sampling">${HELP}</p>
  </section>`;
}

function openForm(ws, id) {
  ws.samplingCategory = ws.samplingCategory === id ? null : id;
  ws.saturationRow = null;
  ws.saturationJudge = null;
  ws.sampleDraft = null;
  ws.sampleOpen = [];
  ws.missingSearch = null;
  ws.codingMissing = null;
}

function closeForm(ws) {
  const id = ws.samplingCategory;
  openForm(ws, id);
  ws.judgeRow = id;
  ws.saturationInView = null;
  ws.focusNext(`sample-${id}`);
}

// Keeps what is written: what is missing, and what was decided. False, with the
// reason on the screen, where the first is empty.
function keepWritten(ws, category, form) {
  const missing = $('#sampleMemo', form).value;
  if (!missing.trim()) {
    $('#sampleError', form).textContent = 'Write what is still missing first.';
    $('#sampleMemo', form).focus();
    return false;
  }
  ws.project.judgeNotSaturated(category, missing);
  for (const field of $$('[data-decided]', form)) ws.project.decideFor(category, field.dataset.decided, field.value);
  ws.sampleDraft = null;
  return true;
}

function readNext(ws, category, form) {
  const where = $('#sampleWhere', form)?.value;
  const memo = $('#sampleMemo', form).value;
  if (!ws.sampleFor(category, { group: where ? JSON.parse(where) : null, memo })) {
    $('#sampleError', form).textContent = 'No answers left to read for it there: every answer in that group has been opened for coding or has a code in the category.';
    return;
  }
  openForm(ws, category.id);
}

export function wireSampling(body, ws) {
  for (const button of $$('[data-sample]', body)) button.onclick = () => {
    const id = button.dataset.sample;
    openForm(ws, id);
    ws.focusNext(ws.samplingCategory ? 'sampleMemo' : `sample-${id}`);
    ws.render();
    const opened = ws.project.categories.byId(ws.samplingCategory);
    if (opened) prepareForMissing(ws, opened);
  };
  const form = $('#sampleForm', body);
  if (!form) return;
  const category = ws.project.categories.byId(ws.samplingCategory);
  const draft = () => { ws.sampleDraft = { memo: $('#sampleMemo', form).value, where: $('#sampleWhere', form)?.value ?? '', ...Object.fromEntries($$('[data-decided]', form).map((field) => [field.dataset.decided, field.value])) }; };
  for (const field of $$('textarea', form)) field.addEventListener('input', draft);
  $('#sampleWhere', form)?.addEventListener('change', draft);
  if (ws.sampleDraft?.where) $('#sampleWhere', form).value = ws.sampleDraft.where;
  for (const button of $$('[data-decide]', form)) button.onclick = () => {
    draft();
    ws.sampleOpen = [...(ws.sampleOpen ?? []), button.dataset.decide];
    ws.focusNext(`decided-${button.dataset.decide}`);
    ws.render();
  };
  form.addEventListener('submit', (event) => event.preventDefault());
  $('#sampleRead', form)?.addEventListener('click', () => readNext(ws, category, form));
  $('#sampleSave', form).onclick = () => {
    if (!keepWritten(ws, category, form)) return;
    closeForm(ws);
    ws.changed();
    ws.say(`“${category.name}” judged not saturated yet.`);
  };
  $('#sampleCancel', form).onclick = () => { closeForm(ws); ws.render(); };
  wireMissingSearch($('.sampleBeside', body), ws, category, () => { if ($('#sampleMemo', form).value.trim()) keepWritten(ws, category, form); });
}
