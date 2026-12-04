// Compare coders (epic F, option 2 of the E, F and computer tools sketch):
// the three parts of working with a second coder, in order. 1 share the
// codebook (saved on the Codebook step, one way per job), 2 code alone and
// save a coding file, 3 bring in the partner's coding file and compare.
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { lookedAt } from '../../core/coders.js';

const coding = (ws) => ws.routeNav.nameOf(['readCode'], 'the coding step');
const codebook = (ws) => ws.routeNav.nameOf(['codeCards'], 'the Codebook step');

function reportHtml(ws) {
  const r = ws.codersReport;
  if (!r) return '';
  const close = '<button class="btn small" id="codersClose" data-focus="codersClose">Close</button>';
  if (r.error) return `<div class="notice" role="alert"><span>${esc(r.error)}</span>${close}</div>`;
  if (r.saved) return `<div class="notice" role="status"><span>Saved “${esc(r.saved)}” to your downloads. Give it to your partner.</span>${close}</div>`;
  const { fileName, answers, codes } = r.restored;
  return `<div class="notice" role="status"><span>Brought back “${esc(fileName)}”: ${plural(answers, 'answer')} and ${plural(codes, 'code')} given. You can go on coding where you left off.</span>${close}</div>`;
}

function sharePart(ws) {
  return `<li class="coderPart"><h3>Share the codebook</h3>
    <p>Start from the same codes, definitions and coding rules. You save the codebook file on ${codebook(ws)}, and your partner brings it in there.</p>
    <div class="nav"><button class="btn small go" id="toBook" data-focus="toBook">Go to ${codebook(ws)}</button></div></li>`;
}

function savePart(ws) {
  const seen = lookedAt(ws.project).filter((id) => ws.indexById.has(id)).length;
  return `<li class="coderPart"><h3>Code alone, then save your coding file</h3>
    <p>Code in ${coding(ws)} without looking at your partner’s codes. When you are done, save your coding file and give it to your partner. It holds, for the ${plural(seen, 'answer')} you have looked at, the answer id, a fingerprint of the answer and your codes. It never holds interview text or memos.</p>
    <label class="cardField"><span>Your name or initials, so the two files can be told apart</span>
      <input class="field" id="coderName" data-focus="coderName" value="${esc(ws.project.coders.me)}" autocomplete="off" maxlength="40"></label>
    <div class="nav"><button class="btn small make" id="saveCoding" data-focus="saveCoding"${seen ? '' : ' disabled'}>Save my coding file</button>
      <label class="btn small fileBtn">Bring back my own coding file
        <input type="file" id="ownCodingFile" data-focus="ownCodingFile" accept=".xlsx" class="srOnly"></label></div>
    <p class="small">${seen ? '' : `Code a few answers in ${coding(ws)} first. `}On a computer that does not keep your work, such as a shared lab PC, the coding file is the only thing you need to keep: bring it back here next time.</p></li>`;
}

function comparePart() {
  return `<li class="coderPart"><h3>Compare your coding</h3>
    <p class="small">Bringing in your partner’s coding file and going through the answers you coded differently comes in the next update.</p></li>`;
}

export function renderCodersTab(body, ws) {
  const step = ws.routeNav.step?.tool === 'intercoder' ? ws.routeNav.step.label : 'Intercoder reliability';
  body.innerHTML = `${reportHtml(ws)}<div class="cmpTop"><div><h2>${esc(step)}</h2>
    <span class="small">Two coders code the same answers alone, then compare. The files go between you the way you already share documents; this app sends nothing.</span></div></div>
    <ol class="coderParts">${sharePart(ws)}${savePart(ws)}${comparePart(ws)}</ol>`;
  $('#codersClose', body)?.addEventListener('click', () => ws.closeCodersReport());
  $('#toBook', body).onclick = () => ws.showTab('codebook', 'panel-share');
  const name = $('#coderName', body);
  name.onchange = () => ws.setCoderName(name.value);
  name.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); name.blur(); } };
  $('#saveCoding', body).onclick = () => { ws.setCoderName(name.value); ws.saveCodingFile(); };
  const own = $('#ownCodingFile', body);
  own.onchange = async () => {
    const [file] = own.files;
    if (file) ws.bringBackOwnCoding(file.name, await file.arrayBuffer());
  };
}
