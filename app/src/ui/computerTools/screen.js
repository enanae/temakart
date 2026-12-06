// Epic H7: the screen for the embedding model and the settings every
// computational result depends on (unit of analysis, seed), and the
// models not offered. It opens from the Method panel and covers the
// workspace, like the method screen.
//
// Design round 15 (6 Dec 2026): clustering and topic models moved to a
// step of their own (ui/coding/patternsTab.js, tool "patterns"), so a
// method can name them and the Method panel offers them.
import { $ } from '../dom.js';
import { modelPartHtml, wireModelPart, modelShortHtml, wireModelShort } from './modelPart.js';
import { notOfferedHtml } from './notOffered.js';
import { helpButtonHtml, helpPanelHtml, fillHelp } from '../help.js';

// options: {
//   project, corpus (its vectors are there once the file is read), fileName,
//   models: a promise of [{ model, manifest }] (every model this build ships),
//   inUse: the id of the model that read the file, or null while it reads,
//   watch: the page's NetworkWatch, for the background jobs,
//   onSwitchModel(id): read the file again with another model,
//   onChange(): the project changed, so it is saved,
//   onBack(): back to the workspace,
// }
export function renderComputerTools(container, options) {
  container.innerHTML = `<section class="computerTools">
    <h1 tabindex="-1">Embedding model and settings</h1>
    <p class="lede">Everything runs on this computer; no text is sent anywhere.</p>
    <div class="nav"><button class="btn" id="ctBack" data-focus="ctBack">Back to my work</button>${helpButtonHtml('ctHelp')}</div>
    ${helpPanelHtml('ctHelp')}
    <p data-help="">These settings are written in the audit trail, so that you can describe and repeat the analysis: the same settings produce the same result again. Clustering and topic models are a step of their own, “Clusters and topic models”, which a method can include.</p>
    <section class="ctPart" id="ctModel" aria-labelledby="ctModelTitle"></section>
    ${notOfferedHtml()}
    <p class="srOnly" role="status" id="ctSay"></p>
  </section>`;
  const screen = $('.computerTools', container);
  // A finished run is read out (walk of 5 Dec, T3): the part's own status
  // line is gone once the result is drawn.
  options = { ...options, say: (text) => { $('#ctSay', container).textContent = text; } };
  const model = () => options.project.computerTools.model;
  const part = (id, html, wire) => {
    const draw = (focusKey = null) => {
      const box = $(id, container);
      box.innerHTML = html();
      const wired = wire(box, { ...options, model: model(), redraw: draw });
      fillHelp($('#ctHelp', container), $('#ctHelpBtn', container), screen);
      if (focusKey) box.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
      return wired;
    };
    return draw;
  };
  // A new unit or seed changes what the other parts say and run on.
  // Once the file is read, the model part folds to one line, so the tools
  // are on the first screen (walk of 5 Dec, T1). It opens on a press.
  let modelOpen = !options.inUse;
  const drawModel = part('#ctModel',
    () => (modelOpen ? modelPartHtml(options) : modelShortHtml(options)),
    (box, o) => (modelOpen
      ? wireModelPart(box, { ...o, onChange: () => { options.onChange(); } })
      : wireModelShort(box, {
        onOpen: () => {
          modelOpen = true;
          // The models are listed once their files are found, so focus waits.
          Promise.resolve(drawModel()).then(() => $('[data-focus="ctModel-chosen"]', container)?.focus());
        },
      })));
  drawModel(); // Design round 23: each draw fills Help from the parts' explanations.
  $('#ctBack', container).onclick = options.onBack;
  // Escape goes back to the work, as on the method screen (walk of 5 Dec,
  // T2). A field that uses Escape itself stops it first.
  screen.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); options.onBack(); }
  });
  $('h1', container).focus({ preventScroll: true });
}
