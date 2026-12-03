// temakart: wires the screens together. Load a file, check its columns,
// read it with the local model, then read and make themes.
import { $ } from './ui/dom.js';
import { NetworkWatch } from './privacy/networkWatch.js';
import { readSheets } from './file/workbook.js';
import { toAnswers, questionTexts } from './file/columns.js';
import { readFile } from './core/readFile.js';
import { fileKey, loadSession } from './core/session.js';
import { loadModel, embedTexts } from './embed/embedder.js';
import { mountPrivacyStrip } from './ui/privacyStrip.js';
import { renderStartScreen } from './ui/startScreen.js';
import { renderColumnsScreen } from './ui/columnsScreen.js';
import { renderReadingScreen } from './ui/readingScreen.js';
import { Workspace } from './ui/workspace.js';

const watch = new NetworkWatch();
const screen = $('#screen');

// Each new screen starts at its top, wherever the last one was scrolled to.
const atTop = () => window.scrollTo(0, 0);

function showStart() {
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
    onConfirm: (choice) => read({ ...choice, fileName, key }),
  });
}

async function read({ sheet, mapping, background, shown, fileName, key }) {
  atTop();
  const progress = renderReadingScreen(screen, { fileName });
  try {
    const corpus = await readFile({
      answers: toAnswers(sheet, mapping, background),
      questionTexts: questionTexts(sheet, mapping),
      loadModel,
      embedTexts,
    }, progress);
    const sessionKey = `${key}:${mapping.text}:${mapping.person}`;
    atTop();
    new Workspace(screen, { corpus, session: loadSession(sessionKey), key: sessionKey, fileName, shown, onNewFile: showStart });
  } catch (error) {
    console.error(error);
    progress.failed(error);
  }
}

mountPrivacyStrip($('#privacy'), watch);
showStart();
