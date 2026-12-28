// What stands above the open answer: who gave it, and what was asked.
import { esc } from '../../dom.js';
import { memoButtonHtml } from '../../memoBlock.js';
import { promptName } from './scope.js';

// Plan 5, week 3: what the student was asked, in the file's own words
// (knowledge in the world, Norman 2013). A numbered question keeps its
// number beside the student and has its wording under it. In the list of
// short answers the Read list names it when only one question is read; when
// all are, it stands on the answer (plan 10: "surprisingly different" can
// answer the question about benefits or the one about drawbacks).
export function answerHead(ws, { inList }) {
  if (inList && ws.project.codingQuestion !== null) return `${whoLine(ws, metaLine(ws))}${criterionLine(ws)}`;
  const { question } = ws.answer(ws.current);
  const name = promptName(ws, question);
  const wording = ws.corpus.questionWording(question);
  const asked = wording ? `<p class="asked">${esc(wording)}</p>` : name ? `<div><span class="prompt">${esc(name)}</span></div>` : '';
  return `${whoLine(ws, metaLine(ws, wording ? name : ''))}${criterionLine(ws)}${asked}`;
}

// The way to a memo on the answer stands beside whose answer it is: under the
// answer's codes it was below the window's edge (backlog 21.3).
function whoLine(ws, meta) {
  const about = { kind: 'answer', ref: ws.answer(ws.current).id };
  return `<div class="thingHead"><div class="meta">${meta}</div>${memoButtonHtml([about], ws.memosAbout(about))}</div>`;
}

function metaLine(ws, question = '') {
  const who = `${ws.studentName(ws.current)}${question ? ` · ${question}` : ''}`;
  if (ws.groupsShownHere()) return esc(`${who}${ws.groupsLine(ws.answer(ws.current))}`);
  const hidden = ws.hidden.length ? ` · ${ws.hidden.map((h) => h.toLocaleLowerCase()).join(' and ')} hidden while you code` : '';
  return esc(`${who}${hidden}`);
}

// Backlog 1.10 (round 17 cause 3; design round "Done enough to move on",
// F): Mayring codes each answer against the selection criterion, so in
// his inductive kind the criterion stays in sight while coding, one line.
// The level of abstraction decides how the category is worded, so it
// stands under it (plan 5, week 6, asked for by the teacher of the method).
function criterionLine(ws) {
  if (ws.project.method?.kind !== 'mayringInductive') return '';
  const text = ws.project.selection?.criterion?.trim(), level = ws.project.selection?.abstraction?.trim();
  return `<p class="small criterionLine"><b>Selection criterion:</b> ${text ? esc(text) : '<span class="soft">not written yet</span>'}</p>${level ? `<p class="small criterionLine"><b>Level of abstraction:</b> ${esc(level)}</p>` : ''}`;
}
