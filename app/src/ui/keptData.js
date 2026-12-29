// "What this browser keeps": everything temakart keeps in this browser, with
// its size and a way to delete each part, on each project's card and, for the
// embedding models and everything at once, under them (Ane,
// 2026-12-03: people control what is kept and delete it when they want,
// especially on weak computers). Per saved file: the work itself (themes,
// codes, progress), a copy of the file if Remember was ticked, and the
// remembered similar answers. Plus the embedding model. Only temakart's own
// data is ever deleted; other apps on the same website are not touched.
import { $, $$, esc, formatBytes } from './dom.js';
import { plural } from './plural.js';
import { sessionBytes, removeSession, lastOfFile } from '../core/session.js';
import { fileKeyOf } from '../core/analysisKey.js';
import { keptFileSizes, forgetFile, forgetAllFiles } from '../core/keptFiles.js';
import { rememberedByOwner, forgetOwnedBy, forgetAllParagraphs } from '../core/rememberedReadings.js';
import { forgetResultsOwnedBy, forgetAllResults } from '../core/keptResults.js';
import { keptModel, deleteModel } from '../embed/modelStore.js';
import { forgetModelChoice } from '../embed/modelChoice.js';

export const WHERE = 'Your work is kept in this browser only. Another browser or device starts empty.';
const WHAT = 'Your work is your codes, codebook entries, categories or themes, memos, which answers they are on, which answers you have read, your focused codes, your preconceptions note or the theories you bring, the audit trail, what you have typed in a field and not used yet, the file’s name and how it was read (the sheet, the column names you picked or the names for the table’s groups). It holds no copy of the answers, but it can hold words from them, such as the words and phrases you checked or typed when de-identifying, an in vivo code or a quotation in a memo. It also holds the ids from your data file, and the values of the background columns you replaced when de-identifying, so that they stay replaced. '
  + 'A copy of the file, which holds the answer text, and the remembered similar answers and map of all answers are kept only for files where you ticked “Remember this file”. '
  + 'If you delete the copy, you choose the file again the next time; if you delete the similar answers, they are found again. '
  + 'An embedding model holds none of your data; each model you have used is kept so it is not downloaded on every visit, and each can be deleted on its own. Your choice of model is kept too.';

// One part of a saved file. Parts that are found later start hidden.
const part = (kind, key, label, size, action = '') => `<li class="part" data-part="${kind}" data-key="${esc(key)}" ${size === null ? 'hidden' : ''}>
  <span>${label}</span> <span class="size">${size === null ? '' : formatBytes(size)}</span> ${action}</li>`;

// What is kept for one saved work, on its card (plan 7, part 2: a list of
// its own said every file name twice). The copy of the file belongs to the
// file, so it is listed once, with the file's first analysis (design round
// A6). Folded: nobody deletes on an ordinary return, and five delete buttons
// round one project hid the one that opens it (round 26). analyses: the file's saved work, in the order of the card.
export function partsHtml(s, analyses) {
  const file = fileKeyOf(s.key);
  return `<details class="stored"><summary class="btn small show">Stored in this browser</summary><ul class="parts">
      ${part('work', s.key, 'Your work', sessionBytes(s.key))}
      ${analyses[0] === s ? part('file', file, 'Copy of the file, with the answer text', null, `<button class="btn small plainRemove" data-delete-file="${esc(file)}">Delete copy</button>`) : ''}
      ${part('readings', s.key, 'Similar answers and map', null, `<button class="btn small plainRemove" data-delete-readings="${esc(s.key)}">Delete similar answers</button>`)}
    </ul></details>`;
}

function deleteAllLine(confirmingAll) {
  if (confirmingAll) {
    return `<div class="confirm"><p>Delete everything temakart keeps in this browser: all saved work, file copies, remembered similar answers and maps, and every embedding model? This cannot be undone. Your files on your computer are not changed.</p>
      <div class="nav"><button class="btn away final" id="deleteAllYes" data-focus="deleteAllYes">Delete everything</button><button class="btn" id="deleteAllNo">Keep it</button></div></div>`;
  }
  return '<button class="btn small away" id="deleteAll">Delete everything temakart keeps</button>';
}

