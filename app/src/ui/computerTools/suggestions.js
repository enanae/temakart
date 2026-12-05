// Epic H8 and H9: "Make a code from this". The person names a code; the
// answers of the cluster or topic are then suggestions, one by one, to give
// the code or to say "not this". Nothing is coded without a press. The code
// card says where the code started, and the audit trail says how many were
// accepted and rejected. For paragraphs, the code goes on the paragraph's
// answer, since codes belong to whole answers.
import { $, $$, esc } from '../dom.js';
import { plural } from '../plural.js';
import { startCodeFrom, noteSuggestionsDecided } from '../../core/computerTools.js';

const MORE = 20;

// Select, then act (round 4, cause "per-row actions"; walk of 5 Dec, T4):
// each row of a cluster or topic table has a radio, and one button under
// the table makes a code from the row chosen.
export const pickCellHtml = (name, k, label, picked) => `<label class="ctPick"><input type="radio" name="${name}" value="${k}" data-focus="${name}-${k}"${picked === k ? ' checked' : ''}> ${esc(label)}</label>`;

const makeLabel = (noun, picked) => (picked === null ? `Make a code from the chosen ${noun}` : `Make a code from ${noun} ${picked + 1}`);

export function makeFromPickedHtml(id, noun, picked) {
  return `<div class="nav"><button class="btn make" id="${id}" data-focus="${id}"${picked === null ? ' disabled' : ''}>${makeLabel(noun, picked)}</button>
    <span class="small" id="${id}Help">${picked === null ? `Choose a ${noun} in the table first.` : ''}</span></div>`;
}

// Choosing a row only changes the button, so the map is not drawn again.
// A press anywhere in a row chooses it.
export function wirePick(box, { name, button, noun, visit, onMake }) {
  const make = $(`#${button}`, box);
  if (!make) return;
  const choose = (k) => {
    visit.picked = k;
    make.disabled = false;
    make.textContent = makeLabel(noun, k);
    $(`#${button}Help`, box).textContent = '';
  };
  for (const radio of $$(`input[name="${name}"]`, box)) {
    radio.onchange = () => choose(Number(radio.value));
    const row = radio.closest('tr');
    if (row) row.onclick = (event) => { if (!event.target.closest('label, button, a')) { radio.checked = true; choose(Number(radio.value)); } };
  }
  make.onclick = () => { if (visit.picked !== null) onMake(visit.picked); };
}

// deciding: { k, code, decided: Map(index -> 'yes' | 'no'), shown, origin,
// indexes }; what: from items.js.
export function suggestionsHtml(deciding, what) {
  const { code, origin } = deciding;
  const indexes = deciding.indexes ?? deciding.run.groups[deciding.k].indexes;
  const head = `<h3>Make a code from this</h3><p class="small">From ${esc(origin)}. The computer does not name it, and nothing is coded until you press.</p>`;
  if (!code) {
    return `<section class="ctDecide" aria-label="Make a code from this">${head}
      <div class="ctRow"><label for="ctCodeName" class="srOnly">Name of the code</label>
        <input id="ctCodeName" class="field" placeholder="Name of the code, in your words" data-focus="ctCodeName" autocomplete="off">
        <button class="btn make" id="ctCodeStart" data-focus="ctCodeStart">Start the code</button>
        <button class="btn" id="ctCodeCancel">Not now</button></div>
      <p class="small warn" id="ctCodeError" role="alert"></p></section>`;
  }
  const yes = [...deciding.decided.values()].filter((d) => d === 'yes').length;
  const no = deciding.decided.size - yes;
  const rows = indexes.slice(0, deciding.shown).map((i) => {
    const d = deciding.decided.get(i);
    const acts = d
      ? `<span class="small">${d === 'yes' ? `Has “${esc(code)}”` : 'Not this'}</span> <button class="btn small" data-undo="${i}" data-focus="undo-${i}">Undo</button>`
      : `<button class="btn small make" data-yes="${i}" data-focus="yes-${i}">Give it the code</button><button class="btn small" data-no="${i}" data-focus="no-${i}">Not this</button>`;
    return `<li class="ctSuggestion${d ? ' done' : ''}"><span class="t">${esc(what.items[i].text)}</span><span class="small">${esc(what.meta(i))}</span><span class="nav">${acts}</span></li>`;
  }).join('');
  const more = indexes.length > deciding.shown ? `<button class="btn small show" id="ctMore" data-focus="ctMore">Show ${Math.min(MORE, indexes.length - deciding.shown)} more of ${indexes.length}</button>` : '';
  return `<section class="ctDecide" aria-label="Make a code from this">${head}
    <p><b>“${esc(code)}”</b>: ${plural(yes, what.unit)} given the code, ${no} not this, ${indexes.length - yes - no} still to decide.</p>
    <ol class="ctSuggestions">${rows}</ol>
    <div class="nav">${more}<button class="btn go" id="ctCodeDone" data-focus="ctCodeDone">Done</button></div></section>`;
}

