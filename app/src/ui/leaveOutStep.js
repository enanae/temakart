// A step left out on purpose (backlog 29.1 and 29.3, 29 Dec 2026). "Not yet"
// and "not needed" looked the same, so the list and the report counted a
// decision as a gap. The decision is made where the need is felt, in the
// warning on leaving the step (Norman 2013: knowledge in the world). In the
// design walk 12 of 15 simulated users would only accept a reason they can
// leave empty. Any step can be left out; the report then says so.
import { $, esc } from './dom.js';
import { keepTyped, usesTyped } from './typedFields.js';
import { isLeftOut, reasonLeftOut } from './passedSteps.js';

// Takes the place of the warning's words. leaveOut(reason): what Leave out
// does; cancel(): back to the step.
export function askReason(box, name, { leaveOut, cancel }) {
  box.innerHTML = `<p><b>${esc(name)}</b></p><label class="small" for="leaveOutReason">Reason for leaving it out (optional)</label>
    <textarea class="field" id="leaveOutReason" rows="2" data-focus="leaveOutReason" ${keepTyped(name)}></textarea>
    <p class="small">The report, the methods section draft and the audit trail show your reason. You can include the step again at any time.</p>
    <div class="nav"><button class="btn small go" id="leaveOutYes" data-focus="leaveOutYes" ${usesTyped('leaveOutReason')}>Leave out</button><button class="btn small" id="leaveOutNo" data-focus="leaveOutNo">Cancel</button></div>`;
  const reason = $('#leaveOutReason', box);
  $('#leaveOutYes', box).onclick = (event) => leaveOut(reason.value, event);
  $('#leaveOutNo', box).onclick = cancel;
  reason.focus();
}

export function leaveStepOut(ws, at, reason) {
  const { label } = ws.routeNav.steps[at];
  ws.undoPoint?.();
  ws.project.leaveOutStep(label, reason);
  ws.save();
  ws.say(`Left out ${label}.`);
}

function includeStep(ws, { label }) {
  ws.undoPoint?.();
  ws.project.includeStep(label);
  ws.save();
  ws.render();
  $('#stepName', ws.container)?.focus({ preventScroll: true });
  ws.say(`${label} is one of your steps again.`);
}

// The line on the step's own page: that it is left out, why, and the way back.
export function markLeftOut(container, ws, step) {
  const head = $('#stepHead', container);
  $('#stepLeftOut', container)?.remove();
  if (!head || !isLeftOut(ws, step)) return;
  const reason = ws.project.deid.shown(reasonLeftOut(ws, step), null);
  const line = document.createElement('div');
  line.id = 'stepLeftOut';
  line.className = 'stepLeftOut small';
  line.innerHTML = `<span>You left this step out${reason ? `: <span data-own>${esc(reason)}</span>` : '.'}</span> <button class="btn small" id="includeStep" data-focus="includeStep">Include this step</button>`;
  head.append(line);
  $('#includeStep', line).onclick = () => includeStep(ws, step);
}
