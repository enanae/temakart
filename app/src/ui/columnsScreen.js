// Second screen: check which columns hold the answer, the person and the
// question. The guesses are filled in; most people only confirm.
import { $, esc, formatNumber } from './dom.js';
import { guessSheet, guessColumns, backgroundColumns, toAnswers } from '../file/columns.js';
import { sheetFromGrid } from '../file/grid.js';
import { plural } from './plural.js';
import { rememberChoiceHtml, wireRememberChoice } from './rememberChoice.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { dataShape } from '../core/dataShape.js';
import { shapeHtml } from './dataShapeView.js';

const PREVIEW_ROWS = 4;
const CELL_CHARS = 70;
const clip = (text) => (text.length > CELL_CHARS ? `${text.slice(0, CELL_CHARS)}…` : text);
// Shown beside each answer unless the person changes it: the group people
// most often compare. Personal details such as gender and age stay off.
const SHOWN_BY_DEFAULT = /fakultet|faculty|department|institutt|studieprogram|programme/i;

function options(columns, selected, { allowNone }) {
  const none = allowNone ? `<option value="">(none)</option>` : '';
  return none + columns.map((c) => `<option ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('');
}

// isRemembered(answers): resolves true when this browser already keeps a
// reading of these answers; the box then starts ticked.
// onTable: when reached from the table check ("This is wrong"), goes back to it.
export function renderColumnsScreen(container, { fileName, sheets, onConfirm, onBack, onTable = null, isRemembered }) {
  let sheet = guessSheet(sheets);
  let mapping = guessColumns(sheet);
  let shown = null; // background columns to show beside each answer
  let remember = null; // the remember tick box, wired on each render
  // Design round 10 (cause K1): when the guesses are sure, the screen says
  // in one sentence what it read; Change columns opens every control here.
  // Without a person column the guess is unsure, so the controls show.
  let changing = !mapping.person;

  const field = (id, label, help, allowNone) => `<label class="pick"><span><b>${label}</b><span class="small">${help}</span></span>
    <select class="field" id="${id}">${options(sheet.columns, mapping[id], { allowNone })}</select></label>`;

  function preview() {
    const background = backgroundColumns(sheet, mapping);
    shown = (shown ?? background.filter((c) => SHOWN_BY_DEFAULT.test(c)).slice(0, 1)).filter((c) => background.includes(c));
    const answers = toAnswers(sheet, mapping, background);
    const people = new Set(answers.map((a) => a.personId)).size;
    const leftOut = sheet.dataRows - answers.length;
    const count = `${formatNumber(answers.length)} answers with text, from ${formatNumber(people)} people`;
    // Design round 42: the data's shape, open, where the person meets the
    // data (it was a fold on the method page); the bar keeps the count.
    $('#count', container).innerHTML = shapeHtml(dataShape(answers), (q) => (/^\d+$/.test(String(q)) ? `Question ${q}` : String(q))) || `<h2>${count}</h2>`;
    // Snag Q14: the count and Read the answers stay in view in a bar at
    // the bottom of the window, however long the page is.
    $('#barCount', container).innerHTML = `<b>${count}</b>`;
    $('#leftOut', container).textContent = leftOut ? `${plural(leftOut, 'row')} without an answer left out.` : '';
    if (container.dataset.background !== background.join('\n')) renderBackground(background);
    $('#preview', container).innerHTML = sheetHtml(shown);
    $('#go', container).disabled = answers.length < 2;
    remember.check(answers);
  }

  // Design round 27 (3A): what the app read, shown on the person's own
  // sheet: each column coloured by what it is used for, with a key in the
  // column names, as the table check does for survey tables. It replaced a
  // sentence naming four columns and answer cards that showed none of them.
  const roleOf = (column, shownNow) => {
    if (column === mapping.text) return ['cAnswer', 'Answer'];
    if (column === mapping.person) return ['cPerson', 'Person'];
    if (column === mapping.question) return ['cQuestion', 'Question'];
    if (shownNow.includes(column)) return ['cGroup', 'Shown with each answer (attribute)'];
    return ['cUnused', 'Not used'];
  };
  function sheetHtml(shownNow) {
    const keyed = new Map();
    for (const column of sheet.columns) {
      const [cls, role] = roleOf(column, shownNow);
      if (!keyed.has(role)) keyed.set(role, { cls, names: [] });
      keyed.get(role).names.push(column);
    }
    const ORDER = ['Answer', 'Person', 'Question', 'Shown with each answer (attribute)', 'Not used'];
    const key = [...keyed].sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(([role, { cls, names }]) => `<li><i class="${cls}"></i>${esc(role)}${cls === 'cUnused' ? '' : `: <b>${names.map(esc).join(', ')}</b>`}</li>`).join('');
    const head = sheet.columns.map((c) => `<th scope="col" class="${roleOf(c, shownNow)[0]}">${esc(c)}</th>`).join('');
    const rows = sheet.rows.slice(0, PREVIEW_ROWS).map((row) => `<tr>${sheet.columns.map((c) => `<td class="${roleOf(c, shownNow)[0]}">${esc(clip(String(row[c] ?? '').trim()))}</td>`).join('')}</tr>`).join('');
    return `<ul class="sheetKey small">${key}</ul>
      <div class="gridWrap"><table class="xl colSheet"><caption class="srOnly">The first rows of ${esc(sheet.name)}, each column marked with what it is used for</caption><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  // The tick boxes are only re-drawn when the list of columns changes, so
  // ticking one keeps focus on it.
  function renderBackground(background) {
    container.dataset.background = background.join('\n');
    $('#background', container).innerHTML = background.length
      ? background.map((c) => `<label class="toggle"><input type="checkbox" value="${esc(c)}" ${shown.includes(c) ? 'checked' : ''}> ${esc(c)}</label>`).join('')
      : '<span class="small">None found.</span>';
    for (const box of container.querySelectorAll('#background input')) {
      box.onchange = () => {
        shown = [...container.querySelectorAll('#background input:checked')].map((b) => b.value);
        preview();
      };
    }
  }

  // The first rows of the sheet, so a title row above the names can be skipped.
  const headerRowOptions = () => sheet.grid.slice(0, 10).map((cells, i) => {
    const sample = cells.map((c) => String(c ?? '').trim()).filter(Boolean).slice(0, 3).join(', ');
    return `<option value="${i}" ${i === sheet.headerRow ? 'selected' : ''}>Row ${i + 1}${sample ? `: ${esc(sample.length > 60 ? `${sample.slice(0, 60)}…` : sample)}` : ' (empty)'}</option>`;
  }).join('');

  function render() {
    delete container.dataset.background;
    container.innerHTML = `<section class="columns">
      ${titleWithHelpHtml('<h1>Check the columns</h1>')}
      <p class="lede">From <b>${esc(fileName)}</b>${sheets.length > 1 ? `, sheet <b>${esc(sheet.name)}</b>` : ''}.</p>
      <p><button class="btn" id="changeColumns" aria-expanded="${changing}" aria-controls="columnPicks">${changing ? 'Done' : 'Change columns'}</button></p>
      <div class="columnsGrid${changing ? '' : ' guessesKept'}">
        <div class="box" id="columnPicks"${changing ? '' : ' hidden'}>
          <label class="pick"><span><b>Sheet</b><span class="small">The one with one answer per row</span></span>
            <select class="field" id="sheet">${sheets.map((s) => `<option ${s === sheet ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
          <label class="pick"><span><b>Column names</b><span class="small">Rows above it are skipped</span></span>
            <select class="field" id="headerRow">${headerRowOptions()}</select></label>
          ${field('text', 'Answer text', 'What people said', false)}
          ${field('person', 'Person', 'Who answered, so similar answers come from other people', true)}
          ${field('question', 'Question', 'Lets you look at answers to other questions', true)}
          <fieldset class="pick shownColumns">
            <legend><b>Shown with each answer (attribute)</b><span class="small">Background columns, also for comparing groups</span></legend>
            <div class="checks" id="background"></div>
          </fieldset>
        </div>
        <div class="box">
          <p class="small" id="leftOut"></p>
          <div id="preview" role="region" aria-label="Your sheet"></div>
          <div id="count"></div>
        </div>
      </div>
      ${rememberChoiceHtml()}
      <div class="nav setupBar">
        <p class="barSummary" id="barCount"></p>
        <button class="btn back" id="back">← Another file</button>
        ${onTable ? '<button class="btn back" id="toTable">← Back to the table check</button>' : ''}
        <button class="btn go" id="go">Read the answers</button>
      </div>
    </section>`;
    $('#sheet', container).onchange = (e) => {
      sheet = sheets.find((s) => s.name === e.target.value);
      mapping = guessColumns(sheet);
      shown = null;
      render();
    };
    $('#headerRow', container).onchange = (e) => {
      const index = sheets.indexOf(sheet);
      sheet = sheetFromGrid(sheet.name, sheet.grid, Number(e.target.value));
      sheets[index] = sheet;
      mapping = guessColumns(sheet);
      shown = null;
      render();
      $('#headerRow', container).focus();
    };
    for (const key of ['text', 'person', 'question']) {
      $(`#${key}`, container).onchange = (e) => { mapping = { ...mapping, [key]: e.target.value }; preview(); };
    }
    $('#changeColumns', container).onclick = () => {
      changing = !changing;
      render();
      $(changing ? '#sheet' : '#changeColumns', container).focus();
    };
    fillHelp($('#screenHelp', container), $('#screenHelpBtn', container), container);
    remember = wireRememberChoice(container, isRemembered);
    $('#back', container).onclick = onBack;
    if (onTable) $('#toTable', container).onclick = onTable;
    $('#go', container).onclick = () => onConfirm({ sheet, mapping, background: backgroundColumns(sheet, mapping), shown, remembering: remember.remembering });
    preview();
  }
  render();
}
