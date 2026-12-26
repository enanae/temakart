// From a note in the file being checked to the place where the missing part
// is written (backlog 12.4): the definition in its own step, the rest in the
// report.
import { closeSheet } from './sheets.js';
import { analysisTexts } from '../core/analysis.js';
import { definitionOf, writesDefinitions } from '../core/themeTexts.js';
import { pickWritingThing } from './reportWriting.js';

export function goToWrite(ws, categoryId) {
  const { steps } = ws.routeNav;
  const category = ws.project.categories.byId(categoryId);
  const onlyDefinition = analysisTexts(category).length && writesDefinitions(ws.project.method) && !definitionOf(category);
  const defining = onlyDefinition ? steps.findIndex((step) => step.tool === 'defineCategories') : -1;
  ws.reportCheck = null;
  closeSheet();
  if (defining >= 0) {
    ws.defineFocus = categoryId;
    ws.focusNext(`definition-${categoryId}`);
    ws.routeNav.open(defining, ws);
    return;
  }
  ws.routeNav.open(steps.findIndex((step) => step.tool === 'report'), ws);
  pickWritingThing(ws, categoryId, ws.container);
}
