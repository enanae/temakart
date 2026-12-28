// The other views of the grouping step that are not the board itself:
// your categories beside a partner's (design round 60) and Graneheim and
// Lundman's latent themes (round 16 cause 4). Split from categoriesTab.js
// on code-health day (plan 2, Lane B).
import { $, $$, esc } from '../dom.js';
import { keepTyped } from '../typedFields.js';
import { plural } from '../plural.js';
import { groupWords } from '../../core/methods.js';
import { readyLineHtml } from './readyLine.js';
import { hlName, hlStyle } from '../highlight.js';
import { sideBySide, groupingKey, GROUPING } from '../../core/coders.js';
import { sameName } from '../../core/names.js';

// Design round 25: these views work on categories; with none yet, they
// say so in the shared ready line. Its button opens the grouping step, or
// the Grouping view where this step is the grouping step.
export function notYet(ws, what) {
  const g = groupWords(ws.project.method);
  const codes = ws.project.codes.names().length;
  const here = ws.routeNav.steps.findIndex((s) => s.home?.tab === 'categories' && (!s.home.view || s.home.view === 'board')) === ws.routeNav.current;
  const button = here ? '<button class="btn small go" data-view="board" data-focus="view-board">Open Grouping</button>' : undefined;
  return readyLineHtml(ws, `${what} You have ${plural(codes, ...ws.project.codeNoun)} and no ${g.many} yet.`, { button });
}

// Round 16 (design round 60, side by side, no score): the partner's
// categories from their coding file, read-only, each beside the one of
// yours that shares most codes. A code shared by the two is shown plain; a
// code in it on one side only has a dotted underline. One record per
// difference: Kept, Changed after discussion, Disagreement stands.
const RECORD_WORDS = { [GROUPING.KEPT]: 'Kept', [GROUPING.CHANGED]: 'Changed after discussion', [GROUPING.STANDS]: 'Disagreement stands' };

function sideCodes(codes, shared) {
  return codes.map((code) => {
    const both = shared.some((c) => sameName(c, code));
    return `<li class="sbsCode${both ? '' : ' only'}">${esc(code)}${both ? '' : '<span class="srOnly"> (on this side only)</span>'}</li>`;
  }).join('');
}

function sideCell(group, shared, empty) {
  if (!group) return `<div class="sbsCell none" role="cell"><p class="small">${esc(empty)}</p></div>`;
  return `<div class="sbsCell" role="cell"${group.colour ? ` style="${hlStyle(group.colour)}"` : ''}><b class="sbsName">${esc(group.name)}</b><ul class="sbsCodes">${sideCodes(group.codes, shared)}</ul></div>`;
}

function recordLine(ws, row) {
  const key = groupingKey(row);
  const record = ws.project.coders.groupings?.[key];
  const reason = ws.groupingReasons?.[key] ?? record?.reason ?? '';
  // Plan C6: a cell of the table's third column (its header is read, not
  // shown), so every row holds only cells (axe aria-required-children).
  return `<div class="sbsRecord" role="cell">
    <label class="small sbsWhy"><span>Why (optional, goes in the audit trail)</span><input class="field small" data-grouping-why="${esc(key)}" data-focus="why-${esc(key)}" value="${esc(reason)}" autocomplete="off"></label>
    <div class="seg" role="group" data-arrows aria-label="What you did">${Object.entries(RECORD_WORDS).map(([choice, label]) => `<button class="${record?.choice === choice ? 'on' : ''}" data-grouping="${esc(key)}" data-choice="${choice}" data-focus="grouping-${esc(key)}-${choice}" aria-pressed="${record?.choice === choice}">${label}</button>`).join('')}</div>
  </div>`;
}

