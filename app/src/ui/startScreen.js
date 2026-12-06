// First screen: pick a spreadsheet, or try the synthetic test interviews.
import { $ } from './dom.js';
import { savedWork } from '../core/session.js';
import { keptHtml, wireKept } from './keptData.js';
import { modelChoiceHtml, wireModelChoice } from './modelChoiceView.js';

const TEST_FILE = 'test-data/test-interviews.csv';
const TEST_NAME = '200 made-up student interviews (test data)';
const TABLE_FILE = 'test-data/survey-table.xlsx';
const TABLE_NAME = 'Made-up survey table (test data)';

// models: a promise of every model's file list, to show sizes and which is
// kept. onChooseModel(id): the person picked another embedding model.
export function renderStartScreen(container, { onFile, models, onChooseModel }, { confirming = null, confirmingAll = false, removed = '' } = {}) {
  const saved = savedWork();
  const testSaved = saved.some((s) => s.fileName === TEST_NAME);
  const tableSaved = saved.some((s) => s.fileName === TABLE_NAME);
  // Round 5, S13: what the app does comes first; work kept from an earlier
  // visit next, so it can be opened again; the note on what this browser
  // keeps comes after the ways to start when there is nothing kept yet.
  const kept = keptHtml(saved, { confirming, confirmingAll });
  container.innerHTML = `<section class="start">
    <h1>Read your interviews by meaning</h1>
    <p class="lede">Load a spreadsheet with one answer per row, or a survey table laid out for people to read. You code the answers with the method you choose, and can see the most similar answers from other people beside each one.</p>
    <p class="small" id="removed" role="status">${removed ? `Removed ${removed} from this browser.` : ''}</p>
    ${saved.length ? kept : ''}
    <label class="drop" id="drop">
      <input type="file" id="fileInput" accept=".xlsx,.xls,.ods,.csv">
      <span class="btn go dropBtn">Choose a file</span><span>or drop it here</span>
      <span class="small">Excel, OpenDocument or CSV. The file is read on this computer and never uploaded.</span>
    </label>
    <div class="or"><span>or</span></div>
    <div class="nav">
      <button class="btn" id="tryTest">${testSaved ? 'Carry on with the made-up interviews' : 'Try it with 200 made-up student interviews'}</button>
      <button class="btn" id="tryTable">${tableSaved ? 'Carry on with the made-up survey table' : 'Try it with a made-up survey table'}</button>
    </div>
    <p class="small" id="startError" role="alert"></p>
    ${saved.length ? '' : kept}
    ${modelChoiceHtml()}
  </section>`;

  const again = (state) => renderStartScreen(container, { onFile, models, onChooseModel }, state);
  wireKept(container, saved, { again, onFile, models });
  wireModelChoice(container, { onChoose: onChooseModel });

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
    let response;
    try {
      response = await fetch(url);
    } catch {
      // The made-up files come from the app's website; your own files do not.
      throw new Error('the made-up files come from the app’s website, and this computer seems to be offline. Your own files open without a connection.');
    }
    if (!response.ok) throw new Error('the test file is missing');
    return response.arrayBuffer();
  };
  $('#tryTest', container).onclick = () => open(fetchTestFile(TEST_FILE), TEST_NAME);
  $('#tryTable', container).onclick = () => open(fetchTestFile(TABLE_FILE), TABLE_NAME);
}
