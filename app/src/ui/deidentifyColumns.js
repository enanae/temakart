// The card "Columns beside the answers" in De-identify: the background columns that
// can identify a student, and the id from the data file (backlog 26.5, 29 Dec
// 2026; five sketches walked with 19 simulated users). The words cards said
// "Alta: replaced" while "Studiested: Alta" stood under the same quote. The
// card shows only what there is to decide, one decision per column, under the
// very line a reader of the report gets.
import { $, $$, esc } from './dom.js';
import { keepTyped } from './typedFields.js';
import { plural } from './plural.js';
import { columnsOf, groupsBeside, idsNamed, shownId } from './besideAnswers.js';
import { studentLine } from './quoteSource.js';
import { tag } from './deidentifyWords.js';
import { REASONS } from '../core/deidentify.js';

const NAMED_ON_CARD = 6;
const some = (items) => `${items.slice(0, NAMED_ON_CARD).join(', ')}${items.length > NAMED_ON_CARD ? ` and ${items.length - NAMED_ON_CARD} more` : ''}`;

// Why a column is asked about, in the words of the cards for the answers.
export function whyHtml({ reasons, few }) {
  const small = few.length ? `fewer than five students: ${some(few.map((v) => `${esc(v.value)} (${v.students})`))}` : '';
  return [...reasons.map((r) => REASONS[r]), small].filter(Boolean).join('; ');
}

const labelsOf = (column, columns) => [...new Set(column.values.map(({ value }) => columns.labelFor(column.name, value)))];

function decisionHtml(column, columns, open) {
  const name = esc(column.name);
  const toggle = `<button class="btn small show showHide" data-column-open="${name}" data-focus="columnOpen-${name}" aria-expanded="${open}">${open ? 'Close the list' : 'Your own labels'}</button>`;
  if (!columns.isChecked(column.name)) {
    return `<button class="btn small decide" data-column-replace="${name}" data-focus="columnReplace-${name}">Replace ${column.values.length === 1 ? 'with a placeholder' : `all ${column.values.length} with placeholders`} <kbd>R</kbd></button>
      <button class="btn small" data-column-not="${name}" data-focus="columnNot-${name}">Not identifying <kbd>N</kbd></button>`;
  }
  const undo = `<button class="btn small back" data-column-undo="${name}" data-focus="columnUndo-${name}">Undo</button>`;
  return columns.isReplaced(column.name) ? `${undo}${toggle}` : undo;
}

// The values as they stand: underlined in red while nobody has decided, beside
// what is shown instead, or left as they are.
function valuesHtml(column, columns, deid) {
  const values = some(column.values.map(({ value }) => esc(value)));
  if (!columns.isChecked(column.name)) return `<u class="notChecked">${values}</u>`;
  if (columns.isReplaced(column.name)) return `<span class="deidGone">${values} <span aria-hidden="true">→</span><span class="srOnly">replaced with</span> ${some(labelsOf(column, columns).map(tag))}</span>`;
  const replaced = columns.readableHere(column, (key) => deid.isReplaced(key));
  return `<span class="deidGone">${values}<span class="small">, not identifying</span></span>${replaced.length ? `<span class="small deidStill">${some(replaced.map(esc))}: replaced in the answers, but readable here.</span>` : ''}`;
}

// Values that share a label are one group from then on, so its size is said.
function mergedHtml(column, labelOf) {
  const groups = new Map();
  for (const v of column.values) {
    const label = labelOf(v.value);
    groups.set(label, [...(groups.get(label) ?? []), v]);
  }
  return [...groups].filter(([, list]) => list.length > 1).map(([label, list]) => `${esc(list.map((v) => v.value).join(' and '))} become one group, “${esc(label)}”, with ${plural(list.reduce((n, v) => n + v.students, 0), 'student')}.`).join('<br>');
}

function labelsFormHtml(column, columns) {
  const name = esc(column.name);
  const { labels } = columns.byName[column.name];
  const numbered = (value) => `[group ${columns.byName[column.name].numbers[value]}]`;
  const rows = column.values.map(({ value, students }, i) => `<tr><th scope="row"><label for="columnValue-${i}">${esc(value)}</label></th><td>${students}</td>
      <td><input class="field" id="columnValue-${i}" data-value="${esc(value)}" data-focus="columnValue-${i}" ${keepTyped()} value="${esc(labels[value] ?? '')}" placeholder="${esc(numbered(value))}" autocomplete="off"></td></tr>`).join('');
  return `<form class="columnLabels" data-column-labels="${name}">
      <p class="small">Type a wider group, such as “Northern Norway”. Values with the same label become one group. An empty field keeps the numbered placeholder.</p>
      <table><thead><tr><th scope="col">${name}</th><th scope="col">Students</th><th scope="col">Shown as</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="small" role="status" data-merged>${mergedHtml(column, (value) => columns.labelFor(column.name, value))}</p>
      <button class="btn small make" data-focus="columnLabels-${name}">Use labels</button></form>`;
}

