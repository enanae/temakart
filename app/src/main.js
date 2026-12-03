// temakart: wires the screens together. Load a file, check its columns,
// read it with the local model, then read and make themes.
import { $ } from './ui/dom.js';
import { NetworkWatch } from './privacy/networkWatch.js';
import { readSheets } from './file/workbook.js';
import { toAnswers, questionTexts } from './file/columns.js';
import { findCrossTab } from './file/crossTab.js';
import { readFile } from './core/readFile.js';
import { fileKey, loadSession } from './core/session.js';
import { ModelClient } from './embed/modelClient.js';
import { mountPrivacyStrip } from './ui/privacyStrip.js';
import { renderStartScreen } from './ui/startScreen.js';
import { renderColumnsScreen } from './ui/columnsScreen.js';
import { renderTableScreen } from './ui/tableScreen.js';
import { renderReadingScreen } from './ui/readingScreen.js';
import { Workspace } from './ui/workspace.js';
import { mountVersion } from './ui/version.js';

const watch = new NetworkWatch();
const model = new ModelClient(watch);
const screen = $('#screen');

// Each new screen starts at its top, wherever the last one was scrolled to.
const atTop = () => window.scrollTo(0, 0);

function showStart() {
  atTop();
  renderStartScreen(screen, { onFile: showFile });
}

// A table made for people (a cross-tab) is unfolded on its own screen; any
// other file goes to "Check the columns".
async function showFile(buffer, fileName) {
  const sheets = readSheets(buffer);
  if (!sheets.length) throw new Error('it has no rows with data');
  const key = await fileKey(buffer);
  const layouts = sheets.map(findCrossTab).filter(Boolean);
  // A sheet without hand-typed codes is the plain answers; prefer it.
  const layout = layouts.find((l) => !l.hasCodes) ?? layouts[0];
  if (layout) showTable({ sheets, fileName, key, layout });
  else showColumns({ sheets, fileName, key });
}

function showTable({ sheets, fileName, key, layout }) {
  atTop();
  renderTableScreen(screen, {
    fileName,
    layout,
    sheetCount: sheets.length,
    onBack: showStart,
    onColumns: () => showColumns({ sheets, fileName, key }),
    onConfirm: (answers, names) => read({
      answers,
      questionTexts: new Map(),
      questionPrefix: '',
      shown: [names.group, names.section],
      fileName,
      sessionKey: `${key}:table:${layout.sheetName}`,
    }),
  });
}

function showColumns({ sheets, fileName, key }) {
  atTop();
  renderColumnsScreen(screen, {
    fileName,
    sheets,
    onBack: showStart,
    onConfirm: ({ sheet, mapping, background, shown }) => read({
      answers: toAnswers(sheet, mapping, background),
      questionTexts: questionTexts(sheet, mapping),
      shown,
      fileName,
      sessionKey: `${key}:${mapping.text}:${mapping.person}`,
    }),
  });
}

async function read({ answers, questionTexts: texts, questionPrefix, shown, fileName, sessionKey }) {
  atTop();
  const progress = renderReadingScreen(screen, { fileName });
  // Some failures happen outside our own promises (inside the model
  // runtime). Catch them too, so the page never freezes without a word.
  const stray = (event) => progress.failed(asError(event.reason ?? event.error ?? event.message));
  window.addEventListener('error', stray);
  window.addEventListener('unhandledrejection', stray);
  try {
    const corpus = await readFile({ answers, questionTexts: texts, questionPrefix, model }, progress);
    atTop();
    new Workspace(screen, { corpus, session: loadSession(sessionKey), key: sessionKey, fileName, shown, onNewFile: showStart });
  } catch (error) {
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
