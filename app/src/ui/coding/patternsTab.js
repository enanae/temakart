// Clusters and topic models as a step (design round 15), such as Nelson's
// pattern detection. Design round 30: one part, groups of answers to read,
// with the run's settings as one sentence (ui/computerTools/groupsPart.js).
import { $ } from '../dom.js';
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
      if (focusKey) box.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
    };
    return draw;
  };
  part('#ctGroups', () => groupsPartHtml(options), wireGroupsPart)();
}
