// First screen: pick a spreadsheet, or try the synthetic test interviews.
import { $ } from './dom.js';

const TEST_FILE = 'test-data/studentintervjuer_tverrfaglighet.xlsx';

export function renderStartScreen(container, { onFile }) {
  container.innerHTML = `<section class="start">
    <h1>Read your interviews by meaning</h1>
    <p class="lede">Load a spreadsheet with one answer per row. Each answer is shown with the most similar answers from other people beside it, so you can name themes and fill them with answers you have confirmed.</p>
    <label class="drop" id="drop">
      <input type="file" id="fileInput" accept=".xlsx,.xls,.ods,.csv">
      <b>Choose a file</b> or drop it here
      <span class="small">Excel, OpenDocument or CSV. The file is read on this computer and never uploaded.</span>
    </label>
    <div class="or"><span>or</span></div>
    <button class="btn ghost" id="tryTest">Try it with 200 made-up student interviews</button>
    <p class="small" id="startError" role="alert"></p>
  </section>`;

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
  $('#tryTest', container).onclick = () => open(async () => {
    const response = await fetch(TEST_FILE);
    if (!response.ok) throw new Error('the test file is missing');
    return response.arrayBuffer();
  }, 'studentintervjuer_tverrfaglighet.xlsx (made-up test data)');
}
