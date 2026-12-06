// Epic B1 and B4: the De-identify step, always step 1 of the route. It
// lists the words that may identify a student, each with the reason it was
// found and how often it is used, so the person can decide on each. All of
// it runs on this computer. Keys: J and K move, R replaces with a
// placeholder, N marks not identifying, A adds a word of your own.
import { $, $$, esc } from './dom.js';
import { findWords, projectTexts, REASONS, KINDS } from '../core/deidentify.js';

const PAGE = 50;
const KIND_NAMES = { [KINDS.PERSON]: 'a name', [KINDS.PLACE]: 'a place or institution', [KINDS.COURSE]: 'a course code', [KINDS.DETAIL]: 'a detail' };
const uses = (row) => `${row.uses} ${row.uses === 1 ? 'use' : 'uses'}${row.students ? ` in ${row.students} ${row.students === 1 ? 'student' : 'students'}` : ', in your own text'}`;
const why = (row) => row.reasons.map((r) => REASONS[r]).join('; ');

// The words around one use, with the word itself marked, or shown as its
// placeholder when it is replaced there.
function contextAt(texts, { i, start, length }, shownWord) {
  const { text, where } = texts[i];
  const from = Math.max(0, start - 50);
  const to = Math.min(text.length, start + length + 50);
  const before = (from > 0 ? '…' : '') + text.slice(from, start);
  const after = text.slice(start + length, to) + (to < text.length ? '…' : '');
  const place = where === 'answer' ? '' : ` <span class="small">(in a ${esc(where)})</span>`;
  return `${esc(before)}${shownWord(text.slice(start, start + length))}${esc(after)}${place}`;
}

const markedWord = (word) => `<mark class="deidWord">${esc(word)}</mark>`;
const tag = (label) => `<span class="placeholder">${esc(label)}</span>`;

// The words around the first use.
function contextOf(row, texts, deid) {
  if (!row.places.length) return 'Not found yet. It is checked for again whenever this step opens.';
  const use = row.places[0];
  const replaced = deid.isReplaced(row.key) && !deid.isByUse(row.key);
  return contextAt(texts, use, replaced ? () => tag(deid.labelFor(row.key, texts[use.i].personId)) : markedWord);
}

// Use by use: each use in the answers with its own Replace and Keep.
function usesHtml(row, texts, deid) {
  const key = esc(row.key);
  const { byUse } = deid.replaced[row.key];
  const uses = deid.usesOf(row.key, texts);
  const decided = uses.filter((u) => byUse[u.useId]).length;
  const items = uses.map((use) => {
    const choice = byUse[use.useId];
    const label = deid.labelFor(row.key, texts[use.i].personId);
    const word = choice === 'replace' ? () => tag(label) : markedWord;
    const state = { replace: `Replaced with ${label}`, keep: 'Kept as written' }[choice] ?? 'Not decided';
    const id = esc(use.useId);
    return `<li class="deidUse${choice ? ' done' : ''}"><p class="small deidContext">${contextAt(texts, use, word)}</p>
      <div class="nav"><span class="small"><b>${esc(state)}</b></span>
        <button class="btn small decide" data-use="${id}" data-word="${key}" data-choice="replace" data-focus="use-replace-${id}" aria-pressed="${choice === 'replace'}">Replace here</button>
        <button class="btn small decide" data-use="${id}" data-word="${key}" data-choice="keep" data-focus="use-keep-${id}" aria-pressed="${choice === 'keep'}">Keep here</button></div></li>`;
  }).join('');
  return `<p class="small"><b>${decided} of ${uses.length} uses decided.</b> Uses in your own text are always replaced.</p>
    <ol class="deidUses" aria-label="Uses of this word">${items}</ol>
    <button class="btn small back" data-unreplace="${key}" data-focus="unreplace-${key}">Undo all</button>`;
}

// What a row says once it is decided, and its buttons.
function decidedHtml(row, texts, deid, labelOpen) {
  const key = esc(row.key);
  if (deid.isByUse(row.key)) return usesHtml(row, texts, deid);
  if (!deid.isReplaced(row.key)) {
    return `<span class="small"><b>Not identifying</b></span><button class="btn small back" data-undo="${key}" data-focus="undo-${key}">Undo</button>`;
  }
  const labels = deid.labelsOf(row.key);
  const shown = labels.length > 3 ? `${labels.slice(0, 2).join(', ')} … ${labels.at(-1)}` : labels.join(', ');
  const numbered = labels.length > 1 ? ', numbered within each student’s answers' : '';
  const own = deid.replaced[row.key].label;
  // Round 4, R7: a settled word keeps one line; its own-label field opens
  // on a press, so the list gets shorter as words are settled.
  const open = labelOpen === row.key;
  return `<span class="small"><b>Replaced with ${esc(shown)}</b>${numbered}</span>
    <button class="btn small back" data-unreplace="${key}" data-focus="unreplace-${key}">Undo</button>
    ${open ? '' : `<button class="btn small show" data-label-open="${key}" data-focus="labelOpen-${key}" aria-expanded="false">${own ? 'Change your own label' : 'Your own label'}</button>`}
    ${open ? labelFormHtml(key, own) : ''}`;
}

