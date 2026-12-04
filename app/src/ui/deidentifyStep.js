// Epic B1 and B4: the De-identify step, always step 1 of the route. It
// lists the words that may identify a student, each with the reason it was
// found and how often it is used, so the person can decide on each. All of
// it runs on this computer. Keys: J and K move, N marks not identifying, A
// adds a word of your own.
import { $, $$, esc } from './dom.js';
import { findWords, projectTexts, REASONS, KINDS } from '../core/deidentify.js';

const PAGE = 50;
const KIND_NAMES = { [KINDS.PERSON]: 'a name', [KINDS.PLACE]: 'a place or institution', [KINDS.COURSE]: 'a course code', [KINDS.DETAIL]: 'a detail' };
const uses = (row) => `${row.uses} ${row.uses === 1 ? 'use' : 'uses'}${row.students ? ` in ${row.students} ${row.students === 1 ? 'student' : 'students'}` : ', in your own text'}`;
const why = (row) => row.reasons.map((r) => REASONS[r]).join('; ');

// The words around the first use, with the word itself marked.
function contextOf(row, texts) {
  if (!row.places.length) return 'Not found yet. It is checked for again whenever this step opens.';
  const { i, start, length } = row.places[0];
  const { text, where } = texts[i];
  const from = Math.max(0, start - 50);
  const to = Math.min(text.length, start + length + 50);
  const before = (from > 0 ? '…' : '') + text.slice(from, start);
  const after = text.slice(start + length, to) + (to < text.length ? '…' : '');
  const place = where === 'answer' ? '' : ` <span class="small">(in a ${esc(where)})</span>`;
  return `${esc(before)}<mark class="deidWord">${esc(text.slice(start, start + length))}</mark>${esc(after)}${place}`;
}

function rowHtml(row, texts, checked) {
  const state = checked ? 'checked: not identifying' : 'not checked';
  return `<li class="deidRow${checked ? ' done' : ''}" tabindex="0" data-focus="deid-${esc(row.key)}" data-key="${esc(row.key)}"
      aria-label="${esc(row.word)}, ${KIND_NAMES[row.kind]}: ${esc(why(row))}. ${esc(uses(row))}. ${state}.">
    <div class="deidHead" aria-hidden="true"><b>${esc(row.word)}</b><span class="small">${esc(why(row))}</span><span class="small">${esc(uses(row))}</span></div>
    <p class="small deidContext" aria-hidden="true">${contextOf(row, texts)}</p>
    <div class="nav">${checked
      ? `<span class="small"><b>Not identifying</b></span><button class="btn small back" data-undo="${esc(row.key)}" data-focus="undo-${esc(row.key)}">Undo</button>`
      : `<button class="btn small decide" data-not="${esc(row.key)}" data-focus="not-${esc(row.key)}">Not identifying <kbd>N</kbd></button>
         <span class="small">Replacing it with a placeholder, such as [person 1], comes in the next update.</span>`}</div>
  </li>`;
}

export function renderDeidentifyStep(body, ws) {
  const { project } = ws;
  const texts = projectTexts(project, ws.corpus.units);
  const rows = findWords(texts, project.deid.own);
  const checked = rows.filter((r) => project.deid.isChecked(r.key)).length;
  ws.deidShown = Math.max(ws.deidShown ?? PAGE, PAGE);
  const shown = rows.slice(0, ws.deidShown);
  body.innerHTML = `<div class="box deidStep">
    <h2>De-identify</h2>
    <p class="small" id="deidHelp">Words that may identify a student, found on this computer by simple rules: names on a list of first names, places, universities and colleges, course codes, and capital letters in the middle of a sentence. It looks at the answers and at your own text: memos, code names, definitions and what separates your categories. The rules can miss things, such as “the only Sámi student in my class”, so add those yourself. The original file always keeps the real words, so the result is pseudonymised, not anonymised.</p>
    <p class="deidProgress" role="status"><b>${checked} of ${rows.length} checked</b></p>
    <form class="deidAdd" id="deidAddForm">
      <label for="deidAdd" class="small">Add a word or phrase to check <kbd>A</kbd></label>
      <input class="field" id="deidAdd" data-focus="deidAdd" autocomplete="off">
      <button class="btn small make" data-focus="deidAddYes">Add</button>
      <span class="small" id="deidAddError" role="alert"></span>
    </form>
    ${rows.length ? `<ol class="deidList" aria-label="Words to check" aria-describedby="deidHelp">${shown.map((row) => rowHtml(row, texts, project.deid.isChecked(row.key))).join('')}</ol>` : '<p>No words found by the rules. Add any the rules miss above.</p>'}
    ${rows.length > shown.length ? `<button class="btn small show" id="deidMore" data-focus="deidMore">Show ${Math.min(PAGE, rows.length - shown.length)} more of ${rows.length - shown.length}</button>` : ''}
    <p class="small">Keys: <kbd>J</kbd> and <kbd>K</kbd> move through the words, <kbd>N</kbd> marks one as not identifying, <kbd>A</kbd> adds a word.</p>
  </div>`;
  wire(body, ws, rows);
}

function wire(body, ws, rows) {
  const { project } = ws;
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const listed = () => $$('.deidRow', body);
  // After a choice, focus moves to the next word not yet checked.
  const nextAfter = (key) => {
    const keys = rows.map((r) => r.key);
    const from = keys.indexOf(key);
    const next = [...keys.slice(from + 1), ...keys.slice(0, from)].find((k) => !project.deid.isChecked(k));
    return next ? `deid-${next}` : `deid-${key}`;
  };
  const markNot = (key) => {
    project.markNotIdentifying(byKey.get(key));
    ws.say(`${byKey.get(key).word}: not identifying.`);
    ws.focusNext(nextAfter(key));
    ws.changed();
  };
  for (const button of $$('[data-not]', body)) button.onclick = () => markNot(button.dataset.not);
  for (const button of $$('[data-undo]', body)) {
    button.onclick = () => {
      project.unmarkNotIdentifying(button.dataset.undo);
      ws.focusNext(`deid-${button.dataset.undo}`);
      ws.changed();
    };
  }
  $('#deidMore', body)?.addEventListener('click', () => {
    ws.focusNext(`deid-${rows[ws.deidShown]?.key}`);
    ws.deidShown += PAGE;
    ws.changed();
  });
  $('#deidAddForm', body).onsubmit = (event) => {
    event.preventDefault();
    const field = $('#deidAdd', body);
    try { project.addWordToCheck(field.value); } catch (error) {
      $('#deidAddError', body).textContent = error.message;
      field.focus();
      return;
    }
    ws.say('Added. It is checked for in every answer and in your own text.');
    ws.focusNext('deidAdd');
    ws.changed();
  };

  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const items = listed();
    const at = items.indexOf(document.activeElement.closest('.deidRow'));
    if (key === 'j' || key === 'k') {
      event.preventDefault();
      const to = key === 'j' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
      items[at < 0 ? 0 : to]?.focus();
    } else if (key === 'n' && at >= 0) {
      event.preventDefault();
      const rowKey = items[at].dataset.key;
      if (!project.deid.isChecked(rowKey)) markNot(rowKey);
    } else if (key === 'a') {
      event.preventDefault();
      $('#deidAdd', body).focus();
    }
  };
}