function columnHtml(ws, column) {
  const { deid } = ws.project;
  const { columns } = deid;
  const name = esc(column.name);
  const open = ws.deidColumnOpen === column.name && columns.isReplaced(column.name);
  return `<li class="deidColumn${columns.isChecked(column.name) ? ' done' : ''}" tabindex="0" data-focus="column-${name}" data-column="${name}">
      <p class="deidWords"><span class="columnName">${name}:</span> ${valuesHtml(column, columns, deid)}</p>
      <p class="small">${whyHtml(column)}</p>
      <div class="nav">${decisionHtml(column, columns, open)}</div>
      ${open ? labelsFormHtml(column, columns) : ''}</li>`;
}

// The line under a quote in the report, for the first student in the file.
function readerLineHtml(ws) {
  const [unit] = ws.corpus.units;
  const who = [studentLine(ws.numbers.get(unit.personId), shownId(ws, unit.personId)), ...groupsBeside(ws, unit)].join(' · ');
  return `<p class="small readerLine">Under a quote in the report: <span data-own>${who}</span></p>`;
}

const ID_HTML = '<p class="small">The ids in your data file hold names or e-mail addresses. temakart shows only the student number, also in the report and in the files you save from it.</p>';

// '' where nothing beside the answers needs a decision or a word about it.
export function columnsCardHtml(ws) {
  const list = columnsOf(ws);
  if (!list.length && !idsNamed(ws)) return '';
  const left = list.filter(({ name }) => !ws.project.deid.columns.isChecked(name)).length;
  return `<section class="deidGroup deidBeside${left ? '' : ' done'}" aria-labelledby="besideTitle">
    <h3 id="besideTitle">Columns beside the answers${left ? ` <span class="small">· ${plural(left, 'column')} to check</span>` : ''}</h3>
    ${readerLineHtml(ws)}
    ${idsNamed(ws) ? ID_HTML : ''}
    ${list.length ? `<ul class="deidColumns">${list.map((column) => columnHtml(ws, column)).join('')}</ul>` : ''}
    <p data-help="Columns beside the answers">A background column shown with the answers can point to a student as much as a word in them. temakart asks about a column when a value is on its lists of names, places and institutions, looks like a course code, or is shared by fewer than five students. The whole column is replaced, since one covered value can be worked out from the others. Until you decide, the report and the files you save show placeholders. On your own screens, such as Compare groups, you see the real values. temakart does not look at what several columns say together until you save a file.</p>
  </section>`;
}

// Once every column is decided on, the focus goes where nextCard() says.
export function wireColumns(body, ws, nextCard) {
  const { project } = ws;
  const byName = new Map(columnsOf(ws).map((c) => [c.name, c]));
  const nextColumn = () => {
    const next = [...byName.keys()].find((other) => !project.deid.columns.isChecked(other));
    return next === undefined ? nextCard() : `column-${next}`;
  };
  const decided = (said) => {
    ws.say(said);
    ws.focusNext(nextColumn());
    ws.changed();
  };
  const on = (attribute, act) => {
    for (const button of $$(`[data-column-${attribute}]`, body)) button.onclick = () => act(button.getAttribute(`data-column-${attribute}`));
  };
  on('replace', (name) => { project.replaceColumn(byName.get(name)); decided(`${name}: replaced with placeholders.`); });
  on('not', (name) => { project.markColumnNotIdentifying(byName.get(name)); decided(`${name}: not identifying.`); });
  on('undo', (name) => { project.undoColumn(name); decided(`${name}: not checked.`); });
  on('open', (name) => {
    ws.deidColumnOpen = ws.deidColumnOpen === name ? null : name;
    ws.focusNext(ws.deidColumnOpen ? 'columnValue-0' : `columnOpen-${name}`);
    ws.render();
  });
  for (const form of $$('[data-column-labels]', body)) {
    const { columnLabels: name } = form.dataset;
    const typed = () => Object.fromEntries($$('[data-value]', form).map((field) => [field.dataset.value, field.value]));
    form.oninput = () => {
      const labels = typed();
      const { numbers } = project.deid.columns.byName[name];
      $('[data-merged]', form).innerHTML = mergedHtml(byName.get(name), (value) => labels[value].trim() || `[group ${numbers[value]}]`);
    };
    form.onsubmit = (event) => {
      event.preventDefault();
      project.labelColumn(name, typed());
      ws.deidColumnOpen = null;
      ws.say('Labels saved.');
      ws.focusNext(`columnOpen-${name}`);
      ws.changed();
    };
  }
}

// R and N on a column with the focus, as on a card of words.
export function decideColumnByKey(item, key) {
  $(key === 'r' ? '[data-column-replace]' : '[data-column-not]', item)?.click();
}
