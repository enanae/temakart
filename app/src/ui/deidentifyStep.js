// Epic B1 and B4: the De-identify step, always step 1 of the route. It
// lists the words that may identify a student, each with the reason it was
// found and how often it is used. All of it runs on this computer.
// Design round 10 (cause K3): the words come in groups by the rule that
// found them (names, places and institutions, course codes, words
// you added, other capitalised words), because that is how a person
// judges them: "first names here are friends and teachers". Each group is
// one decision; "Decide one by one" opens the group's words, each with its
// own choices as before.
// 28 Dec 2026 (backlog 25.1, 14.1): the step said what was decided about a
// word ("checked", "1 replaced"), and people took that for how the word
// stands in the answers. Now every word shows how it stands there: underlined
// in red while it can be read, as while reading; beside its placeholder once
// it is replaced. The counts come from the texts as they show
// (Deidentification.standing). The field finds a word as it is typed and
// replaces it at once, as Find and Replace does in Word.
// Keys: J and K move, R replaces with a placeholder, N marks not
// identifying (for a group or one word), A goes to the field.
import { $, $$, esc } from './dom.js';
import { keepTyped, usesTyped } from './typedFields.js';
import { contextAt, markedWord, tag, times, labelsHtml } from './deidentifyWords.js';
import { fieldHtml, wireField } from './deidentifyField.js';
import { projectTexts, REASONS, KINDS } from '../core/deidentify.js';
import { isName } from '../core/identifyingWords.js';
import { foundWords } from './shownText.js';
import { columnsLeft, columnsOf } from './besideAnswers.js';
import { columnsCardHtml, decideColumnByKey, wireColumns } from './deidentifyColumns.js';

const PAGE = 50;
// A capital letter alone says little ("Teams", "Platon"): these words are
// never replaced all in one press, and replacing is not put forward.
const CAPITAL = 'capital';
// The groups, in the order shown; a word goes in the first that fits.
const GROUPS = Object.freeze([
  { id: 'name', title: 'Names', fits: (r) => isName(r.reasons) },
  { id: 'place', title: 'Places and institutions', fits: (r) => r.reasons.includes('place') || r.reasons.includes('institution') },
  { id: 'course', title: 'Course codes', fits: (r) => r.reasons.includes('course') },
  { id: 'only', title: 'Words that say someone was the only one', fits: (r) => r.reasons.includes('only') },
  { id: 'own', title: 'Words and phrases you typed', fits: (r) => r.reasons.includes('own') },
  { id: CAPITAL, title: 'Other capitalised words', fits: () => true },
]);

export function groupRows(rows) {
  const groups = GROUPS.map((g) => ({ ...g, rows: [] }));
  for (const row of rows) groups.find((g) => g.fits(row)).rows.push(row);
  return groups.filter((g) => g.rows.length);
}

const sum = (rows, count) => rows.reduce((n, r) => n + count(r), 0);
const NOWHERE = 'not in the answers or your own text';

// How words stand in the texts now: "readable 22 times", "replaced 29 times".
function standsAs(rows, standing) {
  const readable = sum(rows, (r) => standing[r.key].readable);
  const replaced = sum(rows, (r) => standing[r.key].replaced);
  return [replaced ? `replaced ${times(replaced)}` : '', readable ? `readable ${times(readable)}` : ''].filter(Boolean).join(', ') || NOWHERE;
}
const KIND_NAMES = { [KINDS.PERSON]: 'a name', [KINDS.PLACE]: 'a place or institution', [KINDS.COURSE]: 'a course code', [KINDS.DETAIL]: 'a detail' };
const inStudents = (row) => (row.students ? ` in ${row.students} ${row.students === 1 ? 'student' : 'students'}` : ', in your own text');
const standsIn = (row, standing) => (row.uses ? `${standsAs([row], standing)}${inStudents(row)}` : NOWHERE);
const why = (row) => row.reasons.map((r) => REASONS[r]).join('; ');

// Plan 5, week 4 (three method teachers): which details usually need
// replacing, after Sikt, the Norwegian agency for research data (Personvern-
// ordbok, "pseudonymised" and "indirectly identifiable"; What is personal
// data?). It says which of them the rules look for and which they do not.
const USUAL_HTML = `<section class="deidUsual small" aria-labelledby="deidUsual"><h3 id="deidUsual">Look for these while you read</h3>
    <ul><li>names temakart did not find</li><li>exact age</li><li>workplace, municipality</li><li>details that together point to one person</li></ul>
    <p>Select the words in an answer and choose Replace with a placeholder.</p></section>`;
