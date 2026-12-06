// "What this browser keeps": the start screen's list of everything temakart
// keeps in this browser, with its size and a way to delete each part (Ane,
// 2026-12-03: people control what is kept and delete it when they want,
// especially on weak computers). Per saved file: the work itself (themes,
// codes, progress), a copy of the file if Remember was ticked, and the
// remembered similar answers. Plus the embedding model. Only temakart's own
// data is ever deleted; other apps on the same website are not touched.
import { $, $$, esc, formatBytes } from './dom.js';
import { plural } from './plural.js';
import { sessionBytes, removeSession } from '../core/session.js';
import { keptFile, keptFileSizes, forgetFile, forgetAllFiles } from '../core/keptFiles.js';
import { rememberedByOwner, forgetOwnedBy, forgetAllParagraphs } from '../core/rememberedReadings.js';
import { forgetLayoutsOwnedBy, forgetAllLayouts } from '../map/keptLayouts.js';
import { keptModel, deleteModel } from '../embed/modelStore.js';
import { forgetModelChoice } from '../embed/modelChoice.js';

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const WHERE = 'Everything is kept in this browser only. Another browser or device starts empty.';
const WHAT = 'Your work is your codes, code cards, categories or themes, memos, which answers they are on, which answers you have read, your preconceptions note, the audit trail and the file’s name. Of the interview text it holds only the single words you checked when de-identifying, so they stay replaced. '
  + 'A copy of the file, which holds the interview text, and the remembered similar answers and whole map are kept only for files where you ticked “Remember this file”. '
  + 'An embedding model holds no interview data; each model you have used is kept so it is not downloaded on every visit, and each can be deleted on its own. Your choice of model is kept too.';

function progressOf(s) {
  if (!s.coding) return `${plural(s.themes, 'theme')}, ${plural(s.read, 'paragraph')} read`;
  const themes = s.themes ? `, ${plural(s.themes, 'theme')}` : '';
  return `${plural(s.codes, 'code')}, ${plural(s.answersRead, 'answer')} read${themes}`;
}

// One part of a saved file. Parts that are found later start hidden.
const part = (kind, key, label, size, action = '') => `<li class="part" data-part="${kind}" data-key="${esc(key)}" ${size === null ? 'hidden' : ''}>
  <span>${label}</span> <span class="size">${size === null ? '' : formatBytes(size)}</span> ${action}</li>`;

function savedItem(s, confirming) {
  const about = `<b>${esc(s.fileName)}</b>: ${progressOf(s)}, last opened ${when(s.savedAt)}`;
  if (confirming) {
    return `<li class="confirm">${about}
      <p>Remove everything kept for <b>${esc(s.fileName)}</b>: your work, the copy of the file and the remembered similar answers and map? This cannot be undone. Your file on your computer is not changed.</p>
      <div class="nav"><button class="btn away" data-remove="${esc(s.key)}" data-focus="remove">Remove</button><button class="btn" data-keep="${esc(s.key)}" data-focus="keep">Keep it</button></div></li>`;
  }
  return `<li>${about}
    <div class="nav"><button class="btn small go" data-open="${esc(s.key)}" hidden>Open again</button><button class="btn small away" data-ask="${esc(s.key)}">Remove from this browser</button></div>
    <p class="small noCopy" data-no-copy="${esc(s.key)}" hidden>No copy of this file is kept in this browser, so it cannot open from here. To carry on, choose the same file again and your work comes back. Tick “Remember this file” when you do, and next time it opens from here. <button class="btn small" data-choose="${esc(s.key)}">Choose the file</button></p>
    <ul class="parts">
      ${part('work', s.key, 'Your work', sessionBytes(s.key))}
      ${part('file', s.key, 'Copy of the file, with the interview text', null, `<button class="btn small away" data-delete-file="${esc(s.key)}">Delete copy</button>`)}
      ${part('readings', s.key, 'Remembered similar answers and map', null, `<button class="btn small away" data-delete-readings="${esc(s.key)}">Delete</button>`)}
    </ul></li>`;
}

function deleteAllLine(confirmingAll) {
  if (confirmingAll) {
    return `<div class="confirm"><p>Delete everything temakart keeps in this browser: all saved work, file copies, remembered similar answers and maps, and every embedding model? This cannot be undone. Your files on your computer are not changed.</p>
      <div class="nav"><button class="btn away final" id="deleteAllYes" data-focus="deleteAllYes">Delete everything</button><button class="btn" id="deleteAllNo">Keep it</button></div></div>`;
  }
  return '<button class="btn small away" id="deleteAll">Delete everything temakart keeps</button>';
}

// The section's markup; sizes found later are filled in by wireKept.
export function keptHtml(saved, { confirming = null, confirmingAll = false } = {}) {
  // Nothing saved yet: only the line about where things are kept, until
  // wireKept finds a kept model.
  return `<section class="kept${saved.length ? '' : ' empty'}" aria-labelledby="keptTitle">
    <h2 id="keptTitle">What this browser keeps</h2>
    ${saved.length ? `<ul class="saved">${saved.map((s) => savedItem(s, s.key === confirming)).join('')}</ul>
      <p class="small">Open the same file again to carry on where you stopped.</p>` : ''}
    <ul class="modelLines" id="modelLines" hidden></ul>
    <p class="small keptTotal"><span id="keptTotal"></span> ${deleteAllLine(confirmingAll)}</p>
    <p class="small where">${WHERE}</p>
    <details class="small whatKept"><summary class="btn small show">What is kept, and what is not</summary><p>${WHAT}</p></details>
  </section>`;
}

