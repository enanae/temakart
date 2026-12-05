// Epic H7 to H9: the Computer tools screen. One place for every technical
// setting and result, closed until asked for: it opens from the Method
// panel, or right after choosing "I'll choose the tools myself" (option 2
// of the 4 Dec sketch; fine for all 19 simulated users, where a section of
// the Method panel and settings spread over the steps each left 5 with a
// snag). It covers the workspace, like the method screen.
//
// Each part says what it needs from this computer and has its own Run
// button. Results are computer suggestions: grey dashed, a count and
// typical words, never a name or a colour.
import { $ } from '../dom.js';
import { modelPartHtml, wireModelPart } from './modelPart.js';
import { clusterPartHtml, wireClusterPart } from './clusterPart.js';
import { topicPartHtml, wireTopicPart } from './topicPart.js';
import { notOfferedHtml } from './notOffered.js';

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
    <h1 tabindex="-1">Computer tools</h1>
    <p class="lede">Settings and results for analysis by computer, so that you can describe and repeat it. Everything runs on this computer; no text is sent anywhere. Results are computer suggestions: read them and decide what, if anything, they mean.</p>
    <div class="nav"><button class="btn" id="ctBack" data-focus="ctBack">Back to my work</button></div>
    <section class="ctPart" id="ctModel" aria-labelledby="ctModelTitle"></section>
    <section class="ctPart" id="ctCluster" aria-labelledby="ctClusterTitle"></section>
    <section class="ctPart" id="ctTopic" aria-labelledby="ctTopicTitle"></section>
    ${notOfferedHtml()}
  </section>`;
  const model = () => options.project.computerTools.model;
  const part = (id, html, wire) => {
    const draw = (focusKey = null) => {
      const box = $(id, container);
      box.innerHTML = html();
      wire(box, { ...options, model: model(), redraw: draw });
      if (focusKey) box.querySelector(`[data-focus="${CSS.escape(focusKey)}"]`)?.focus();
    };
    return draw;
  };
  const drawCluster = part('#ctCluster', () => clusterPartHtml(options, options.fileName), wireClusterPart);
  const drawTopic = part('#ctTopic', () => topicPartHtml(options, options.fileName), wireTopicPart);
  // A new unit or seed changes what the other parts say and run on.
  const drawModel = part('#ctModel', () => modelPartHtml(options), (box, o) => wireModelPart(box, { ...o, onChange: () => { options.onChange(); drawCluster(); drawTopic(); } }));
  drawModel();
  drawCluster();
  drawTopic();
  $('#ctBack', container).onclick = options.onBack;
  $('h1', container).focus({ preventScroll: true });
}