const USUAL_HELP = `<p data-help="What usually needs replacing">The rules look for names, places, institutions, course codes and a few ways to say that someone was the only one. Replace an exact age with an age range, and a workplace or a municipality with the part of the country. Details can also point to one person together, such as gender, age, nationality and workplace. The answers are still personal data after this. Source: Sikt, <a href="https://sikt.no/personvernordbok" target="_blank" rel="noopener">Personvernordbok</a> (in Norwegian).</p>`;

// The words around the first use.
function contextOf(row, texts, deid) {
  if (!row.places.length) return 'If you write it later, for example in a memo, it is found then.';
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

// A name that is also an ordinary word ("per") is left where it stands in small
// letters. That is said where the name is replaced, with a button to include it.
function smallLettersHtml(row, { small }) {
  if (!small) return '';
  const key = esc(row.key);
  return `<p class="small deidSmall">“${esc(row.key)}” in small letters is still readable, ${times(small)}. <button class="btn small decide" data-small="${key}" data-focus="small-${key}">Replace in small letters too</button></p>`;
}
// On the group's card only while it is likely to be the same word.
const SMALL_AT_MOST = 5;
const smallOnCard = (rows, standing) => rows.filter((r) => standing[r.key].small && standing[r.key].small <= SMALL_AT_MOST * r.uses);

// Only there because the person typed it: replaced from the start.
const isTyped = (row) => row.reasons.every((reason) => reason === 'own');

// What a row says once it is decided, and its buttons.
function decidedHtml(row, texts, deid, labelOpen) {
  const key = esc(row.key);
  if (deid.isByUse(row.key)) return usesHtml(row, texts, deid);
  if (!deid.isReplaced(row.key)) {
    return `<span class="small"><b>Not identifying</b>, so it is readable</span><button class="btn small back" data-undo="${key}" data-focus="undo-${key}">Undo</button>`;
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
    ${row.uses > 1 && isTyped(row) ? `<button class="btn small show" data-by-use="${key}" data-focus="byUse-${key}">Decide use by use</button>` : ''}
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

function rowHtml(row, texts, deid, labelOpen, standing) {
  const checked = deid.isChecked(row.key);
  const key = esc(row.key);
  return `<li class="deidRow${checked ? ' done' : ''}" tabindex="0" data-focus="deid-${key}" data-key="${key}" aria-describedby="ctx-${key}"
      aria-label="${esc(row.word)}, ${KIND_NAMES[row.kind]}: ${esc(why(row))}. ${esc(standsIn(row, standing))}. ${esc(stateOf(row, deid))}.">
    <div class="deidHead" aria-hidden="true"><b>${wordHtml(row, deid)}</b><span class="small">${esc(why(row))}</span><span class="small">${esc(standsIn(row, standing))}</span></div>
    <p class="small deidContext" id="ctx-${key}" aria-hidden="true">${contextOf(row, texts, deid)}</p>
    <div class="nav">${checked || deid.isByUse(row.key)
      ? decidedHtml(row, texts, deid, labelOpen)
      : `<button class="btn small decide" data-replace="${key}" data-focus="replace-${key}">Replace with a placeholder <kbd>R</kbd></button>
         <button class="btn small" data-not="${key}" data-focus="not-${key}">Not identifying <kbd>N</kbd></button>
         ${row.uses > 1 ? `<button class="btn small show" data-by-use="${key}" data-focus="byUse-${key}">Decide use by use</button>` : ''}`}</div>
    ${smallLettersHtml(row, standing[row.key])}
  </li>`;
}

// A word nobody has decided on has the same red line here as while reading.
const isOpen = (row, deid) => row.uses > 0 && !deid.isChecked(row.key);
const wordHtml = (row, deid) => (isOpen(row, deid) ? `<u class="notChecked">${esc(row.word)}</u>` : esc(row.word));

// The group's words by how they stand: readable and not decided on, replaced
// with what shows instead, and left as they are.
function wordsHtml(rows, deid) {
  const list = (some) => some.map((r) => wordHtml(r, deid)).join(', ');
  const open = rows.filter((r) => isOpen(r, deid));
  const replaced = rows.filter((r) => deid.isReplaced(r.key) && !open.includes(r));
  const kept = rows.filter((r) => !open.includes(r) && !replaced.includes(r));
  return [
    open.length ? list(open) : '',
    replaced.length ? `<span class="deidGone">${list(replaced)} <span aria-hidden="true">→</span><span class="srOnly">replaced with</span> ${labelsHtml(replaced, deid)}</span>` : '',
    kept.length ? `<span class="deidGone">${list(kept)}<span class="small">, not identifying</span></span>` : '',
  ].filter(Boolean).join('<br>');
}

const groupReplaceHtml = (id, n) => `<button class="btn small decide" data-group-replace="${id}" data-focus="groupReplace-${id}"${id === CAPITAL ? ' data-weak' : ''}>Replace ${n === 1 ? 'with a placeholder' : `all ${n} with placeholders`} <kbd>R</kbd></button>`;
const groupNotHtml = (id) => `<button class="btn small" data-group-not="${id}" data-focus="groupNot-${id}">Not identifying <kbd>N</kbd></button>`;

// The decision for the words of a group not yet decided on. Words with only
// a capital letter to go by are judged one by one, or left as they are.
function groupButtonsHtml(id, left, toggle) {
  if (!left.length) return `<button class="btn small back" data-group-undo="${id}" data-focus="groupUndo-${id}">Undo</button>${toggle}`;
  if (id !== CAPITAL) return `${groupReplaceHtml(id, left.length)}${groupNotHtml(id)}${toggle}`;
  return left.length === 1 ? `${groupNotHtml(id)}${groupReplaceHtml(id, 1)}${toggle}` : `${toggle}${groupNotHtml(id)}`;
}

// One group: its words as they stand in the answers, one example, and one
// decision for the words not yet decided on.
function groupHtml(group, texts, ws, standing) {
  const { deid } = ws.project;
  const { rows } = group;
  const id = esc(group.id);
  const left = rows.filter((r) => isOpen(r, deid));
  const open = ws.deidOpen.has(group.id);
  // One word used once has nothing to decide one by one.
  const single = left.length === 1 && rows.length === 1 && rows[0].uses === 1;
  const toggle = single && !open ? '' : `<button class="btn small show showHide" data-group-open="${id}"${group.id === CAPITAL && left.length > 1 && !open ? ' data-weak' : ''} data-focus="groupOpen-${id}" aria-expanded="${open}" aria-controls="deidWords-${id}">${open ? 'Close the list' : left.length ? 'Decide one by one' : 'Show the words'}</button>`;
  const listed = rows.slice(0, ws.deidShown[group.id] ?? PAGE);
  const more = rows.length - listed.length;
  const list = open
    ? `<ol class="deidList" id="deidWords-${id}" aria-label="${esc(group.title)}">${listed.map((row) => rowHtml(row, texts, deid, ws.deidLabelOpen, standing)).join('')}</ol>
      ${more ? `<button class="btn small show" data-group-more="${id}" data-focus="groupMore-${id}">Show ${Math.min(PAGE, more)} more of ${more}</button>` : ''}`
    : '';
  return `<section class="deidGroup${left.length ? '' : ' done'}"${group.id === CAPITAL ? ' data-weak' : ''} aria-labelledby="groupTitle-${id}">
    <div class="deidGroupHead" tabindex="0" data-focus="group-${id}" data-group="${id}">
      <h3 id="groupTitle-${id}">${esc(group.title)} <span class="small">· ${rows.length === 1 ? '1 word' : `${rows.length} words`}, ${standsAs(rows, standing)}</span></h3>
      <p class="deidWords">${wordsHtml(rows, deid)}</p>
      <p class="small deidContext">${contextOf(left[0] ?? rows[0], texts, deid)}</p>
      <div class="nav">${groupButtonsHtml(id, left, toggle)}</div>
      ${open ? '' : smallOnCard(rows, standing).map((row) => smallLettersHtml(row, standing[row.key])).join('')}
    </div>
    ${list}
  </section>`;
}

// What stands beside the answers comes after the names and places in them.
const COLUMNS = 'columns';
const BEFORE_COLUMNS = new Set(['name', 'place']);
function inOrder(cards, columns) {
  const at = cards.findLastIndex(({ id }) => BEFORE_COLUMNS.has(id)) + 1;
  return [...cards.slice(0, at), columns, ...cards.slice(at)];
}
// The columns as a card to move to, at the first one not decided on.
function columnsCard(ws) {
  const [first] = columnsLeft(ws);
  return { id: COLUMNS, open: Boolean(first), focus: `column-${(first ?? columnsOf(ws).at(-1))?.name}` };
}

export function renderDeidentifyStep(body, ws) {
  const { project } = ws;
  const texts = projectTexts(project, ws.corpus.units);
  const rows = foundWords(ws);
  const standing = project.deid.standing(rows, texts);
  ws.deidOpen ??= new Set();
  ws.deidShown ??= {};
  const groups = groupRows(rows);
  body.innerHTML = `<div class="deidStep">
    <h2 class="toolHead">De-identify</h2>
    <p data-help="">The original file always keeps the real words, so the result is pseudonymised, not anonymised.</p>
    <p data-help="How the words are found" data-computer="deidentify">The rules look at the answers and at your own text: memos, code names, definitions and what separates your categories. The lists hold about 9,500 first names, 2,200 surnames and 450 places. A name that is not on them is found only by a capital letter in the middle of a sentence, and a name that is also an ordinary word, such as Per, only with a capital letter. The rules can miss things, such as “my mother is the mayor of the town”, so replace those yourself, in the field here or by selecting the words in any answer while you read and choosing Replace with a placeholder.</p>
    ${USUAL_HELP}
    <p data-help="Placeholders">Replace shows a placeholder such as [person 1], numbered within each student’s answers, here and in every export. A column beside the answers shows [group 1], the same for every student in the group. The original file keeps the word, and similar answers are found from the original words.</p>
    <p data-help="Words not checked yet">Here and while you read and code, a word not checked yet is underlined in red: it can be read in the answers. Press it to decide there. In the report and in the files you save from it, it shows as a placeholder until you decide.</p>
    <div class="deidCols"><div class="deidSide">
    ${USUAL_HTML}
    ${fieldHtml(ws)}
    <p class="small keyLine"><kbd>J</kbd> and <kbd>K</kbd> move through the lists and words.</p>
    </div>
    <div class="deidGroups">${rows.length ? inOrder(groups.map((g) => ({ id: g.id, html: groupHtml(g, texts, ws, standing) })), { html: columnsCardHtml(ws) }).map((card) => card.html).join('') : `${columnsCardHtml(ws)}<p>temakart found no names, places or other words to ask about in the answers. It can miss some: type those in the field beside this.</p>`}</div>
    </div>
  </div>`;
  wire(body, ws, rows, texts);
}

function wire(body, ws, rows, texts) {
  const { project } = ws;
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const listed = () => $$('.deidGroupHead, .deidRow, .deidColumn', body);
  const groups = groupRows(rows);
  const groupOf = (id) => groups.find((g) => g.id === id);
  // After a choice, focus moves to the next card on the page with something
  // left to decide: a group of words, or the columns.
  const nextGroupAfter = (id) => {
    const cards = inOrder(groups.map((g) => ({ ...g, open: g.rows.some((r) => isOpen(r, project.deid)), focus: `group-${g.id}` })), columnsCard(ws));
    const from = cards.findIndex((card) => card.id === id);
    const next = [...cards.slice(from + 1), ...cards.slice(0, from)].find((card) => card.open);
    return (next ?? cards[from]).focus;
  };
  const decideGroup = (id, choice) => {
    const left = groupOf(id).rows.filter((r) => isOpen(r, project.deid));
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
      ws.say(`${groupOf(id).title}: readable again.`);
      ws.focusNext(id === 'own' ? 'deidAdd' : `group-${id}`);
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
      const { word } = byKey.get(button.dataset.unreplace);
      ws.say(`${word} is readable again.`);
      ws.focusNext(isTyped(byKey.get(button.dataset.unreplace)) ? 'deidAdd' : `deid-${button.dataset.unreplace}`);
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
  for (const button of $$('[data-small]', body)) {
    button.onclick = () => {
      const { small: key } = button.dataset;
      const { small: n } = project.deid.standing([byKey.get(key)], texts)[key];
      project.replaceSmallLetters(key, texts, n);
      ws.say(`“${key}” replaced in small letters too, ${times(n)}.`);
      ws.focusNext(`groupOpen-${groups.find((g) => g.rows.some((r) => r.key === key)).id}`);
      ws.changed();
    };
  }
  wireField(body, ws, texts);
  wireColumns(body, ws, () => nextGroupAfter(COLUMNS));

  document.onkeydown = (event) => {
    if (event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key.toLowerCase();
    const items = listed();
    const at = items.indexOf(document.activeElement.closest('.deidGroupHead, .deidRow, .deidColumn'));
    if (key === 'a') {
      event.preventDefault();
      $('#deidAdd', body).focus();
    } else if (key === 'j' || key === 'k') {
      event.preventDefault();
      const to = key === 'j' ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
      items[at < 0 ? 0 : to]?.focus();
    } else if ((key === 'n' || key === 'r') && at >= 0 && items[at].dataset.column) {
      event.preventDefault();
      decideColumnByKey(items[at], key);
    } else if ((key === 'n' || key === 'r') && at >= 0 && items[at].dataset.group) {
      event.preventDefault();
      const group = groupOf(items[at].dataset.group);
      const left = group.rows.filter((r) => isOpen(r, project.deid));
      if (!left.length || (key === 'r' && group.id === CAPITAL && left.length > 1)) return;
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