function labelFormHtml(key, own) {
  return `<form class="relabel" data-relabel="${key}">
      <label class="small" for="label-${key}">Your own label, such as “a lecturer”</label>
      <input class="field" id="label-${key}" data-focus="label-${key}" value="${esc(own ?? '')}" autocomplete="off">
      <button class="btn small make" data-focus="labelYes-${key}">Use label</button>
      ${own ? `<button type="button" class="btn small back" data-unlabel="${key}" data-focus="unlabel-${key}">Back to numbers</button>` : ''}
      <span class="small" role="alert" id="labelError-${key}"></span>
    </form>`;
}

function stateOf(row, deid) {
  if (deid.isByUse(row.key)) return deid.isChecked(row.key) ? 'decided use by use' : 'being decided use by use';
  if (deid.isReplaced(row.key)) return `replaced with ${deid.labelsOf(row.key).join(', ')}`;
  return deid.isChecked(row.key) ? 'checked: not identifying' : 'not checked';
}

function rowHtml(row, texts, deid, labelOpen) {
  const checked = deid.isChecked(row.key);
  const key = esc(row.key);
  return `<li class="deidRow${checked ? ' done' : ''}" tabindex="0" data-focus="deid-${key}" data-key="${key}" aria-describedby="ctx-${key}"
      aria-label="${esc(row.word)}, ${KIND_NAMES[row.kind]}: ${esc(why(row))}. ${esc(uses(row))}. ${esc(stateOf(row, deid))}.">
    <div class="deidHead" aria-hidden="true"><b>${esc(row.word)}</b><span class="small">${esc(why(row))}</span><span class="small">${esc(uses(row))}</span></div>
    <p class="small deidContext" id="ctx-${key}" aria-hidden="true">${contextOf(row, texts, deid)}</p>
    <div class="nav">${checked || deid.isByUse(row.key)
      ? decidedHtml(row, texts, deid, labelOpen)
      : `<button class="btn small decide" data-replace="${key}" data-focus="replace-${key}">Replace all <kbd>R</kbd></button>
         <button class="btn small decide" data-not="${key}" data-focus="not-${key}">Not identifying <kbd>N</kbd></button>
         ${row.uses > 1 ? `<button class="btn small show" data-by-use="${key}" data-focus="byUse-${key}">Decide use by use</button>` : ''}`}</div>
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
    <h2 class="toolHead">De-identify</h2>
    <p class="small" id="deidHelp">Words that may identify a student, found on this computer by simple rules. The original file always keeps the real words, so the result is pseudonymised, not anonymised.
      <button class="btn small show" id="deidHow" data-focus="deidHow" aria-expanded="${Boolean(ws.deidHowOpen)}" aria-controls="deidHowText">How the words are found</button></p>
    <p class="small" id="deidHowText"${ws.deidHowOpen ? '' : ' hidden'}>The rules look for names on a list of first names, places, universities and colleges, course codes, and capital letters in the middle of a sentence. They look at the answers and at your own text: memos, code names, definitions and what separates your categories. The rules can miss things, such as “the only Sámi student in my class”, so add those yourself, here or by selecting the words in any answer while you read and choosing Hide this detail.</p>
    <p class="deidProgress" role="status"><b>${checked} of ${rows.length} checked</b>${rows.length && checked === rows.length ? ' · Every word found is settled. Add any the rules missed, or go on to the next step.' : ''}</p>
    <form class="deidAdd" id="deidAddForm">
      <label for="deidAdd" class="small">Add a word or phrase to check <kbd>A</kbd></label>
      <input class="field" id="deidAdd" data-focus="deidAdd" autocomplete="off">
      <button class="btn small make" data-focus="deidAddYes">Add</button>
      <span class="small" id="deidAddError" role="alert"></span>
    </form>
    ${rows.length ? `<ol class="deidList" aria-label="Words to check">${shown.map((row) => rowHtml(row, texts, project.deid, ws.deidLabelOpen)).join('')}</ol>` : '<p>No words found by the rules. Add any the rules miss above.</p>'}
    ${rows.length > shown.length ? `<button class="btn small show" id="deidMore" data-focus="deidMore">Show ${Math.min(PAGE, rows.length - shown.length)} more of ${rows.length - shown.length}</button>` : ''}
    <p class="small">Replace all shows a placeholder, such as [person 1], wherever the word is used in the project and in every export. It is numbered within each student’s answers, so the same word keeps the same label in one student’s answers. The original file keeps the word, and similar answers are still found from the original words.</p>
    <p class="small keyLine">Keys: <kbd>J</kbd> and <kbd>K</kbd> move through the words, <kbd>R</kbd> replaces one with a placeholder, <kbd>N</kbd> marks one as not identifying, <kbd>A</kbd> adds a word.</p>
  </div>`;
  wire(body, ws, rows, texts);
}