// Fills in sizes and wires the buttons. again(state) re-draws the start
// screen; onFile(bytes, name) opens a kept copy; models: a promise of every
// model's list of files, [{ model, manifest }].
export async function wireKept(container, saved, { again, onFile, models }) {
  wireButtons(container, saved, { again, onFile });
  const section = $('.kept', container);
  const show = (kind, key, size) => {
    const row = container.querySelector(`[data-part="${kind}"][data-key="${CSS.escape(key)}"]`);
    if (!row || !size) return;
    $('.size', row).textContent = formatBytes(size);
    row.hidden = false;
  };
  const [files, readings, keptModels] = await Promise.all([keptFileSizes(), rememberedByOwner(), models.then(keptEach, () => [])]);
  if (!section.isConnected) return; // the person has moved on, or the screen was re-drawn

  let total = 0;
  for (const s of saved) {
    total += sessionBytes(s.key);
    if (files.has(s.key)) {
      show('file', s.key, files.get(s.key));
      const open = container.querySelector(`[data-open="${CSS.escape(s.key)}"]`);
      if (open) open.hidden = false;
    } else {
      const hint = container.querySelector(`[data-no-copy="${CSS.escape(s.key)}"]`);
      if (hint) hint.hidden = false;
    }
    if (readings.has(s.key)) {
      const { count, bytes } = readings.get(s.key);
      show('readings', s.key, bytes);
      const row = container.querySelector(`[data-part="readings"][data-key="${CSS.escape(s.key)}"] span`);
      if (row) row.textContent = `Remembered similar answers and map, ${plural(count, 'paragraph')}`;
    }
  }
  total += [...files.values()].reduce((a, b) => a + b, 0);
  total += [...readings.entries()].reduce((sum, [, r]) => sum + r.bytes, 0);
  if (keptModels.length) {
    section.classList.remove('empty');
    const lines = $('#modelLines', container);
    lines.hidden = false;
    lines.innerHTML = keptModels.map(({ model, bytes }) => `<li class="modelLine"><span>Embedding model (${esc(model.name.toLowerCase())})</span> <span class="size">${formatBytes(bytes)}</span>
      <button class="btn small away" data-delete-model="${esc(model.id)}">Delete</button></li>`).join('');
    for (const b of $$('[data-delete-model]', lines)) {
      const { model, manifest } = keptModels.find((k) => k.model.id === b.dataset.deleteModel);
      b.onclick = async () => { await deleteModel(manifest); again({ removed: `the embedding model (${esc(model.name.toLowerCase())}). It is downloaded again the next time it is needed` }); };
    }
    total += keptModels.reduce((sum, k) => sum + k.bytes, 0);
  }
  $('#keptTotal', container).textContent = total ? `In all about ${formatBytes(total)}.` : 'Nothing is kept yet.';
  const deleteAll = $('#deleteAll', container);
  if (deleteAll) deleteAll.hidden = !total;
}

// Every model kept in this browser: [{ model, manifest, bytes }]. Each is
// kept and deleted on its own (epic H7).
async function keptEach(models) {
  const kept = await Promise.all(models.map(async ({ model, manifest }) => ({ model, manifest, ...(await keptModel(manifest)) })));
  return kept.filter((k) => k.kept);
}

function wireButtons(container, saved, { again, onFile }) {
  const nameOf = (key) => saved.find((s) => s.key === key)?.fileName ?? '';
  for (const b of $$('[data-open]', container)) {
    b.onclick = async () => {
      const kept = await keptFile(b.dataset.open);
      if (kept) onFile(kept.bytes, kept.fileName);
    };
  }
  for (const b of $$('[data-choose]', container)) b.onclick = () => $('#fileInput', container)?.click();
  for (const b of $$('[data-ask]', container)) b.onclick = () => { again({ confirming: b.dataset.ask }); $('[data-focus="keep"]', container)?.focus(); };
  for (const b of $$('[data-keep]', container)) b.onclick = () => { again({}); container.querySelector(`[data-ask="${CSS.escape(b.dataset.keep)}"]`)?.focus(); };
  for (const b of $$('[data-remove]', container)) {
    b.onclick = async () => {
      const key = b.dataset.remove;
      removeSession(key);
      await Promise.all([forgetOwnedBy(key), forgetLayoutsOwnedBy(key), forgetFile(key)]);
      again({ removed: `the saved work for <b>${esc(nameOf(key))}</b>` });
      $('#fileInput', container)?.focus();
    };
  }
  for (const b of $$('[data-delete-file]', container)) {
    b.onclick = async () => { await forgetFile(b.dataset.deleteFile); again({ removed: `the copy of <b>${esc(nameOf(b.dataset.deleteFile))}</b>` }); };
  }
  for (const b of $$('[data-delete-readings]', container)) {
    b.onclick = async () => { await Promise.all([forgetOwnedBy(b.dataset.deleteReadings), forgetLayoutsOwnedBy(b.dataset.deleteReadings)]); again({ removed: `the remembered similar answers and map for <b>${esc(nameOf(b.dataset.deleteReadings))}</b>` }); };
  }
  const all = $('#deleteAll', container);
  if (all) all.onclick = () => { again({ confirmingAll: true }); $('#deleteAllYes', container)?.focus(); };
  const no = $('#deleteAllNo', container);
  if (no) no.onclick = () => { again({}); $('#deleteAll', container)?.focus(); };
  const yes = $('#deleteAllYes', container);
  if (yes) {
    yes.onclick = async () => {
      for (const s of saved) removeSession(s.key);
      forgetModelChoice();
      await Promise.all([forgetAllFiles(), forgetAllParagraphs(), forgetAllLayouts(), deleteModel()]);
      again({ removed: 'everything temakart kept' });
    };
  }
}
