// Epic B1 and B4: the De-identify step, always step 1 of the route. It
// lists the words that may identify a student, each with the reason it was
// found and how often it is used. All of it runs on this computer.
// Design round 10 (cause K3): the words come in groups by the rule that
// found them (first names, places and institutions, course codes, words
// you added, other capitalised words), because that is how a person
// judges them: "first names here are friends and teachers". Each group is
// one decision; "Decide one by one" opens the group's words, each with its
// own choices as before.
// Keys: J and K move, R replaces with a placeholder, N marks not
// identifying (for a group or one word), A adds a word of your own.
import { $, $$, esc } from './dom.js';
import { keepTyped, usesTyped } from './typedFields.js';
import { projectTexts, REASONS, KINDS } from '../core/deidentify.js';
import { foundWords } from './shownText.js';

const PAGE = 50;
// The groups, in the order shown; a word goes in the first that fits.
const GROUPS = Object.freeze([
  { id: 'name', title: 'First names', fits: (r) => r.reasons.includes('name') },
  { id: 'place', title: 'Places and institutions', fits: (r) => r.reasons.includes('place') || r.reasons.includes('institution') },
  { id: 'course', title: 'Course codes', fits: (r) => r.reasons.includes('course') },
  { id: 'only', title: 'Words that say someone was the only one', fits: (r) => r.reasons.includes('only') },
  { id: 'own', title: 'Words and phrases you added', fits: (r) => r.reasons.includes('own') },
  { id: 'capital', title: 'Other capitalised words', fits: () => true },
]);

export function groupRows(rows) {
  const groups = GROUPS.map((g) => ({ ...g, rows: [] }));
  for (const row of rows) groups.find((g) => g.fits(row)).rows.push(row);
  return groups.filter((g) => g.rows.length);
}

const wordList = (rows) => rows.map((r) => esc(r.word)).join(', ');
const useCount = (rows) => rows.reduce((n, r) => n + r.uses, 0);
const KIND_NAMES = { [KINDS.PERSON]: 'a name', [KINDS.PLACE]: 'a place or institution', [KINDS.COURSE]: 'a course code', [KINDS.DETAIL]: 'a detail' };
const uses = (row) => `found ${row.uses} ${row.uses === 1 ? 'time' : 'times'}${row.students ? ` in ${row.students} ${row.students === 1 ? 'student' : 'students'}` : ', in your own text'}`;
const why = (row) => row.reasons.map((r) => REASONS[r]).join('; ');

// Plan 5, week 4 (three method teachers): which details usually need
// replacing, after Sikt, the Norwegian agency for research data (Personvern-
// ordbok, "pseudonymised" and "indirectly identifiable"; What is personal
// data?). It says which of them the rules look for and which they do not.
const USUAL_HTML = `<section class="deidUsual small" aria-labelledby="deidUsual"><h3 id="deidUsual">Look for these yourself</h3>
    <ul><li>exact age</li><li>workplace, municipality</li><li>details that together point to one person</li></ul></section>`;
const USUAL_HELP = `<p data-help="What usually needs replacing">The rules look for names, places, institutions, course codes and a few ways to say that someone was the only one. Replace an exact age with an age range, and a workplace or a municipality with the part of the country. Details can also point to one person together, such as gender, age, nationality and workplace. The answers are still personal data after this. Source: Sikt, <a href="https://sikt.no/personvernordbok" target="_blank" rel="noopener">Personvernordbok</a> (in Norwegian).</p>`;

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
  if (replaced) return contextAt(texts, use, () => tag(deid.labelFor(row.key, texts[use.i].personId)));
  const asIs = contextAt(texts, use, markedWord);
  const label = row.kind ? deid.previewLabel(row, texts[use.i].personId) : '';
  return label ? withPreview(asIs, contextAt(texts, use, () => tag(label))) : asIs;
}

