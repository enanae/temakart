// Second screen: check what each column of the file is used for. The
// guesses are filled in; most people only confirm.
//
// Epic "Read a survey export as it is" (8 Dec 2026): a survey export has
// 69 columns, one row per student, two open questions. The old screen (the
// own sheet, round 27, plus a tick list) scrolled sideways past the answers
// and listed 54 tick boxes. Design round (4 options, 19-user walk): three
// trays as the overview (Answers to read, attributes, not used; direct
// manipulation, container schema) holding one row per variable as in a
// statistics package's variable view (kind, values as bars on one scale,
// a switch for its use), and one student's answers side by side, so the
// person sees what will be read. Rows move to the tray their switch names.
import { $, $$, esc, formatNumber } from './dom.js';
import { travel, whereIs } from './motion.js';
import { guessSheet, guessColumns, backgroundColumns, toAnswers, textsOf, withoutConsent } from '../file/columns.js';
import { readKinds, SPLIT } from '../file/columnKinds.js';
import { sheetFromGrid, columnLetter } from '../file/grid.js';
import { plural } from './plural.js';
import { savedHereHtml, wireSavedHere } from './savedHere.js';
import { rememberChoiceHtml, wireRememberChoice } from './rememberChoice.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { dataShape } from '../core/dataShape.js';
import { shapeHtml } from './dataShapeView.js';

// Shown beside each answer unless the person changes it: the group people
// most often compare. Personal details such as gender and age stay off,
// and so do rating statements (one contained "studieprogram").
const SHOWN_BY_DEFAULT = /fakultet|faculty|department|institutt|prog/i; // studieprogram, studprog, stdprog, programme
const QUESTION_NAMES = /spørsmålsnr|question ?n|spm|question|spørsmål/i;
const BARS = 3;
const SAMPLE_CHARS = 90;
const clip = (text, n) => (text.length > n ? `${text.slice(0, n)}…` : text);

const KIND_WORDS = {
  open: 'Open question', short: 'Short text', category: 'One choice', set: 'Tick boxes', scale: 'Rating scale (Likert item)',
  number: 'Number, in ranges', id: 'Id', date: 'Date', consent: 'Consent', same: 'Same in every row', empty: 'Empty',
  [SPLIT]: 'Separate columns',
};
// Round 18 walk: "Attribute" was a hardest word for fresh-eyes readers;
// the role is named for its job, the groups Compare groups compares.
// Round 20 (cause 4): "Read" did not say the column holds the answers you
// code; the role names what is in it.
const ROLE_WORDS = { ans: 'Answers', attr: 'Group', person: 'Person', question: 'Question', consent: 'Consent', off: 'Not used' };
// Only one column can be the person, the question or the consent.
const SINGLE = ['person', 'question', 'consent'];

