// Second screen: check which columns hold the answer, the person and the
// question. The guesses are filled in; most people only confirm.
import { $, esc, formatNumber } from './dom.js';
import { guessSheet, guessColumns, backgroundColumns, toAnswers } from '../file/columns.js';
import { sheetFromGrid } from '../file/grid.js';
import { plural } from './plural.js';

const PREVIEW_ROWS = 3;
// Shown beside each answer unless the person changes it: the group people
// most often compare. Personal details such as gender and age stay off.
const SHOWN_BY_DEFAULT = /fakultet|faculty|department|institutt|studieprogram|programme/i;

function options(columns, selected, { allowNone }) {
  const none = allowNone ? `<option value="">(none)</option>` : '';
  return none + columns.map((c) => `<option ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('');
}

// The "Remember" choice (Ane, 2026-12-03: opt-in, asked each time). The
// words must stay exactly true: what is kept, where, and how to undo it.
const REMEMBER_HELP = 'Next time you open this file in this browser, it opens in seconds instead of being read again. '
  + 'What is kept is the list of numbers the model makes for each paragraph, not the text. The numbers are made from the text, so leave this off on a shared computer.';
const REMEMBERED_NOTE = ' This file is remembered from last time; untick to forget it.';

// isRemembered(answers): resolves true when this browser already keeps a
// reading of these answers; the box then starts ticked.
export function renderColumnsScreen(container, { fileName, sheets, onConfirm, onBack, isRemembered }) {
  let sheet = guessSheet(sheets);
  let mapping = guessColumns(sheet);
  let shown = null; // background columns to show beside each answer
  let rememberTouched = false; // once the person ticks or unticks, keep their choice

  async function showRemembered(answers) {
    const known = await isRemembered(answers);
    const box = $('#remember', container);
    if (!box) return;
    if (!rememberTouched) box.checked = known;
    $('#rememberNote', container).textContent = REMEMBER_HELP + (known ? REMEMBERED_NOTE : '');
  }

  const field = (id, label, help, allowNone) => `<label class="pick"><span><b>${label}</b><span class="small">${help}</span></span>
    <select class="field" id="${id}">${options(sheet.columns, mapping[id], { allowNone })}</select></label>`;

  function preview() {
    const background = backgroundColumns(sheet, mapping);
    shown = (shown ?? background.filter((c) => SHOWN_BY_DEFAULT.test(c)).slice(0, 1)).filter((c) => background.includes(c));
    const answers = toAnswers(sheet, mapping, background);
    const people = new Set(answers.map((a) => a.personId)).size;
    const leftOut = sheet.dataRows - answers.length;
    $('#count', container).textContent = `${formatNumber(answers.length)} answers with text, from ${formatNumber(people)} people`;
    $('#leftOut', container).textContent = leftOut ? `${plural(leftOut, 'row')} without an answer left out.` : '';
    if (container.dataset.background !== background.join('\n')) renderBackground(background);
    $('#preview', container).innerHTML = answers.slice(0, PREVIEW_ROWS).map((a) => `<p>${esc(a.text.length > 220 ? `${a.text.slice(0, 220)}…` : a.text)}
      <small>${[esc(a.personId), a.question ? `Question ${esc(a.question)}` : '', ...shown.map((c) => esc(a.background[c]))].filter(Boolean).join(' · ')}</small></p>`).join('');
    $('#go', container).disabled = answers.length < 2;
    showRemembered(answers);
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
      <h1>Check the columns</h1>
      <p class="lede">From <b>${esc(fileName)}</b>. These are guesses; change any that are wrong.</p>
      <div class="columnsGrid">
        <div class="box">
          <label class="pick"><span><b>Sheet</b><span class="small">The one with one answer per row</span></span>
            <select class="field" id="sheet">${sheets.map((s) => `<option ${s === sheet ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
          <label class="pick"><span><b>Column names</b><span class="small">The row that names the columns. Rows above it are skipped.</span></span>
            <select class="field" id="headerRow">${headerRowOptions()}</select></label>
          ${field('text', 'Answer text', 'What people said', false)}
          ${field('person', 'Person', 'Who answered, so similar answers come from other people', true)}
          ${field('question', 'Question', 'Lets you look at answers to other questions', true)}
          <fieldset class="pick shownColumns">
            <legend><b>Show beside each answer</b><span class="small">Background columns, for comparing groups later. Tick the ones you want to see while you read.</span></legend>
            <div class="checks" id="background"></div>
          </fieldset>
        </div>
        <div class="box">
          <h2 id="count"></h2>
          <p class="small" id="leftOut"></p>
          <div class="list" id="preview"></div>
        </div>
      </div>
      <label class="toggle remember"><input type="checkbox" id="remember" aria-describedby="rememberNote"><span><b>Remember the similar answers on this computer</b>
        <span class="small" id="rememberNote">${REMEMBER_HELP}</span></span></label>
      <div class="nav">
        <button class="btn ghost" id="back">← Another file</button>
        <button class="btn" id="go">Read the answers</button>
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
    $('#remember', container).onchange = () => { rememberTouched = true; };
    $('#back', container).onclick = onBack;
    $('#go', container).onclick = () => onConfirm({ sheet, mapping, background: backgroundColumns(sheet, mapping), shown, remembering: $('#remember', container).checked });
    preview();
  }
  render();
}