// Design round 42: pointing at or focusing Replace shows, in this example,
// the placeholder the word would become (styles.css .deidSwap). Both
// versions sit in one grid cell, so the line is as tall as the taller one
// and swapping them never moves the buttons below: a move would slide
// Replace out from under the pointer and the swap would flicker (8 Dec).
function withPreview(asIs, preview) {
  return `<span class="deidSwap"><span class="deidAsIs">${asIs}</span><span class="deidAsPreview" aria-hidden="true">${preview}</span></span>`;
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
      <input class="field" id="label-${key}" data-focus="label-${key}" ${keepTyped()} value="${esc(own ?? '')}" autocomplete="off">
      <button class="btn small make" data-focus="labelYes-${key}">Use label</button>
      ${own ? `<button type="button" class="btn small back" ${usesTyped(`label-${key}`)} data-unlabel="${key}" data-focus="unlabel-${key}">Back to the numbered placeholder</button>` : ''}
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
      : `<button class="btn small decide" data-replace="${key}" data-focus="replace-${key}">Replace with a placeholder <kbd>R</kbd></button>
         <button class="btn small" data-not="${key}" data-focus="not-${key}">Not identifying <kbd>N</kbd></button>
         ${row.uses > 1 ? `<button class="btn small show" data-by-use="${key}" data-focus="byUse-${key}">Decide use by use</button>` : ''}`}</div>
  </li>`;
}

// One group: what found its words, the words, one example, and one
// decision for the words not yet checked.
function groupHtml(group, texts, ws) {
  const { deid } = ws.project;
  const open = ws.deidOpen.has(group.id);
  const left = group.rows.filter((r) => !deid.isChecked(r.key));
  const replaced = group.rows.filter((r) => deid.isReplaced(r.key)).length;
  const kept = group.rows.filter((r) => deid.notIdentifying[r.key]).length;
  const id = esc(group.id);
  const reason = group.id === 'place' ? `${REASONS.place}, or ${REASONS.institution}` : REASONS[group.id];
  const example = left[0] ?? group.rows[0];
  const settled = [replaced ? `${replaced} replaced` : '', kept ? `${kept} not identifying` : ''].filter(Boolean).join(', ');
  // A settled group lists the same words as before, so the line keeps its
  // height; what was decided shows beside Undo, in the row of buttons.
  const words = left.length && left.length < group.rows.length ? `To check: ${wordList(left)}. Settled: ${settled}.` : wordList(group.rows);
  // Stillness (8 Dec): a settled group keeps its height and its row of
  // buttons, so the next group does not slide up under the pointer; Undo
  // stands where the decision was pressed.
  const buttons = left.length
    ? `<button class="btn small decide" data-group-replace="${id}" data-focus="groupReplace-${id}">Replace ${left.length === 1 ? 'it' : `all ${left.length}`} with placeholders <kbd>R</kbd></button>
       <button class="btn small" data-group-not="${id}" data-focus="groupNot-${id}">Not identifying <kbd>N</kbd></button>`
    : `<button class="btn small back" data-group-undo="${id}" data-focus="groupUndo-${id}">Undo</button><span class="small doneMark">${settled}</span>`;
  const toggle = `<button class="btn small show showHide" data-group-open="${id}" data-focus="groupOpen-${id}" aria-expanded="${open}" aria-controls="deidWords-${id}">${open ? 'Close the list' : left.length ? 'Decide one by one' : 'Show the words'}</button>`;
  const count = ws.deidShown[group.id] ?? PAGE;
  const listed = group.rows.slice(0, count);
  const list = open
    ? `<ol class="deidList" id="deidWords-${id}" aria-label="${esc(group.title)}">${listed.map((row) => rowHtml(row, texts, deid, ws.deidLabelOpen)).join('')}</ol>
      ${group.rows.length > listed.length ? `<button class="btn small show" data-group-more="${id}" data-focus="groupMore-${id}">Show ${Math.min(PAGE, group.rows.length - listed.length)} more of ${group.rows.length - listed.length}</button>` : ''}`
    : '';
  return `<section class="deidGroup${left.length ? '' : ' done'}" aria-labelledby="groupTitle-${id}">
    <div class="deidGroupHead" tabindex="0" data-focus="group-${id}" data-group="${id}">
      <h3 id="groupTitle-${id}">${esc(group.title)} <span class="small">· ${group.rows.length === 1 ? '1 word' : `${group.rows.length} words`}, found ${useCount(group.rows)} ${useCount(group.rows) === 1 ? 'time' : 'times'}</span></h3>
      <p class="small">${esc(reason)}</p>
      <p class="deidWords">${words}</p>
      <p class="small deidContext">${contextOf(example, texts, deid)}</p>
      <div class="nav">${buttons}${toggle}</div>
    </div>
    ${list}
  </section>`;
}

export function renderDeidentifyStep(body, ws) {
  const { project } = ws;
  const texts = projectTexts(project, ws.corpus.units);
  const rows = foundWords(ws);
  const checked = rows.filter((r) => project.deid.isChecked(r.key)).length;
  ws.deidOpen ??= new Set();
  ws.deidShown ??= {};
  const groups = groupRows(rows);
  body.innerHTML = `<div class="deidStep">
    <h2 class="toolHead">De-identify</h2>
    <p data-help="">The original file always keeps the real words, so the result is pseudonymised, not anonymised.</p>
    <p data-help="How the words are found" data-computer="deidentify">The rules look at the answers and at your own text: memos, code names, definitions and what separates your categories. The rules can miss things, such as “my mother is the mayor of the town”, so add those yourself, here or by selecting the words in any answer while you read and choosing Replace with a placeholder.</p>
    ${USUAL_HELP}
    <p data-help="Placeholders">Replace shows a placeholder such as [person 1], numbered within each student’s answers, here and in every export. The original file keeps the word, and similar answers are found from the original words.</p>
    <p data-help="Words not checked yet">While you read and code, a word not checked yet is underlined in red. Press it to decide there. In the report and in the files you save from it, it shows as a placeholder until you decide.</p>
    <div class="deidCols"><div class="deidSide">
    <p class="deidProgress" role="status"><b>${checked} of ${rows.length} words checked</b>${groups.length > 1 ? `, in ${groups.length} lists` : ''}${rows.length && checked === rows.length ? ' · Every word found is settled. Add any the rules missed, or go on to the next step.' : ''}</p>
    <form class="deidAdd" id="deidAddForm">
      <label for="deidAdd" class="small">Add a word or phrase to check <kbd class="keyHint">A</kbd></label>
      <input class="field" id="deidAdd" data-focus="deidAdd" ${keepTyped()} autocomplete="off">
      <button class="btn small make" data-focus="deidAddYes">Add</button>
      <span class="small" id="deidAddError" role="alert"></span>
    </form>
    <p class="small keyLine"><kbd>J</kbd> and <kbd>K</kbd> move through the lists and words.</p>
    ${USUAL_HTML}
    </div>
    <div class="deidGroups">${rows.length ? groups.map((g) => groupHtml(g, texts, ws)).join('') : '<p>No words found by the rules. Add any the rules miss beside this list.</p>'}</div>
    </div>
  </div>`;
  wire(body, ws, rows, texts);
}

function wire(body, ws, rows, texts) {
  const { project } = ws;
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const listed = () => $$('.deidGroupHead, .deidRow', body);
  const groups = groupRows(rows);
  const groupOf = (id) => groups.find((g) => g.id === id);
  // After a group's choice, focus moves to the next group with words left.
  const nextGroupAfter = (id) => {
    const ids = groups.map((g) => g.id);
    const from = ids.indexOf(id);
    const open = (g) => g.rows.some((r) => !project.deid.isChecked(r.key));
    const next = [...groups.slice(from + 1), ...groups.slice(0, from)].find(open);
    return `group-${next?.id ?? id}`;
  };
  const decideGroup = (id, choice) => {
    const left = groupOf(id).rows.filter((r) => !project.deid.isChecked(r.key));
    for (const row of left) {
      if (choice === 'replace') project.replaceWord(row, texts);
      else project.markNotIdentifying(row);
    }
    ws.say(`${groupOf(id).title}: ${left.length} ${left.length === 1 ? 'word' : 'words'} ${choice === 'replace' ? 'replaced with placeholders' : 'marked not identifying'}.`);
    ws.focusNext(nextGroupAfter(id));
    ws.changed();
  };
  // Takes back the group's decisions: placeholders and "not identifying".
  for (const button of $$('[data-group-undo]', body)) {
    button.onclick = () => {
      const id = button.dataset.groupUndo;
      for (const row of groupOf(id).rows) {
        if (project.deid.isReplaced(row.key)) project.unreplaceWord(row.key);
        else if (project.deid.notIdentifying[row.key]) project.unmarkNotIdentifying(row.key);
      }
      ws.say(`${groupOf(id).title}: to check again.`);
      ws.focusNext(`groupReplace-${id}`);
      ws.changed();
    };
  }
  for (const button of $$('[data-group-replace]', body)) button.onclick = () => decideGroup(button.dataset.groupReplace, 'replace');
  for (const button of $$('[data-group-not]', body)) button.onclick = () => decideGroup(button.dataset.groupNot, 'not');
  for (const button of $$('[data-group-open]', body)) {
    button.onclick = () => {
      const id = button.dataset.groupOpen;
      if (ws.deidOpen.has(id)) ws.deidOpen.delete(id);
      else ws.deidOpen.add(id);
      ws.focusNext(`groupOpen-${id}`);
      ws.changed();
    };
  }
  for (const button of $$('[data-group-more]', body)) {
    button.onclick = () => {
      const id = button.dataset.groupMore;
      const count = ws.deidShown[id] ?? PAGE;
      ws.focusNext(`deid-${groupOf(id).rows[count]?.key}`);
      ws.deidShown[id] = count + PAGE;
      ws.changed();
    };
  }
  // After a choice, focus moves to the next word not yet checked.
  // Within an open group; when the group is settled, the next group.
  const nextAfter = (key) => {
    const group = groups.find((g) => g.rows.some((r) => r.key === key));
    const keys = group.rows.map((r) => r.key);
    const from = keys.indexOf(key);
    const next = [...keys.slice(from + 1), ...keys.slice(0, from)].find((k) => !project.deid.isChecked(k));
    return next ? `deid-${next}` : nextGroupAfter(group.id);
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
    const at = items.indexOf(document.activeElement.closest('.deidGroupHead, .deidRow'));
    if (key === 'j' || key === 'k') {
      event.preventDefault();
      const to = key === 'j' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
      items[at < 0 ? 0 : to]?.focus();
    } else if ((key === 'n' || key === 'r') && at >= 0 && items[at].dataset.group) {
      event.preventDefault();
      const group = groupOf(items[at].dataset.group);
      if (group.rows.every((r) => project.deid.isChecked(r.key))) return;
      decideGroup(group.id, key === 'r' ? 'replace' : 'not');
    } else if ((key === 'n' || key === 'r') && at >= 0) {
      event.preventDefault();
      const rowKey = items[at].dataset.key;
      if (project.deid.isChecked(rowKey)) return;
      if (key === 'n') markNot(rowKey);
      else replace(rowKey);
    }
  };
}