function wire(body, ws, rows, texts) {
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
  const replace = (key) => {
    project.replaceWord(byKey.get(key), texts);
    ws.say(`${byKey.get(key).word}: replaced with ${project.deid.labelsOf(key)[0]}.`);
    ws.focusNext(nextAfter(key));
    ws.changed();
  };
  for (const button of $$('[data-not]', body)) button.onclick = () => markNot(button.dataset.not);
  for (const button of $$('[data-replace]', body)) button.onclick = () => replace(button.dataset.replace);
  for (const button of $$('[data-by-use]', body)) {
    button.onclick = () => {
      const key = button.dataset.byUse;
      project.replaceWordByUse(byKey.get(key), texts);
      ws.focusNext(`deid-${key}`);
      ws.changed();
    };
  }
  for (const button of $$('[data-use]', body)) {
    button.onclick = () => {
      const { use, word, choice } = button.dataset;
      project.decideUse(word, use, choice, texts);
      ws.say(choice === 'replace' ? 'Replaced here.' : 'Kept here.');
      const next = $$('[data-use]', body).map((b) => b.dataset.use).find((id) => id !== use && !project.deid.replaced[word].byUse[id]);
      ws.focusNext(project.deid.isChecked(word) ? nextAfter(word) : `use-replace-${next ?? use}`);
      ws.changed();
    };
  }
  for (const button of $$('[data-unreplace]', body)) {
    button.onclick = () => {
      project.unreplaceWord(button.dataset.unreplace);
      ws.say(`${byKey.get(button.dataset.unreplace).word} shows again.`);
      ws.focusNext(`deid-${button.dataset.unreplace}`);
      ws.changed();
    };
  }
  for (const form of $$('[data-relabel]', body)) {
    const key = form.dataset.relabel;
    form.onsubmit = (event) => {
      event.preventDefault();
      const field = $(`#label-${CSS.escape(key)}`, form);
      try {
        ws.say(`Now shows as ${project.relabelWord(key, field.value)}.`);
      } catch (error) {
        $(`#labelError-${CSS.escape(key)}`, form).textContent = error.message;
        field.focus();
        return;
      }
      ws.deidLabelOpen = null;
      ws.focusNext(`labelOpen-${key}`);
      ws.changed();
    };
    const back = $('[data-unlabel]', form);
    if (back) {
      back.onclick = () => {
        project.unlabelWord(key);
        ws.deidLabelOpen = null;
        ws.focusNext(`labelOpen-${key}`);
        ws.changed();
      };
    }
  }
  for (const button of $$('[data-label-open]', body)) {
    button.onclick = () => {
      ws.deidLabelOpen = button.dataset.labelOpen;
      ws.focusNext(`label-${button.dataset.labelOpen}`);
      ws.render();
    };
  }
  for (const button of $$('[data-undo]', body)) {
    button.onclick = () => {
      project.unmarkNotIdentifying(button.dataset.undo);
      ws.focusNext(`deid-${button.dataset.undo}`);
      ws.changed();
    };
  }
  $('#deidHow', body).onclick = () => {
    ws.deidHowOpen = !ws.deidHowOpen;
    ws.focusNext('deidHow');
    ws.changed();
  };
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
    } else if ((key === 'n' || key === 'r') && at >= 0) {
      event.preventDefault();
      const rowKey = items[at].dataset.key;
      if (project.deid.isChecked(rowKey)) return;
      if (key === 'n') markNot(rowKey);
      else replace(rowKey);
    } else if (key === 'a') {
      event.preventDefault();
      $('#deidAdd', body).focus();
    }
  };
}