export function wireSuggestions(box, { project, visit, what, onChange, redraw }) {
  const deciding = visit.deciding;
  const keep = (focus) => { onChange(); redraw(focus); };
  const start = $('#ctCodeStart', box);
  if (start) {
    const name = $('#ctCodeName', box);
    const go = () => {
      try {
        deciding.code = startCodeFrom(project, name.value, deciding.origin);
        keep(null);
        const first = box.ownerDocument.querySelector('[data-yes]');
        first?.focus();
      } catch (error) {
        $('#ctCodeError', box).textContent = error.message;
      }
    };
    start.onclick = go;
    // preventDefault: the Enter must not also press the button that gets focus.
    name.onkeydown = (event) => {
      if (event.key === 'Enter') { event.preventDefault(); go(); }
      if (event.key === 'Escape') { event.preventDefault(); visit.deciding = null; redraw('ctRun'); }
    };
    $('#ctCodeCancel', box).onclick = () => { visit.deciding = null; redraw('ctRun'); };
    return;
  }
  const answerOf = (i) => what.items[i].answerId;
  for (const b of $$('[data-yes]', box)) {
    b.onclick = () => {
      const i = Number(b.dataset.yes);
      project.codeAnswer(answerOf(i), deciding.code);
      deciding.decided.set(i, 'yes');
      keep(nextFocus(box, b));
    };
  }
  for (const b of $$('[data-no]', box)) b.onclick = () => { deciding.decided.set(Number(b.dataset.no), 'no'); keep(nextFocus(box, b)); };
  for (const b of $$('[data-undo]', box)) {
    b.onclick = () => {
      const i = Number(b.dataset.undo);
      const sameAnswerStillYes = [...deciding.decided].some(([j, d]) => j !== i && d === 'yes' && answerOf(j) === answerOf(i));
      if (deciding.decided.get(i) === 'yes' && !sameAnswerStillYes) project.uncodeAnswer(answerOf(i), deciding.code);
      deciding.decided.delete(i);
      keep(`yes-${i}`);
    };
  }
  const more = $('#ctMore', box);
  if (more) more.onclick = () => { deciding.shown += MORE; redraw(`yes-${(deciding.indexes ?? deciding.run.groups[deciding.k].indexes)[deciding.shown - MORE]}`); };
  $('#ctCodeDone', box).onclick = () => {
    const yes = [...deciding.decided.values()].filter((d) => d === 'yes').length;
    noteSuggestionsDecided(project.history, deciding.code, yes, deciding.decided.size - yes);
    visit.deciding = null;
    keep('ctRun');
  };
}

// The next row's first button, so the hand stays on the keyboard.
function nextFocus(box, button) {
  const rows = $$('.ctSuggestion', box);
  const at = rows.indexOf(button.closest('.ctSuggestion'));
  const next = rows.slice(at + 1).find((r) => r.querySelector('[data-yes]'));
  return next ? next.querySelector('[data-yes]').dataset.focus : 'ctCodeDone';
}
