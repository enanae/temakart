// First screen: pick a spreadsheet, or try the synthetic test interviews.
import { $ } from './dom.js';
import { savedWork } from '../core/session.js';
import { keptHtml, wireKept } from './keptData.js';
import { carryOnHtml, wireCarryOn } from './carryOn.js';
import { keptFile, keptFileSizes } from '../core/keptFiles.js';
import { modelChoiceHtml, wireModelChoice } from './modelChoiceView.js';

const TEST_FILE = 'test-data/test-interviews.csv';
const TEST_NAME = '200 made-up student interviews (test data)';
const TABLE_FILE = 'test-data/survey-table.xlsx';
const TABLE_NAME = 'Made-up survey table (test data)';

// Opening the file a card asked for lands on that card's step.
let pendingResume = null;

// models: a promise of every model's file list, to show sizes and which is
// kept. onChooseModel(id): the person picked another embedding model.
// onFile(bytes, name, resume): resume is the key of the saved work to carry
// on with, when the file was opened from its card.
export function renderStartScreen(container, { onFile, models, onChooseModel }, { confirming = null, confirmingAll = false, removed = '' } = {}) {
  const saved = savedWork();
  const testSaved = saved.some((s) => s.fileName === TEST_NAME);
  const tableSaved = saved.some((s) => s.fileName === TABLE_NAME);
  // Design round 3, option B: someone coming back sees their projects
  // first, each with a button that opens it where they stopped; starting
  // something new comes next, and what this browser keeps after that.
  // A first visit starts with what the app does (round 5, S13). One filled
  // button per page: Carry on when there is work to come back to, else
  // Choose a file.
  const kept = keptHtml(saved, { confirmingAll });
  const tries = [
    testSaved ? '' : '<button class="btn" id="tryTest">Try it with 200 made-up student interviews</button>',
    tableSaved ? '' : '<button class="btn" id="tryTable">Try it with a made-up survey table</button>',
  ].join('');
  const error = '<p class="small" id="startError" role="alert"></p>';
  const lede = '<p class="lede">Load a spreadsheet with one answer per row, or a survey table laid out for people to read. You code the answers with the method you choose, and can see the most similar answers from other people beside each one.</p>';
  const head = saved.length
    ? `<h1 tabindex="-1">Welcome back</h1>
      <p class="small" id="removed" role="status">${removed ? `Removed ${removed} from this browser.` : ''}</p>
      ${carryOnHtml(saved, confirming)}${error}
      <h2 class="startNew">Start something new</h2>${lede}`
    : `<h1 tabindex="-1">Code interview and survey answers, with similar answers beside each one</h1>${lede}
      <p class="small" id="removed" role="status">${removed ? `Removed ${removed} from this browser.` : ''}</p>`;
  container.innerHTML = `<section class="start">
    ${head}
    <label class="drop" id="drop">
      <input type="file" id="fileInput" accept=".xlsx,.xls,.ods,.csv">
      <span class="btn${saved.length ? '' : ' go'} dropBtn">Choose a file</span><span>or drop it here</span>
      <span class="small">Excel, OpenDocument or CSV. The file is read on this computer and never uploaded.</span>
    </label>
    ${tries ? `<div class="or"><span>or</span></div><div class="nav">${tries}</div>` : ''}
    ${saved.length ? '' : error}
    ${kept}
    ${modelChoiceHtml()}
  </section>`;

  const again = (state) => renderStartScreen(container, { onFile, models, onChooseModel }, state);
  wireKept(container, saved, { again, models });
  wireModelChoice(container, { onChoose: onChooseModel });

  const open = async (getBuffer, name, resume = null) => {
    try {
      await onFile(await getBuffer(), name, resume);
    } catch (error) {
      $('#startError', container).textContent = `Could not open the file: ${error.message}`;
    }
  };
  $('#fileInput', container).onchange = (e) => {
    const file = e.target.files[0];
    const resume = pendingResume;
    pendingResume = null;
    if (file) open(() => file.arrayBuffer(), file.name, resume);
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
  const tryTest = $('#tryTest', container);
  if (tryTest) tryTest.onclick = () => open(fetchTestFile(TEST_FILE), TEST_NAME);
  const tryTable = $('#tryTable', container);
  if (tryTable) tryTable.onclick = () => open(fetchTestFile(TABLE_FILE), TABLE_NAME);

  const nameOf = (key) => saved.find((s) => s.key === key).fileName;
  const testUrl = (key) => ({ [TEST_NAME]: TEST_FILE, [TABLE_NAME]: TABLE_FILE })[nameOf(key)];
  wireCarryOn(container, {
    hasCopy: async (key) => Boolean(testUrl(key)) || (await keptFileSizes()).has(key),
    open: async (key) => {
      const copy = await keptFile(key);
      if (copy) { await open(async () => copy.bytes, copy.fileName, key); return true; }
      if (testUrl(key)) { await open(fetchTestFile(testUrl(key)), nameOf(key), key); return true; }
      return false;
    },
    choose: (key) => { pendingResume = key; $('#fileInput', container).click(); },
  });
  // Focus starts on what a person came back to do (snag P2), or on the
  // page's heading, never on the page itself.
  if (!confirming && !confirmingAll) ($('[data-carry]', container) ?? $('h1', container)).focus({ preventScroll: true });
}
