// First screen: pick a spreadsheet, or try the synthetic test interviews.
import { $, esc } from './dom.js';
import { savedWork, removeSession } from '../core/session.js';
import { forgetOwnedBy } from '../core/rememberedReadings.js';
import { plural } from './plural.js';

const TEST_FILE = 'test-data/test-interviews.csv';
const TEST_NAME = '200 made-up student interviews (test data)';
const TABLE_FILE = 'test-data/survey-table.xlsx';
const TABLE_NAME = 'Made-up survey table (test data)';

const when = (time) => new Date(time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

const WHERE = 'Your themes and codes are kept in this browser only. Another browser or device starts empty.';
const WHAT = 'What is kept: your theme names and codes, which answers they are on, which answers you have read, what you wrote you expect to find, the project history, and the file’s name. Never the interview text. '
  + 'If you ticked “Remember the similar answers” for a file, the model’s numbers for each paragraph and a fingerprint to find them again are kept too. They are made from the text, but are not the text.';

// One saved file, with a way to remove it. Asking first happens in place.
function savedItem(s, confirming) {
  const progress = s.coding ? `${plural(s.codes, 'code')}, ${plural(s.answersRead, 'answer')} read` : `${plural(s.themes, 'theme')}, ${plural(s.read, 'paragraph')} read`;
  const about = `<b>${esc(s.fileName)}</b>: ${progress}, last opened ${when(s.savedAt)}`;
  if (confirming) {
    return `<li class="confirm">${about}
      <p>Remove the themes, codes, project history, reading progress and any remembered similar answers for <b>${esc(s.fileName)}</b> from this browser? This cannot be undone. Your file itself is not changed.</p>
      <div class="nav"><button class="btn" data-remove="${esc(s.key)}" data-focus="remove">Remove</button><button class="btn ghost" data-keep="${esc(s.key)}" data-focus="keep">Keep it</button></div></li>`;
  }
  return `<li>${about} <button class="btn ghost small" data-ask="${esc(s.key)}">Remove from this browser</button></li>`;
}

// Tells a returning person that their work is kept, where, and how to get back to it.
function savedNote(saved, confirming) {
  if (!saved.length) return `<p class="small where">${WHERE}</p>`;
  return `<div class="saved" role="note">
    <h2>Your work is saved in this browser</h2>
    <ul>${saved.map((s) => savedItem(s, s.key === confirming)).join('')}</ul>
    <p class="small">Open the same file again to carry on where you stopped. Unless you ticked “Remember the similar answers”, it is read again each time, which takes about a minute.</p>
    <p class="small">${WHERE} ${WHAT}</p>
  </div>`;
}

export function renderStartScreen(container, { onFile }, { confirming = null, removed = '' } = {}) {
  const saved = savedWork();
  const testSaved = saved.some((s) => s.fileName === TEST_NAME);
  const tableSaved = saved.some((s) => s.fileName === TABLE_NAME);
  container.innerHTML = `<section class="start">
    <h1>Read your interviews by meaning</h1>
    <p class="small" id="removed" role="status">${removed ? `Removed the saved work for <b>${esc(removed)}</b> from this browser.` : ''}</p>
    ${savedNote(saved, confirming)}
    <p class="lede">Load a spreadsheet with one answer per row, or a survey table laid out for people to read. Each answer is shown with the most similar answers from other people beside it, so you can name themes and fill them with answers you have confirmed.</p>
    <label class="drop" id="drop">
      <input type="file" id="fileInput" accept=".xlsx,.xls,.ods,.csv">
      <b>Choose a file</b> or drop it here
      <span class="small">Excel, OpenDocument or CSV. The file is read on this computer and never uploaded.</span>
    </label>
    <div class="or"><span>or</span></div>
    <div class="nav">
      <button class="btn ghost" id="tryTest">${testSaved ? 'Carry on with the made-up interviews' : 'Try it with 200 made-up student interviews'}</button>
      <button class="btn ghost" id="tryTable">${tableSaved ? 'Carry on with the made-up survey table' : 'Try it with a made-up survey table'}</button>
    </div>
    <p class="small" id="startError" role="alert"></p>
  </section>`;

  const again = (state) => renderStartScreen(container, { onFile }, state);
  for (const b of container.querySelectorAll('[data-ask]')) b.onclick = () => { again({ confirming: b.dataset.ask }); $('[data-focus="keep"]', container).focus(); };
  for (const b of container.querySelectorAll('[data-keep]')) b.onclick = () => { again({}); container.querySelector(`[data-ask="${CSS.escape(b.dataset.keep)}"]`)?.focus(); };
  for (const b of container.querySelectorAll('[data-remove]')) {
    b.onclick = () => {
      const { fileName } = saved.find((s) => s.key === b.dataset.remove);
      removeSession(b.dataset.remove);
      forgetOwnedBy(b.dataset.remove);
      again({ removed: fileName });
      $('#fileInput', container).focus();
    };
  }

  const open = async (getBuffer, name) => {
    try {
      onFile(await getBuffer(), name);
    } catch (error) {
      $('#startError', container).textContent = `Could not open the file: ${error.message}`;
    }
  };
  $('#fileInput', container).onchange = (e) => {
    const file = e.target.files[0];
    if (file) open(() => file.arrayBuffer(), file.name);
  };
  const drop = $('#drop', container);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = (e) => {
    e.preventDefault();
    drop.classList.remove('over');
    const file = e.dataTransfer.files[0];
    if (file) open(() => file.arrayBuffer(), file.name);
  };
  const fetchTestFile = (url) => async () => {
    const response = await fetch(url);
    if (!response.ok) throw new Error('the test file is missing');
    return response.arrayBuffer();
  };
  $('#tryTest', container).onclick = () => open(fetchTestFile(TEST_FILE), TEST_NAME);
  $('#tryTable', container).onclick = () => open(fetchTestFile(TABLE_FILE), TABLE_NAME);
}