// The section's markup; sizes found later are filled in by wireKept.
export function keptHtml(saved, { confirmingAll = false } = {}) {
  // Nothing saved yet: only the line about where things are kept, until
  // wireKept finds a kept model.
  return `<section class="kept${saved.length ? '' : ' empty'}" aria-labelledby="keptTitle">
    <h2 id="keptTitle">Data stored in this browser</h2>
    <ul class="modelLines" id="modelLines" hidden></ul>
    <p class="small keptTotal"><span id="keptTotal"></span> ${deleteAllLine(confirmingAll)}</p>
    <p class="small where">${WHERE}</p>
    <p data-help="Data stored in this browser">${WHAT}</p>
  </section>`;
}

// Fills in sizes and wires the buttons. again(state) re-draws the start
// screen; models: a promise of every model's list of files,
// [{ model, manifest }].
export async function wireKept(container, saved, { again, models }) {
  wireButtons(container, saved, { again });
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
    if (files.has(fileKeyOf(s.key))) show('file', fileKeyOf(s.key), files.get(fileKeyOf(s.key)));
    if (readings.has(s.key)) {
      const { count, bytes } = readings.get(s.key);
      show('readings', s.key, bytes);
      const row = container.querySelector(`[data-part="readings"][data-key="${CSS.escape(s.key)}"] span`);
      if (row) row.textContent = `Similar answers and map, ${plural(count, 'paragraph')}`;
    }
  }
  total += [...files.values()].reduce((a, b) => a + b, 0);
  total += [...readings.entries()].reduce((sum, [, r]) => sum + r.bytes, 0);
  if (keptModels.length) {
    section.classList.remove('empty');
    const lines = $('#modelLines', container);
    lines.hidden = false;
    lines.innerHTML = keptModels.map(({ model, bytes }) => `<li class="modelLine"><span>Embedding model (${esc(model.name.toLowerCase())})</span> <span class="size">${formatBytes(bytes)}</span>
      <button class="btn small away" data-delete-model="${esc(model.id)}">Delete model</button></li>`).join('');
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

function wireButtons(container, saved, { again }) {
  const nameOf = (key) => saved.find((s) => fileKeyOf(s.key) === fileKeyOf(key))?.fileName ?? '';
  for (const b of $$('[data-ask]', container)) b.onclick = () => { again({ confirming: b.dataset.ask }); $('[data-focus="keep"]', container)?.focus(); };
  for (const b of $$('[data-keep]', container)) b.onclick = () => { again({}); container.querySelector(`[data-ask="${CSS.escape(b.dataset.keep)}"]`)?.focus(); };
  for (const b of $$('[data-remove]', container)) {
    b.onclick = async () => {
      const key = b.dataset.remove;
      // The copy of the file goes only with the file's last analysis.
      const last = lastOfFile(key);
      removeSession(key);
      await Promise.all([forgetOwnedBy(key), forgetResultsOwnedBy(key), last ? forgetFile(key) : null]);
      again({ removed: `the saved work for <b>${esc(nameOf(key))}</b>` });
    };
  }
  for (const b of $$('[data-delete-file]', container)) {
    b.onclick = async () => { await forgetFile(b.dataset.deleteFile); again({ removed: `the copy of <b>${esc(nameOf(b.dataset.deleteFile))}</b>` }); };
  }
  for (const b of $$('[data-delete-readings]', container)) {
    b.onclick = async () => { await Promise.all([forgetOwnedBy(b.dataset.deleteReadings), forgetResultsOwnedBy(b.dataset.deleteReadings)]); again({ removed: `the remembered similar answers and map for <b>${esc(nameOf(b.dataset.deleteReadings))}</b>` }); };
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
      await Promise.all([forgetAllFiles(), forgetAllParagraphs(), forgetAllResults(), deleteModel()]);
      again({ removed: 'everything temakart kept' });
    };
  }
}
