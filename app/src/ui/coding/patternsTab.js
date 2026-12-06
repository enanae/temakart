// Clusters and topic models as a step (design round 15). The same parts the
// Computational tools screen had (epic H8, H9), drawn on the coding screen
// so a method can name them as a step, such as Nelson's pattern detection.
// The embedding model, unit of analysis and seed stay on the settings
// screen; a line here says which are in use.
import { $, esc } from '../dom.js';
import { clusterPartHtml, wireClusterPart } from '../computerTools/clusterPart.js';
import { topicPartHtml, wireTopicPart } from '../computerTools/topicPart.js';
import { unitName } from '../../core/computerTools.js';

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function renderPatternsTab(body, ws) {
  const { project } = ws;
  const settings = project.computerTools;
  body.innerHTML = `<div class="computerTools inStep">
    <h2 class="toolHead">Clusters and topic models</h2>
    <p class="ctSettingsLine"><span>${esc(capital(unitName(settings.unit)))} · seed ${esc(String(settings.seed))}</span> <button class="btn small show" id="ptSettings" data-focus="ptSettings">Embedding model and settings</button></p>
    <section class="ctPart" id="ctCluster" aria-labelledby="ctClusterTitle"></section>
    <section class="ctPart" id="ctTopic" aria-labelledby="ctTopicTitle"></section>
  </div>`;
  const options = {
    project,
    corpus: ws.corpus,
    fileName: ws.fileName,
    watch: ws.watch,
    inUse: ws.hasMeaning ? ws.modelInUse() : null,
    model: settings.model,
    onChange: () => ws.save(),
    say: (text) => ws.say(text),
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
  part('#ctCluster', () => clusterPartHtml(options, ws.fileName), wireClusterPart)();
  part('#ctTopic', () => topicPartHtml(options, ws.fileName), wireTopicPart)();
  $('#ptSettings', body).onclick = () => ws.method.computerTools();
}
