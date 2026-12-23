// First screen: pick a spreadsheet, or try the synthetic test interviews.
import { isTranscript, transcriptsAsSheet } from '../file/transcriptFiles.js';
import { $ } from './dom.js';
import { titleWithHelpHtml, fillHelp } from './help.js';
import { savedWork, startAnalysis } from '../core/session.js';
import { fileKeyOf } from '../core/analysisKey.js';
import { keptHtml, wireKept } from './keptData.js';
import { carryOnHtml, wireCarryOn, placeOf } from './carryOn.js';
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
export function renderStartScreen(container, { onFile, models, onChooseModel, reopen = null, newOf = null }, { confirming = null, confirmingAll = false, removed = '' } = {}) {
  const saved = savedWork();
  const testSaved = saved.some((s) => s.fileName === TEST_NAME);
  const tableSaved = saved.some((s) => s.fileName === TABLE_NAME);
  // Design round 3, option B: someone coming back sees their projects
  // first, each with a button that opens it where they stopped and what this
  // browser keeps for it; the rest of what it keeps comes last.
  // A first visit starts with what the app does (round 5, S13). One filled
  // button per page: Continue when there is work to come back to, else
  // Choose a file.
  const kept = keptHtml(saved, { confirmingAll });
  const tries = [
    testSaved ? '' : '<button class="btn" id="tryTest">Try it with 200 made-up student interviews</button>',
    tableSaved ? '' : '<button class="btn" id="tryTable">Try it with a made-up survey table</button>',
  ].join('');
  const error = '<p class="small" id="startError" role="alert"></p>';
  // Design round 23: what the app does and which files it reads are under Help.
  const lede = '<p data-help="">Open a spreadsheet with one answer per row, a survey table laid out for people to read, or interview transcripts. You code the answers with the method you choose, and can see the most similar answers from other people beside each one.</p>'
    + '<p data-help="Files">A spreadsheet (Excel, OpenDocument or CSV), or interview transcripts: several Word or text files at once, or a REFI-QDA project (.qdpx) from NVivo, ATLAS.ti or MAXQDA, with its codes. Add a spreadsheet of variables with one row per transcript, if you have one.</p>';
  const title = titleWithHelpHtml(saved.length ? '<h1 tabindex="-1">Welcome back</h1>' : '<h1 tabindex="-1">Code interview and survey answers, with similar answers beside each one</h1>');
  const drop = `<label class="drop" id="drop">
      <input type="file" id="fileInput" accept=".xlsx,.xls,.ods,.csv,.txt,.docx,.qdpx" multiple>
      <span class="btn${saved.length ? '' : ' go'} dropBtn">Choose a file</span><span>or drop it here</span>
      <span class="small">Spreadsheet, Word or text transcripts, or .qdpx. Files are read on this computer and never uploaded.</span>
    </label>`;
  const trying = tries ? `<div class="startTries">${tries}</div>` : '';
  // Plan 7, part 2 (P, first choice of 7 of 19 and of 3 of 5 experts): a
  // person's own projects first, with something new beside them; the same two
  // columns on a first visit.
  const columns = saved.length
    ? `<div>${carryOnHtml(saved, confirming)}${error}</div>
      <section aria-labelledby="startNew"><h2 class="startNew" id="startNew">Start something new</h2>${drop}${trying}</section>`
    : `<div>${drop}${error}</div>${trying}`;
  container.innerHTML = `<section class="start">
    ${title}${lede}
    <p class="small" id="removed" role="status">${removed ? `Removed ${removed} from this browser.` : ''}</p>
    <div class="startColumns${saved.length ? ' coming' : ''}">${columns}</div>
    ${kept}
    ${modelChoiceHtml()}
  </section>`;

  fillHelp($('#screenHelp', container), $('#screenHelpBtn', container), container);
  const again = (state) => renderStartScreen(container, { onFile, models, onChooseModel }, state);
  wireKept(container, saved, { again, models });
  wireModelChoice(container, { onChoose: onChooseModel });

  const open = async (getBuffer, name, resume = null, transcripts = null) => {
    try {
      const buffer = await getBuffer();
      const made = await transcripts;
      await onFile(buffer, name ?? made.name, resume, made?.codes ?? null);
    } catch (error) {
      $('#startError', container).textContent = `Could not open the file: ${error.message}`;
    }
  };
  // Design round 16: transcripts are turned into one sheet first, then go
  // on as a spreadsheet does.
  const openFiles = (files, resume = null) => {
    if (!files.length) return;
    if (!files.some((f) => isTranscript(f.name))) { open(() => files[0].arrayBuffer(), files[0].name, resume); return; }
    $('#startError', container).textContent = '';
    const made = (async () => transcriptsAsSheet(await Promise.all(files.map(async (f) => ({ name: f.name, bytes: await f.arrayBuffer() })))))();
    open(async () => (await made).bytes, null, resume, made);
  };
  $('#fileInput', container).onchange = (e) => {
    const resume = pendingResume;
    pendingResume = null;
    openFiles([...e.target.files], resume);
  };
  const dropBox = $('#drop', container);
  dropBox.ondragover = (e) => { e.preventDefault(); dropBox.classList.add('over'); };
  dropBox.ondragleave = () => dropBox.classList.remove('over');
  dropBox.ondrop = (e) => {
    e.preventDefault();
    dropBox.classList.remove('over');
    openFiles([...e.dataTransfer.files]);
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

  // Any analysis of a file has the file's name (design round A6).
  const nameOf = (key) => saved.find((s) => fileKeyOf(s.key) === fileKeyOf(key)).fileName;
  const testUrl = (key) => ({ [TEST_NAME]: TEST_FILE, [TABLE_NAME]: TABLE_FILE })[nameOf(key)];
  const carry = {
    hasCopy: async (key) => Boolean(testUrl(key)) || (await keptFileSizes()).has(fileKeyOf(key)),
    open: async (key) => {
      const copy = await keptFile(key);
      if (copy) { await open(async () => copy.bytes, copy.fileName, key); return true; }
      if (testUrl(key)) { await open(fetchTestFile(testUrl(key)), nameOf(key), key); return true; }
      return false;
    },
    choose: (key) => { pendingResume = key; $('#fileInput', container).click(); },
    // Design round A6: a separate analysis of the file, opened on the
    // method choice. Without a kept copy the file is asked for at once,
    // straight from the press, as Safari needs.
    newAnalysis: async (key, needsFile) => {
      const next = startAnalysis(key, { fileName: nameOf(key), firstLabel: placeOf(key).method });
      if (needsFile || !(await carry.open(next))) carry.choose(next);
    },
  };
  wireCarryOn(container, carry);
  // A reload opens the project it left, when the file is kept here
  // (design round 29, part 4); otherwise its card waits as usual.
  if (reopen && saved.some((s) => s.key === reopen)) carry.hasCopy(reopen).then((can) => can && carry.open(reopen));
  // Focus starts on what a person came back to do (snag P2), or on the
  // page's heading, never on the page itself.
  const ready = newOf && [...container.querySelectorAll('.carryCard')].find((card) => card.querySelector(`[data-carry="${CSS.escape(newOf)}"]`))?.querySelector('[data-new-analysis]');
  if (ready) { ready.scrollIntoView({ block: 'center' }); ready.focus({ preventScroll: true }); return; }
  if (!confirming && !confirmingAll) ($('[data-carry]', container) ?? $('h1', container)).focus({ preventScroll: true });
}
