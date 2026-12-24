// Quantitative content analysis: a code that is not in the codebook, once the
// final coding has begun. Plan 4, week 3 asked where the answers are coded;
// plan 6, week 4 (quantitative teacher) says in the question itself what
// adding one means, and asks in the codebook too. It asks and never stops:
// the person can always add the code (Krippendorff 2019 and Neuendorf 2017
// test reliability with the codebook that is used).
import { $, esc } from '../dom.js';
import { AFTER_TEST } from '../../core/codeCards.js';
import { isReadForCoding } from '../../core/readForCoding.js';

const FINAL_CODING = 'readCode';
const CODES_WITH_IT = [FINAL_CODING, 'codeCards'];

function finalCodingBegun(ws) {
  const { project } = ws;
  const last = ws.routeNav.steps.findLast(({ tool }) => tool === FINAL_CODING);
  if (project.laterAnswers.size || project.workedSteps.has(last?.label)) return true;
  const sample = new Set(project.coders.sample?.ids ?? []);
  return Boolean(project.coders.tested) && ws.answers.some(({ id }) => !sample.has(id) && isReadForCoding(project, id));
}

// Whether adding this name has to be asked about on the open step.
export function asksBeforeAdding(ws, typed) {
  const name = typed.trim();
  const tool = ws.routeNav?.step?.tool;
  if (!name || ws.project.method?.id !== 'quant' || !CODES_WITH_IT.includes(tool) || ws.project.findCode(name)) return false;
  return tool === FINAL_CODING || finalCodingBegun(ws);
}

// Plan 7: the test that can cover it is the one on the final coding.
export const whatAddingMeans = (project) => `Adding it changes the codebook: check the answers already coded for it, then test ${project.finalCoders.tested ? 'the final coding again' : 'agreement with it'} in “Reliability after coding (final)”.`;

// Asks in the field's own error line. add(name): adds the code; back(): the
// field, to choose a code that is in the codebook.
export function askBeforeAdding(ws, line, typed, { add, back }) {
  const name = typed.trim();
  const means = whatAddingMeans(ws.project);
  line.innerHTML = `<span class="askTitle">“${esc(name)}” is not in the codebook.</span><span class="askMeans">${means}</span><span class="nav"><button type="button" class="btn small main" id="codeFromBook" data-focus="codeFromBook">Use a code from the codebook</button><button type="button" class="btn small" id="addToCodebook" data-focus="addToCodebook">Add to the codebook</button></span>`;
  $('#codeFromBook', line).onclick = () => { line.textContent = ''; back(); };
  $('#addToCodebook', line).onclick = () => {
    ws.project.codeCards.set(name, 'origin', AFTER_TEST);
    ws.project.history.add(`Added “${name}” to the codebook after the coding of all answers had begun${ws.project.coders.tested ? ' and after the reliability test' : ''}`);
    line.textContent = '';
    add(name);
  };
  ws.say(`“${name}” is not in the codebook. ${means}`);
}