// isRemembered(answers): resolves true when this browser already keeps a
// reading of these answers; the box then starts ticked.
// onTable: when reached from the table check ("This is wrong"), goes back to it.
export function renderColumnsScreen(container, { fileName, sheets, onConfirm, onBack, onTable = null, isRemembered, saved = null, onOpenSaved }) {
  let sheet = guessSheet(sheets);
  let kinds = [];
  let roles = new Map(); // variable name -> ans | attr | person | question | consent | off
  let overrides = {}; // variable name -> the kind the person chose (columnKinds)
  let remember = null;

  function guess() {
    overrides = {};
    kinds = readKinds(sheet);
    const mapping = guessColumns(sheet, kinds);
    const background = backgroundColumns(sheet, mapping, kinds);
    const shown = kinds.filter((k) => ['category', 'set'].includes(k.kind) && background.includes(k.name) && SHOWN_BY_DEFAULT.test(k.name)).slice(0, 1).map((k) => k.name);
    roles = new Map(kinds.map((k) => [k.name, 'off']));
    for (const c of textsOf(mapping)) roles.set(c, 'ans');
    for (const key of SINGLE) if (mapping[key]) roles.set(mapping[key], key);
    for (const c of shown) roles.set(c, 'attr');
  }

  const withRole = (role) => kinds.filter((k) => roles.get(k.name) === role).map((k) => k.name);
  function mappingNow() {
    const texts = withRole('ans');
    const one = (role) => withRole(role)[0] ?? '';
    const chosen = Object.keys(overrides).length ? { kinds: { ...overrides } } : {};
    return { text: texts[0] ?? '', texts, person: one('person'), question: one('question'), consent: one('consent'), ...chosen };
  }

  // The uses a column can have, from its kind; its present use is always one.
  function rolesFor(k) {
    const base = {
      open: ['ans', 'off'], short: ['ans', 'person', 'off'], id: ['person', 'off'], category: ['attr', 'off'],
      set: ['attr', 'off'], scale: ['attr', 'off'], number: ['attr', 'off'], consent: ['consent', 'off'],
    }[k.kind] ?? ['off'];
    const extra = [];
    if (k.kind === 'category' && QUESTION_NAMES.test(k.name)) extra.push('question');
    if (k.kind === 'category' && /intervju|interview|person|respond|deltaker|participant|informant/i.test(k.name)) extra.push('person');
    const now = roles.get(k.name);
    const all = [...new Set([...base.slice(0, -1), ...extra, now, 'off'])];
    return all.filter((r) => r !== 'off').concat('off');
  }

  const lettersOf = (k) => {
    const idx = k.columns.map((c) => sheet.columns.indexOf(c));
    const runs = [];
    for (const i of idx) {
      const last = runs.at(-1);
      if (last && i === last[1] + 1) last[1] = i; else runs.push([i, i]);
    }
    return runs.map(([a, b]) => (a === b ? columnLetter(a) : `${columnLetter(a)}-${columnLetter(b)}`)).join(', ');
  };

  // Values on one scale per variable (Cleveland and McGill: position along
  // a common scale); a text column shows one of its answers instead.
  const barsHtml = (list, most) => `<ul class="colBars">${list.map((v) => `<li><span class="colBarName">${esc(clip(v.value, 28))}</span><span class="colBar" style="width:${Math.round((v.count / (most || 1)) * 100)}%"></span><span class="colBarN">${v.count}</span></li>`).join('')}</ul>`;

  function valuesHtml(k) {
    if (k.kind === 'set') {
      // Ticks per box on one scale with the students who ticked none; a
      // student who ticked two belongs to the group of both ("hum + samf").
      const boxes = [...k.boxes].sort((a, b) => b.count - a.count);
      const list = [...boxes.slice(0, BARS), { value: 'No box ticked', count: k.none }];
      const more = boxes.length - BARS;
      return `${barsHtml(list, Math.max(k.none, ...boxes.map((b) => b.count)))}${more > 0 ? `<span class="small">+ ${plural(more, 'more box', 'more boxes')}</span>` : ''}`;
    }
    if (k.values?.length) {
      const sorted = k.kind === 'scale' || k.kind === 'number' ? [...k.values].sort((a, b) => a.value.localeCompare(b.value, 'en', { numeric: true })) : [...k.values].sort((a, b) => b.count - a.count);
      const shown = k.kind === 'scale' ? sorted : sorted.slice(0, BARS);
      const most = Math.max(...k.values.map((v) => v.count));
      const more = sorted.length - shown.length;
      return `${barsHtml(shown, most)}${more > 0 ? `<span class="small">+ ${plural(more, 'more value')}</span>` : ''}`;
    }
    const sample = sheet.rows.map((row) => String(row[k.columns[0]] ?? '').trim()).find((v) => v.length > 3) ?? '';
    return sample ? `<span class="colSample">${esc(clip(sample, SAMPLE_CHARS))}</span>` : '';
  }

  // What the column is, read from its values; where the values allow
  // another reading, the person can choose it here, on the row itself.
  function kindHtml(k, boxes) {
    const choices = k.splitFrom ? [k.kind, 'set'] : k.kinds ?? [k.kind];
    if (choices.length < 2) return `${KIND_WORDS[k.kind]}${boxes}`;
    const word = (kind) => (kind === 'set' && k.splitFrom ? `Tick boxes, with ${k.splitFrom}` : `${KIND_WORDS[kind]}${kind === k.kind ? boxes : ''}`);
    const options = [...new Set(choices)].map((kind) => `<option value="${kind}" ${kind === k.kind ? 'selected' : ''}>${esc(word(kind))}</option>`).join('');
    return `<select class="field inline kindPick" data-kind-of="${esc(k.name)}" aria-label="What ${esc(clip(k.name, 40))} is">${options}</select>`;
  }

  // A chosen kind is read again from the values; the column's use follows
  // its new kind (Read for an open question, Attribute for one choice).
  function setKind(name, kind) {
    const k = kinds.find((v) => v.name === name);
    if (kind === 'set' && k?.splitFrom) delete overrides[k.splitFrom];
    else if (kind === k?.read) delete overrides[name];
    else overrides[name] = kind;
    kinds = readKinds(sheet, overrides);
    for (const v of kinds) {
      if (!roles.has(v.name)) roles.set(v.name, 'off');
      const allowed = rolesFor(v);
      if (v.name === name) {
        if (SINGLE.includes(allowed[0])) for (const [other, r] of roles) if (r === allowed[0]) roles.set(other, 'off');
        roles.set(name, allowed[0]);
      }
      else if (!allowed.includes(roles.get(v.name))) roles.set(v.name, 'off');
    }
    const rejoined = kind === 'set' && k?.splitFrom;
    const shown = rejoined ? k.splitFrom : (kinds.some((v) => v.name === name) ? name : kinds.find((v) => v.splitFrom === name)?.name);
    const from = whereIs($$('select[data-kind-of]', container).find((s) => s.dataset.kindOf === name)?.closest('.colRow'));
    $('#colList', container).innerHTML = listHtml();
    const pick = $$('select[data-kind-of]', container).find((s) => s.dataset.kindOf === shown);
    pick?.focus({ preventScroll: true });
    pick?.closest('.colRow')?.scrollIntoView({ block: 'nearest' });
    travel(pick?.closest('.colRow'), from);
    summary();
  }

  function rowHtml(k) {
    const role = roles.get(k.name);
    const answered = ['open', 'short'].includes(k.kind) ? ` · ${formatNumber(k.filled)} of ${formatNumber(sheet.rows.length)} answered` : '';
    const boxes = k.kind === 'set' ? ` (${k.columns.length})` : '';
    const switches = rolesFor(k).map((r) => `<button class="${r === role ? 'on' : ''}" aria-pressed="${r === role}" data-var="${esc(k.name)}" data-role="${r}" data-focus="${esc(`${k.name}:${r}`)}">${ROLE_WORDS[r]}</button>`).join('');
    return `<li class="colRow r-${role}">
      <span class="colAt">${esc(lettersOf(k))}</span>
      <span class="colName"><b title="${esc(k.name)}">${esc(clip(k.name, 70))}</b><span class="small">${kindHtml(k, boxes)}${answered}</span></span>
      <span class="colVals">${valuesHtml(k)}</span>
      ${rolesFor(k).length > 1 ? `<span class="seg" role="group" data-arrows aria-label="Use ${esc(clip(k.name, 40))} as">${switches}</span>` : '<span class="small colOnly">Not used</span>'}
    </li>`;
  }

  // Rating statements not in use sit together, collapsed, each with its
  // own switch (walk: a switch on the whole set made all 36 attributes).
  function trayHtml(role, title, note) {
    const list = kinds.filter((k) => roles.get(k.name) === role);
    const statements = role === 'off' ? list.filter((k) => k.kind === 'scale') : [];
    const rest = list.filter((k) => !statements.includes(k));
    const folded = statements.length ? `<li class="colFold"><details${statementsOpen ? ' open' : ''}><summary>${plural(statements.length, 'rating scale')} (Likert items) (${esc(statements[0].range)})</summary><ul class="colRows">${statements.map(rowHtml).join('')}</ul></details></li>` : '';
    const empty = !list.length ? `<li class="small colNone">${note}</li>` : '';
    return `<section class="colTray t-${role}" aria-labelledby="tray-${role}"><h2 id="tray-${role}">${title} <span class="small">${list.length}</span></h2><ul class="colRows">${rest.map(rowHtml).join('')}${folded}${empty}</ul></section>`;
  }

  function listHtml() {
    const rowsRole = kinds.some((k) => SINGLE.includes(roles.get(k.name)));
    return [
      trayHtml('ans', 'Answers to read and code', 'None yet: choose Answers on an open question below.'),
      rowsRole ? `<section class="colTray t-rows" aria-labelledby="tray-rows"><h2 id="tray-rows">Person, question and consent</h2><ul class="colRows">${kinds.filter((k) => SINGLE.includes(roles.get(k.name))).map(rowHtml).join('')}</ul></section>` : '',
      trayHtml('attr', 'Groups to compare (attribute)', 'None: choose Group on a column whose groups you want to compare.'),
      trayHtml('off', 'Not used', ''),
    ].join('');
  }

  // One student's row as it will be read: each answer beside the others
  // (one student's answers stay together), with the attributes.
  function studentHtml(answers, mapping) {
    if (!answers.length) return '';
    const first = answers[0].personId;
    const own = answers.filter((a) => a.personId === first);
    const attrs = Object.entries(own[0].background).filter(([name]) => roles.get(name) === 'attr');
    const several = mapping.texts.length > 1;
    const nameOf = (q) => (/^\d+$/.test(String(q)) ? `Question ${q}` : String(q));
    return `<section class="colStudent" aria-labelledby="studentTitle"><h2 id="studentTitle">One student, as it will be read</h2>
      ${attrs.length ? `<p class="small">${attrs.map(([n, v]) => `${esc(clip(n, 30))}: <b>${esc(v || '(none)')}</b>`).join(' · ')}</p>` : ''}
      <ul class="colAnswers">${own.slice(0, 3).map((a) => `<li>${several || mapping.question ? `<span class="small">${esc(clip(nameOf(a.question), 50))}</span>` : ''}<span>${esc(clip(a.text, 110))}</span></li>`).join('')}</ul></section>`;
  }

  function summary() {
    const mapping = mappingNow();
    const background = backgroundColumns(sheet, mapping, kinds);
    const answers = mapping.texts.length ? toAnswers(sheet, mapping, background, kinds) : [];
    const people = new Set(answers.map((a) => a.personId)).size;
    const questions = mapping.texts.length > 1 ? ` to ${plural(mapping.texts.length, 'open question')}` : '';
    const count = `${formatNumber(answers.length)} answers${questions}, from ${formatNumber(people)} ${people === 1 ? 'person' : 'people'}`;
    const refused = withoutConsent(sheet, mapping);
    $('#consentNote', container).innerHTML = refused
      ? `<b>${plural(refused, 'row')}</b> say no in <b>${esc(mapping.consent)}</b> (consent), so they are left out: not read, shown or counted.`
      : '';
    $('#consentNote', container).hidden = !refused;
    $('#barCount', container).innerHTML = `<b>${count}</b>`;
    $('#student', container).innerHTML = studentHtml(answers, mapping);
    $('#count', container).innerHTML = shapeHtml(dataShape(answers), (q) => (/^\d+$/.test(String(q)) ? `Question ${q}` : String(q)));
    $('#go', container).disabled = answers.length < 2;
    remember.check(answers);
    return { mapping, background };
  }

  let statementsOpen = false; // stays open while statements are chosen one by one
  function setRole(name, role) {
    if (SINGLE.includes(role)) for (const [other, r] of roles) if (r === role) roles.set(other, 'off');
    roles.set(name, role);
    const from = whereIs($$('[data-focus]', container).find((b) => b.dataset.focus.startsWith(`${name}:`))?.closest('.colRow'));
    $('#colList', container).innerHTML = listHtml();
    // The row moved to the tray its switch names: focus goes with it, the
    // whole row shows below the tray's heading, marked for a moment, and a
    // screen reader hears where it went.
    const pressed = $$('[data-focus]', container).find((b) => b.dataset.focus === `${name}:${role}`);
    const row = pressed?.closest('.colRow');
    pressed?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'nearest' });
    travel(row, from); // Lane D: it travels from where it was to its tray, then is marked
    const tray = { ans: 'Answers to read and code', attr: 'Groups to compare (attribute)', off: 'Not used' }[role] ?? 'Person, question and consent';
    $('#colMoved', container).textContent = `${clip(name, 60)} moved to ${tray}.`;
    summary();
  }

  // The first rows of the sheet, so a title row above the names can be skipped.
  const headerRowOptions = () => sheet.grid.slice(0, 10).map((cells, i) => {
    const sample = cells.map((c) => String(c ?? '').trim()).filter(Boolean).slice(0, 3).join(', ');
    return `<option value="${i}" ${i === sheet.headerRow ? 'selected' : ''}>Row ${i + 1}${sample ? `: ${esc(sample.length > 50 ? `${sample.slice(0, 50)}…` : sample)}` : ' (empty)'}</option>`;
  }).join('');

  function render() {
    const sheetPick = sheets.length > 1
      ? `<label>sheet <select class="field inline" id="sheet">${sheets.map((s) => `<option ${s === sheet ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></label>`
      : `sheet <b>${esc(sheet.name)}</b>`;
    container.innerHTML = `<section class="columns">
      ${titleWithHelpHtml('<h1>Check the columns</h1>')}
      <p class="lede colFrom">From <b>${esc(fileName)}</b>, ${sheetPick}: ${plural(sheet.rows.length, 'row')}, ${plural(sheet.columns.length, 'column')}.
        <label>Column names in <select class="field inline" id="headerRow">${headerRowOptions()}</select></label></p>
      ${savedHereHtml(saved)}
      <p class="colNote" id="consentNote" hidden></p>
      <div class="colsLayout">
        <div class="colList" id="colList" role="region" aria-label="Your columns" tabindex="-1">${listHtml()}</div>
        <p class="srOnly" id="colMoved" aria-live="polite"></p>
        <div class="colSide"><div id="student"></div><div id="count"></div></div>
      </div>
      ${rememberChoiceHtml()}
      <p data-help="What each column is">The kind of each column is read from its values: an open question has long, mostly different answers; one choice repeats a few values; tick boxes are 0 and 1 columns that share a name (retning.hum, retning.real), read as one attribute; rating scales (Likert items) are three or more columns of small whole numbers; a number such as age is put in four ranges of about equal size.</p>
      <p data-help="Change what a column is">If a column was read as the wrong kind, choose another in the menu under its name. Tick boxes can be read as separate columns, and joined again from any of them. In Compare groups a set of tick boxes is counted box by box: a student who ticked two boxes counts in both groups.</p>
      <p data-help="Consent">A column named consent or samtykke with yes and no leaves out the rows that say no. Choose Not used on it to read every row.</p>
      <div class="nav setupBar">
        <p class="barSummary" id="barCount"></p>
        <button class="btn back" id="back">← Another file</button>
        ${onTable ? '<button class="btn back" id="toTable">← Back to the table check</button>' : ''}
        <button class="btn go" id="go">Read the answers</button>
      </div>
    </section>`;
    $('#sheet', container)?.addEventListener('change', (e) => {
      sheet = sheets.find((s) => s.name === e.target.value);
      guess();
      render();
      $('#sheet', container)?.focus();
    });
    $('#headerRow', container).onchange = (e) => {
      const index = sheets.indexOf(sheet);
      sheet = sheetFromGrid(sheet.name, sheet.grid, Number(e.target.value));
      sheets[index] = sheet;
      guess();
      render();
      $('#headerRow', container).focus();
    };
    $('#colList', container).addEventListener('toggle', (e) => { if (e.target.matches('.colFold details')) statementsOpen = e.target.open; }, true);
    $('#colList', container).addEventListener('change', (e) => {
      if (e.target.matches('select[data-kind-of]')) setKind(e.target.dataset.kindOf, e.target.value);
    });
    $('#colList', container).addEventListener('click', (e) => {
      const button = e.target.closest('button[data-role]');
      if (button && !button.classList.contains('on')) setRole(button.dataset.var, button.dataset.role);
    });
    fillHelp($('#screenHelp', container), $('#screenHelpBtn', container), container);
    remember = wireRememberChoice(container, isRemembered);
    $('#back', container).onclick = onBack;
    if (onTable) $('#toTable', container).onclick = onTable;
    wireSavedHere(container, onOpenSaved);
    $('#go', container).onclick = () => {
      const { mapping, background } = summary();
      onConfirm({ sheet, mapping, background, shown: withRole('attr'), remembering: remember.remembering });
    };
    summary();
  }
  guess();
  render();
}
