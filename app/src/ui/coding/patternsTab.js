// Clusters and topic models as a step (design round 15), such as Nelson's
// pattern detection. Design round 30: one part, groups of answers to read,
// with the run's settings as one sentence (ui/computerTools/groupsPart.js).
import { $ } from '../dom.js';
import { fitLists } from '../bench.js';
import { restoreTyped } from '../typedFields.js';
import { groupsPartHtml, wireGroupsPart } from '../computerTools/groupsPart.js';
import { medianInterviewWords } from '../../core/overview.js';

export function renderPatternsTab(body, ws) {
  const { project } = ws;
  const settings = project.computerTools;
  body.innerHTML = `<div class="computerTools inStep">
    <section class="ctPart" id="ctGroups" aria-label="Clusters and topic models"></section>
  </div>`;
  const options = {
    project,
    corpus: ws.corpus,
    fileName: ws.fileName,
    medianWords: medianInterviewWords(ws.answers),
    watch: ws.watch,
    inUse: ws.hasMeaning ? ws.modelInUse() : null,
    model: settings.model,
    onChange: () => ws.changedInPlace(), // the steps' rings and Next follow each cluster read
    say: (text) => ws.say(text),
    waiting: ws.meaningStatus.slot(), // design round 34: the same progress line as everywhere that waits
    ...ws.modelChoice(), // design round 30: the model is chosen in place
  };
  const part = (id, html, wire) => {
    const draw = (focusKey = null) => {
      const box = $(id, body);
      if (!box) return;
      box.innerHTML = html();
      wire(box, { ...options, redraw: draw });
      restoreTyped(ws, box);
      // Stillness round (8 Dec): the long list of answers gets its height
      // before focus moves. Bounded a frame later, focus scrolled the page
      // to where the unbounded list put the button, and the page then
      // snapped back short (Rename and Show all pulled the page 396 px).
      fitLists(box);
      if (focusKey) box.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
    };
    return draw;
  };
  part('#ctGroups', () => groupsPartHtml(options), wireGroupsPart)();
}
