// Grow a theme: the tool proposes answers close to the ones already
// confirmed; the person says yes or no to each. Nothing joins a theme
// without a yes. Keys: Y yes, N no, for the first proposal.
// This is also where themes are made without an answer (a codebook),
// renamed and deleted.
import { $, $$, esc } from './dom.js';
import { keepTyped, usesTyped } from './typedFields.js';
import { peopleCount } from '../core/themes.js';
import { metaLine } from './readTab.js';
import { themeStyle } from './themeLook.js';
import { hlName } from './highlight.js';
import { plural } from './plural.js';
import { shownHtml } from './shownText.js';

function themePicker(ws) {
  return ws.themes.themes.map((theme, k) => {
    const on = k === ws.growTheme;
    return `<button class="chip${on ? ' on' : ''}" data-k="${k}" data-focus="pick-${k}" aria-pressed="${on}" style="${themeStyle(theme)}">${esc(theme.name)} <span class="count">${theme.members.size}</span></button>`;
  }).join('');
}

// Answers by id that still exist in this file, in the order they were added.
// Where answers are tagged with a theme: the reading step.
const reading = (ws) => ws.routeNav.nameOf(['similar', 'readParagraphs'], 'the reading step (switch on Similar answers while reading in the Method panel)');

const knownUnits = (ws, ids) => [...ids].map((id) => [id, ws.corpus.indexOf(id)]).filter(([, i]) => i !== undefined);

// Each answer opens in Read; the button beside it changes the decision.
function decisionRow(ws, i, note, action) {
  const unit = ws.corpus.unit(i);
  return `<div class="member">
    <button class="card plain" data-i="${i}" data-focus="quote"><span class="t">${shownHtml(ws.project, unit)}</span><small>${metaLine(ws, unit)}${note}</small></button>
    ${action}
  </div>`;
}

function memberList(ws, theme) {
  if (!theme.members.size) return `<p class="small">No answers yet. Code an answer with this theme in ${reading(ws)}, and answers like it will be suggested here.</p>`;
  return `<div class="list">${knownUnits(ws, theme.members).map(([id, i], k) => {
    const from = theme.proposed.has(id) ? ' · suggested by the computer, confirmed by you' : '';
    return decisionRow(ws, i, from, `<button class="btn small decide" data-takeout="${esc(id)}" data-k="${k}" data-focus="takeout-${k}">Remove</button>`);
  }).join('')}</div>`;
}

// The answers the person said no to, so the decisions can be checked and changed.
function rejectedList(ws, theme) {
  const rejected = knownUnits(ws, theme.rejected);
  if (!rejected.length) return '';
  const open = ws.settings.showRejected;
  const label = open ? 'Hide the answers you said no to' : `Show the ${plural(rejected.length, 'answer')} you said no to`;
  return `<div class="rejected">
    <button class="btn small show showHide" id="rejectedToggle" data-focus="rejectedToggle" aria-expanded="${open}">${label}</button>
    ${open ? `<div class="list">${rejected.map(([id, i], k) => decisionRow(ws, i, '', `<button class="btn small decide" data-sayyes="${esc(id)}" data-k="${k}" data-focus="sayyes-${k}">Change to yes</button>`)).join('')}</div>` : ''}
  </div>`;
}

function proposalList(ws, theme, proposals) {
  if (!ws.corpus.hasMeaning) return ws.meaningStatus.slot();
  if (!theme.members.size) return '<p class="small">Suggestions start once the theme has an answer.</p>';
  if (!proposals.length) return `<p class="small" tabindex="-1" data-focus="proposalsEnd">No more close answers. Code another answer with this theme in ${reading(ws)} to widen the search.</p>`;
  return proposals.map((id, k) => {
    const unit = ws.corpus.unit(ws.corpus.indexOf(id));
    return `<div class="proposal${k ? '' : ' first'}" data-id="${esc(id)}">
      <p>${shownHtml(ws.project, unit)}</p>
      <div class="small">${metaLine(ws, unit)}</div>
      <div class="yesNo">
        <button class="btn small decide" data-yes="${esc(id)}" data-focus="yes-${k}">Yes, it belongs</button>
        <button class="btn small decide" data-no="${esc(id)}" data-focus="no-${k}">No</button>
      </div></div>`;
  }).join('');
}

function noticeLine(ws) {
  if (!ws.notice) return '';
  return `<div class="notice" role="status">${ws.notice.text} <button class="btn small" id="undo" data-focus="undo">Undo</button></div>`;
}

function newThemeForm() {
  return `<form class="newTheme" id="codebookTheme">
    <input class="field" id="codebookField" data-focus="codebookField" ${keepTyped()} placeholder="New theme, in your own words" aria-label="New theme" aria-describedby="codebookError" autocomplete="off">
    <button class="btn make" type="submit" data-focus="codebookField">Make theme</button>
    <p class="formError" id="codebookError" role="alert"></p>
  </form>`;
}

