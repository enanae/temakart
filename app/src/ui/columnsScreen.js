// Second screen: check which columns hold the answer, the person and the
// question. The guesses are filled in; most people only confirm.
import { $, esc, formatNumber } from './dom.js';
import { guessSheet, guessColumns, backgroundColumns, toAnswers } from '../file/columns.js';

const PREVIEW_ROWS = 3;

function options(columns, selected, { allowNone }) {
  const none = allowNone ? `<option value="">(none)</option>` : '';
  return none + columns.map((c) => `<option ${c === selected ? 'selected' : ''}>${esc(c)}</option>`).join('');
}

export function renderColumnsScreen(container, { fileName, sheets, onConfirm, onBack }) {
  let sheet = guessSheet(sheets);
  let mapping = guessColumns(sheet);

  const field = (id, label, help, allowNone) => `<label class="pick"><span><b>${label}</b><span class="small">${help}</span></span>
    <select class="field" id="${id}">${options(sheet.columns, mapping[id], { allowNone })}</select></label>`;

  function preview() {
    const background = backgroundColumns(sheet, mapping);
    const answers = toAnswers(sheet, mapping, background);
    $('#count', container).textContent = `${formatNumber(answers.length)} answers with text, from ${formatNumber(new Set(answers.map((a) => a.personId)).size)} people`;
    $('#background', container).textContent = background.length ? background.join(', ') : 'none found';
    $('#preview', container).innerHTML = answers.slice(0, PREVIEW_ROWS).map((a) => `<p>${esc(a.text.length > 220 ? `${a.text.slice(0, 220)}…` : a.text)}
      <small>${esc(a.personId)}${a.question ? ` · Question ${esc(a.question)}` : ''}</small></p>`).join('');
    $('#go', container).disabled = answers.length < 2;
  }

  function render() {
    container.innerHTML = `<section class="columns">
      <h1>Check the columns</h1>
      <p class="lede">From <b>${esc(fileName)}</b>. These are guesses; change any that are wrong.</p>
      <div class="columnsGrid">
        <div class="box">
          <label class="pick"><span><b>Sheet</b><span class="small">The one with one answer per row</span></span>
            <select class="field" id="sheet">${sheets.map((s) => `<option ${s === sheet ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>
          ${field('text', 'Answer text', 'What people said', false)}
          ${field('person', 'Person', 'Who answered, so similar answers come from other people', true)}
          ${field('question', 'Question', 'Lets you look at answers to other questions', true)}
          <p class="small">Background columns, for comparing groups later: <span id="background"></span></p>
        </div>
        <div class="box">
          <h2 id="count"></h2>
          <div class="list" id="preview"></div>
        </div>
      </div>
      <div class="nav">
        <button class="btn ghost" id="back">← Another file</button>
        <button class="btn" id="go">Read the answers</button>
      </div>
    </section>`;
    $('#sheet', container).onchange = (e) => {
      sheet = sheets.find((s) => s.name === e.target.value);
      mapping = guessColumns(sheet);
      render();
    };
    for (const key of ['text', 'person', 'question']) {
      $(`#${key}`, container).onchange = (e) => { mapping = { ...mapping, [key]: e.target.value }; preview(); };
    }
    $('#back', container).onclick = onBack;
    $('#go', container).onclick = () => onConfirm({ sheet, mapping, background: backgroundColumns(sheet, mapping) });
    preview();
  }
  render();
}
