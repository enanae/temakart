// temakart: wires the screens together. Load a file, check its columns,
// read it with the local model, then read and make themes.
import { $ } from './ui/dom.js';
import { NetworkWatch } from './privacy/networkWatch.js';
import { readSheets } from './file/workbook.js';
import { toAnswers, questionTexts } from './file/columns.js';
import { prepareCorpus, findMeaning, isRemembered } from './core/readFile.js';
import { fanOut } from './core/fanOut.js';
import { fileKey, loadSession } from './core/session.js';
import { ModelClient, ReadStopped } from './embed/modelClient.js';
import { mountPrivacyStrip } from './ui/privacyStrip.js';
import { renderStartScreen } from './ui/startScreen.js';
import { renderColumnsScreen } from './ui/columnsScreen.js';
import { renderReadingScreen } from './ui/readingScreen.js';
import { Workspace } from './ui/workspace.js';
import { mountVersion } from './ui/version.js';

const watch = new NetworkWatch();
const model = new ModelClient(watch);
const screen = $('#screen');

// Each new screen starts at its top, wherever the last one was scrolled to.
const atTop = () => window.scrollTo(0, 0);

// Each file opened gets a new number; work for an older file stops
// touching the screen.
let opened = 0;

function showStart() {
  opened++;
  model.stop(); // no need to keep the processor busy for a file left behind
  atTop();
  renderStartScreen(screen, { onFile: showColumns });
}

async function showColumns(buffer, fileName) {
  const sheets = readSheets(buffer);
  if (!sheets.length) throw new Error('it has no rows with data');
  const key = await fileKey(buffer);
  atTop();
  renderColumnsScreen(screen, {
    fileName,
    sheets,
    onBack: showStart,
    isRemembered: (answers) => isRemembered(model, answers),
    onConfirm: (choice) => read({ ...choice, fileName, key }),
  });
}

// Shows the reading screen while the model works. The person can start
// reading at once ("Start reading now"); the working screen then shows the
// model's progress where the similar answers will appear.
async function read({ sheet, mapping, background, shown, remembering, fileName, key }) {
  const mine = ++opened;
  atTop();
  const corpus = prepareCorpus({ answers: toAnswers(sheet, mapping, background), questionTexts: questionTexts(sheet, mapping) });
  const sessionKey = `${key}:${mapping.text}:${mapping.person}`;
  let workspace = null;
  const openWorkspace = () => {
    if (workspace || mine !== opened) return;
    atTop();
    workspace = new Workspace(screen, { corpus, session: loadSession(sessionKey), key: sessionKey, fileName, shown, onNewFile: showStart });
    progress.remove(readingScreen);
    progress.add(workspace.meaningStatus);
  };
  const readingScreen = renderReadingScreen(screen, { fileName, onStartNow: openWorkspace });
  const progress = fanOut(readingScreen);
  progress.units(corpus.units);

  // Some failures happen outside our own promises (inside the model
  // runtime). Catch them too, so the page never freezes without a word.
  const stray = (event) => progress.failed(asError(event.reason ?? event.error ?? event.message));
  window.addEventListener('error', stray);
  window.addEventListener('unhandledrejection', stray);
  try {
    const stillWanted = () => mine === opened;
    const found = await findMeaning(corpus, { model, remembering, owner: sessionKey, stillWanted }, progress);
    if (!found || !stillWanted()) return;
    openWorkspace();
    workspace.meaningReady();
  } catch (error) {
    if (error instanceof ReadStopped || mine !== opened) return; // the person moved on to another file
    console.error(error);
    progress.failed(asError(error));
  } finally {
    window.removeEventListener('error', stray);
    window.removeEventListener('unhandledrejection', stray);
  }
}

// The runtime sometimes throws plain strings or numbers, not Error objects.
function asError(value) {
  return value instanceof Error ? value : new Error(String(value));
}

mountPrivacyStrip($('#privacy'), watch);
mountVersion($('#version'));
showStart();