export function beside(ws) {
  const g = groupWords(ws.project.method);
  const partner = ws.project.coders.partner;
  const who = partner.name || 'Your partner';
  const rows = sideBySide(ws.project);
  const differ = rows.filter((r) => !r.same);
  const recorded = differ.filter((r) => ws.project.coders.groupings?.[groupingKey(r)]).length;
  return `<p class="small" role="status" id="sbsCount">${recorded} of ${plural(differ.length, 'difference')} recorded. From “${esc(partner.fileName)}”, with no agreement score.</p>
    <div class="sbs" role="table" aria-label="${esc(`Your ${g.many} beside ${who}’s`)}">
      <div class="sbsRow sbsHead" role="row"><b role="columnheader">You</b><b role="columnheader">${esc(who)}</b><span role="columnheader" class="srOnly">What you did</span></div>
      ${rows.map((row) => `<div class="sbsRow${row.same ? ' same' : ''}" role="row">
        ${sideCell(row.mine, row.shared, ws.project.words`No ${g.one} of yours with these codes`)}
        ${sideCell(row.theirs, row.shared, ws.project.words`No ${g.one} with these codes`)}
        ${row.same ? ws.project.words('<p class="small sbsSame" role="cell">Same codes</p>') : recordLine(ws, row)}
      </div>`).join('')}
    </div>
    <p data-help="Side by side">Your ${g.many} on the left, read-only here; change them in Grouping. On the right, the ${g.many} in ${esc(who)}’s coding file, each beside the one of yours that shares most codes with it. A code with a dotted underline is in this ${g.one} on one side only. Talk each difference through and record what you did: kept as you had it, changed after discussion, or the disagreement stands. The methods section draft counts the records. There is no agreement score here: as in reflexive thematic analysis, themes are discussed rather than scored (Braun and Clarke 2021).</p>`;
}

// Round 16 walk, cause 4: Graneheim and Lundman's step promises themes
// (latent content) beside the categories (manifest content). A theme is a
// thread of underlying meaning through several categories (Graneheim and
// Lundman 2004), so it is named here and ticked against the categories it
// runs through; its text is written in the report, which it leads.
export const hasLatentThemes = (ws) => ws.project.method?.id === 'qca' && ws.project.method.kind === 'graneheim';

export function latentThemesHtml(ws) {
  if (!hasLatentThemes(ws)) return '';
  const { project } = ws;
  const categories = project.categories.top;
  const themes = project.findings.themes;
  const themeHtml = (t) => `<li class="latentTheme"><b>${esc(t.name)}</b>
      <fieldset class="tickRow small"><legend>Runs through</legend>${categories.map((c) => `<label class="toggle small"><input type="checkbox" data-theme-cat="${esc(t.id)}|${esc(c.id)}" data-focus="themeCat-${esc(t.id)}-${esc(c.id)}"${t.categories.includes(c.id) ? ' checked' : ''}> ${hlName(c)}</label>`).join('') || '<span>No categories yet</span>'}</fieldset>
      <button class="btn small away" data-theme-remove="${esc(t.id)}" data-focus="themeRemove-${esc(t.id)}">Remove</button></li>`;
  if (!categories.length) return notYet(ws, 'A theme runs through categories, so it is named once there are categories to tick.');
  return `<section class="latentThemes" aria-label="Themes (latent)">
    <p data-help="Themes (latent)">A theme is a thread of underlying meaning running through categories; categories say what the text says, themes what it means (Graneheim and Lundman 2004). Name a theme, then tick the categories it runs through. Its text is written in the report, which it leads.</p>
    ${themes.length ? `<ul class="latentList">${themes.map(themeHtml).join('')}</ul>` : '<p class="small">What meaning runs under several of your categories? Name it, then tick the categories it links.</p>'}
    <form class="inline" id="themeForm"><label class="srOnly" for="themeField">New theme</label><input class="field" id="themeField" data-focus="themeField" ${keepTyped()} placeholder="New theme, a thread of meaning" autocomplete="off">
      <button class="btn small make" type="submit" data-focus="themeAdd">Add theme</button></form>
    <p class="formError" id="themeError" role="alert"></p></section>`;
}

export function wireLatentThemes(body, ws) {
  if (!hasLatentThemes(ws)) return;
  const { project } = ws;
  const themeById = (id) => project.findings.themes.find((t) => t.id === id);
  $('#themeForm', body)?.addEventListener('submit', (event) => {
    event.preventDefault();
    try { project.addLatentTheme($('#themeField', body).value); } catch (error) { $('#themeError', body).textContent = error.message; return; }
    ws.focusNext('themeField');
    ws.changed();
  });
  for (const box of $$('[data-theme-cat]', body)) box.onchange = () => {
    const [themeId, categoryId] = box.dataset.themeCat.split('|');
    project.toggleLatentThemeCategory(themeById(themeId), project.categories.byId(categoryId));
    ws.focusNext(box.dataset.focus);
    ws.changed();
  };
  for (const button of $$('[data-theme-remove]', body)) button.onclick = () => {
    const theme = themeById(button.dataset.themeRemove);
    project.removeLatentTheme(theme);
    ws.focusNext('themeField');
    ws.changed();
    ws.say(`The theme “${theme.name}” is removed. Its text, if any, is gone from the report.`);
  };
}