function themeHeading(ws, theme) {
  if (ws.renaming === theme) {
    return `<form class="newTheme" id="renameForm">
      <input class="field" id="renameField" data-focus="renameField" ${keepTyped(theme.name)} value="${esc(theme.name)}" aria-label="Theme" aria-describedby="renameError" autocomplete="off">
      <button class="btn make" type="submit" data-focus="rename">Save name</button>
      <button class="btn" type="button" id="renameCancel" ${usesTyped('renameField')} data-focus="rename">Cancel</button>
      <p class="formError" id="renameError" role="alert"></p>
    </form>`;
  }
  return `<div class="themeHead">
      <h2>${hlName(theme)}</h2>
      <div class="nav">
        <button class="btn small" id="rename" data-focus="rename">Rename</button>
        <button class="btn small away" id="delete" data-focus="delete">Delete</button>
      </div>
    </div>`;
}

function emptyState(body, ws) {
  body.innerHTML = `${noticeLine(ws)}<div class="empty"><h2>No themes yet</h2>
    <p class="small">Name a theme while you read an answer in ${reading(ws)}, or write your codebook themes here first.</p>
    ${newThemeForm()}</div>`;
}

export function renderGrowTab(body, ws) {
  if (!ws.themes.themes.length) {
    emptyState(body, ws);
    wireCommon(body, ws);
    return;
  }
  ws.growTheme = Math.min(ws.growTheme, ws.themes.themes.length - 1);
  const theme = ws.themes.themes[ws.growTheme];
  const proposals = ws.proposals(theme);
  const unitsById = new Map(ws.corpus.units.map((u) => [u.id, u]));
  const rejected = theme.rejected.size ? ` · you said no to ${theme.rejected.size}` : '';
  const people = peopleCount(theme, unitsById);

  body.innerHTML = `${noticeLine(ws)}
    <div class="pickerRow"><div class="themes picker">${themePicker(ws)}</div>${newThemeForm()}</div>
    <div class="grow">
      <div class="box">
        ${themeHeading(ws, theme)}
        ${theme.members.size ? `<div class="small">${plural(theme.members.size, 'confirmed answer')} from ${plural(people, 'person', 'people')}${rejected}</div>` : ''}
        ${memberList(ws, theme)}
        ${rejectedList(ws, theme)}
      </div>
      <div class="box">
        <h2>More like these</h2>
        <p data-help="Theme suggestions" data-computer="growTheme">Answers close to the ones you confirmed. Nothing joins the theme until you say yes.</p><p class="small keyHint">Keys: <kbd>Y</kbd> yes, <kbd>N</kbd> no.</p>
        ${proposalList(ws, theme, proposals)}
      </div>
    </div>`;

  for (const chip of $$('.picker .chip', body)) chip.onclick = () => { ws.growTheme = Number(chip.dataset.k); ws.renaming = null; ws.render(); };
  for (const card of $$('.list .card', body)) card.onclick = () => ws.go(Number(card.dataset.i));
  for (const b of $$('[data-yes]', body)) b.onclick = () => ws.decide(theme, b.dataset.yes, true);
  for (const b of $$('[data-no]', body)) b.onclick = () => ws.decide(theme, b.dataset.no, false);
  for (const b of $$('[data-takeout]', body)) b.onclick = () => ws.takeOut(theme, b.dataset.takeout, Number(b.dataset.k));
  for (const b of $$('[data-sayyes]', body)) b.onclick = () => ws.changeToYes(theme, b.dataset.sayyes, Number(b.dataset.k));
  const toggle = $('#rejectedToggle', body);
  if (toggle) toggle.onclick = () => ws.setting('showRejected', !ws.settings.showRejected);
  wireThemeHeading(body, ws, theme);
  wireCommon(body, ws);

  document.onkeydown = (event) => {
    if (ws.tab !== 'grow' || event.target.closest('input, select, textarea') || event.metaKey || event.ctrlKey || event.altKey) return;
    const first = $('.proposal.first', body);
    if (!first) return;
    const key = event.key.toLowerCase();
    if (key === 'y') ws.decide(theme, first.dataset.id, true);
    if (key === 'n') ws.decide(theme, first.dataset.id, false);
  };
}

function wireThemeHeading(body, ws, theme) {
  if (ws.renaming === theme) {
    const field = $('#renameField', body);
    field.focus();
    field.select();
    $('#renameForm', body).onsubmit = (event) => {
      event.preventDefault();
      try {
        ws.renaming = null;
        ws.renameTheme(theme, field.value);
      } catch (error) {
        ws.renaming = theme;
        $('#renameError', body).textContent = error.message;
        field.focus();
      }
    };
    $('#renameCancel', body).onclick = () => { ws.renaming = null; ws.render(); };
    return;
  }
  $('#rename', body).onclick = () => { ws.renaming = theme; ws.render(); };
  $('#delete', body).onclick = () => ws.deleteTheme(theme);
}

function wireCommon(body, ws) {
  const undo = $('#undo', body);
  if (undo) undo.onclick = () => ws.notice.undo();
  const field = $('#codebookField', body);
  field.oninput = () => { $('#codebookError', body).textContent = ''; };
  $('#codebookTheme', body).onsubmit = (event) => {
    event.preventDefault();
    try {
      ws.createTheme(field.value, { withCurrent: false });
    } catch (error) {
      $('#codebookError', body).textContent = error.message;
      field.focus();
    }
  };
}
