// From a quote to its answer, and back to the text (backlog 14.4). An answer
// opened from the report stands in a reading step; the button beside that
// step's title goes back to the paragraph the person was writing.
import { $ } from '../dom.js';
import { resumeWriting } from '../reportWriting.js';

const ID = 'backToWriting';

// The report step is about to be left for an answer.
export function rememberWayBack(ws) {
  const { current, step } = ws.routeNav;
  if (step?.tool !== 'report') return;
  const scroll = ws.quoteOpen ? ws.quoteOpenedFrom?.scroll : globalThis.scrollY;
  ws.quoteOpen = null; // back again, the person goes on writing
  ws.wayBack = { step: current, label: step.label, scroll: scroll ?? 0 };
}

function goBack(ws) {
  const { step, scroll } = ws.wayBack;
  ws.routeNav.open(step, ws);
  globalThis.scrollTo?.(0, scroll);
  resumeWriting(ws);
}

// Drawn with each draw of a step (routeBar.js follow); gone once another step
// is opened.
export function drawWayBack(ws) {
  const moves = $('#stepHead .stepMoves', ws.container);
  const shown = $(`#${ID}`, ws.container);
  if (!ws.wayBack || ws.routeNav.current === ws.wayBack.step) { ws.wayBack = null; shown?.remove(); return; }
  if (shown || !moves) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = ID;
  button.className = 'btn small back';
  button.dataset.focus = ID;
  button.textContent = `← Back to ${ws.wayBack.label}`;
  button.onclick = () => goBack(ws);
  moves.prepend(button);
}
