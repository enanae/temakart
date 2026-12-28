// Design round 53 (option 2B): the Hypotheses step of quantitative content
// analysis, just before "Code all answers". A hypothesis is built from what
// the tables can show, as one sentence of three menus (the variable or
// code, what it differs by, the question), so it always names a table the
// Compare step can test (direct manipulation, guideline 5). With none, the
// person says "Describe only, no tests" in one press. Each change is dated
// in the audit trail (Riffe, Lacy, Watson and Fico 2019, ch. 3).
import { $, $$, esc } from '../dom.js';
import { keepTyped } from '../typedFields.js';
import { measures } from '../../core/variables.js';
import { attachCodeSuggest } from '../codeSuggest.js';
import { hypothesisText, codingAllBegun } from '../../core/hypotheses.js';

const day = (time) => new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

export function questionsOf(ws) {
  return [...new Set(ws.answers.map((a) => a.question).filter((q) => q !== undefined && q !== null && q !== ''))];
}
const questionName = (ws, q) => ws.corpus.questionName?.(q) || String(q);

const codingBegun = (ws) => codingAllBegun(ws.project, ws.answers);

function itemHtml(h) {
  const late = h.afterCoding ? ' <span class="tag lateTag">written after coding all answers began</span>' : '';
  return `<li class="hypothesis"><b>H${h.number}</b> <span>${esc(hypothesisText(h))}</span>
    <span class="small">${h.expect ? `Expected: ${esc(h.expect)} · ` : ''}written ${day(h.at)}${late}</span>
    <button class="btn small away" data-remove-h="${esc(h.id)}" data-focus="removeH-${esc(h.id)}">Remove</button></li>`;
}

function formHtml(ws, list) {
  const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
  // Round 20 (cause 3): in a priori coding the hypotheses come before the
  // codebook, so the variable is typed, or picked from the codes there are;
  // a new name becomes a codebook entry to define in the next step.
  const groups = ws.hidden.map((name) => option(`by:${name}`, name));
  if (ws.hidden.length > 1) groups.push(option(`by:${ws.hidden.join('\n')}`, ws.hidden.join(' and ')));
  const codes = list.map((m) => option(`m:${m.id}`, `${m.name}${m.yesNo ? ' (code)' : ''}`));
  const by = `${groups.length ? `<optgroup label="Group columns">${groups.join('')}</optgroup>` : ''}<optgroup label="${list.length ? 'Another code or variable' : 'Another variable'}">${codes.join('')}</optgroup>`;
  const questions = questionsOf(ws);
  const inQuestion = questions.length > 1 ? `<span>in</span><label class="srOnly" for="hQuestion">Question</label><select id="hQuestion" class="field" data-focus="hQuestion">${questions.map((q) => option(`q:${q}`, questionName(ws, q))).join('')}</select>` : '';
  // Plan 4, week 3 (teachers, two rounds): before the codebook exists a
  // hypothesis names a variable from theory, not a code (Riffe and
  // colleagues 2019, ch. 3); codes are asked for once there are some.
  const what = list.length ? 'Variable or code' : 'Variable';
  return `<form class="hypothesisAdd" id="hypothesisAdd">
      <div class="sentence"><label class="srOnly" for="hMeasure">${what}</label><input id="hMeasure" class="field" data-focus="hMeasure" ${keepTyped()} placeholder="${what}" autocomplete="off">
      <span>differs by</span><label class="srOnly" for="hBy">Group column or another code</label><select id="hBy" class="field" data-focus="hBy">${by}</select>${inQuestion}</div>
      <label for="hExpect" class="small">What you expect <span class="small">(optional)</span></label>
      <input id="hExpect" class="field" data-focus="hExpect" ${keepTyped()} autocomplete="off">
      <div class="nav"><button class="btn make" type="submit" id="addHypothesis" data-focus="addHypothesis">Add hypothesis</button>${!ws.project.hypotheses.size ? '<button class="btn" type="button" id="describeOnly" data-focus="describeOnly">Describe only, no tests</button>' : ''}</div>
      <p class="formError" id="hypothesisError" role="alert"></p></form>`;
}

export function renderHypothesesTab(body, ws) {
  const book = ws.project.hypotheses;
  const list = measures(ws.project);
  const head = '<h2 class="toolHead">Hypotheses</h2>';
  const help = `<p data-help="">Riffe et al. (2019) and Neuendorf (2017) write the hypotheses before the main coding, and test those. In Counts per code per group, the table a hypothesis names shows its test; with more than one, the p-values are adjusted for the number of planned tests (Holm 1979). Every other table shows shares with 95 % intervals, and a test only if you ask for it, labelled exploratory, as it was not planned. A hypothesis written after coding all answers began is kept and marked so in the report.</p>`;
  const describe = book.describeOnly
    ? `<div class="describeState"><p><b>Describe only.</b> <span class="small">Chosen ${day(book.describeOnly)}. The tables in Counts per code per group show shares with 95 % intervals, and no tests.</span></p>
        <div class="nav"><button class="btn" id="undoDescribe" data-focus="undoDescribe">Write hypotheses instead</button></div></div>`
    : '';
  body.innerHTML = `<div class="box preStep hypothesisStep">${head}
    <p class="small" id="hypothesisHelp">What will you test? ${list.length ? '' : 'A variable is something you count in the answers, such as their tone. '}Write one sentence per hypothesis, before you code all answers.</p>${help}
    ${book.size ? `<ol class="hypothesisList">${book.hypotheses.map(itemHtml).join('')}</ol>` : ''}
    ${describe || formHtml(ws, list)}
    <p class="srOnly" id="hypothesisSay" aria-live="polite"></p></div>`;
  wire(body, ws);
}

function wire(body, ws) {
  const form = $('#hypothesisAdd', body);
  attachCodeSuggest($('#hMeasure', body), () => measures(ws.project).map((m) => m.name));
  if (form) form.onsubmit = (event) => {
    event.preventDefault();
    const list = measures(ws.project);
    const typed = $('#hMeasure', body).value.trim();
    const found = list.find((m) => m.name.toLocaleLowerCase() === typed.toLocaleLowerCase());
    const byValue = $('#hBy', body).value;
    const against = byValue.startsWith('m:') ? list.find((m) => m.id === byValue.slice(2)) : null;
    const questionValue = $('#hQuestion', body)?.value ?? null;
    const question = questionValue ? questionsOf(ws).find((q) => `q:${q}` === questionValue) ?? null : null;
    try {
      if (!typed) throw new Error('Type or choose what is counted first.');
      if (!byValue) throw new Error('Choose a group column or a code to compare by.');
      const measure = found ?? { id: `code:${ws.project.defineCode(typed)}`, name: typed };
      const h = ws.project.addHypothesis({
        measure: measure?.id, measureName: measure?.name, by: against ? null : byValue.slice(3).split('\n'),
        against: against?.id ?? null, againstName: against?.name ?? '', question, questionName: question === null ? '' : questionName(ws, question),
        expect: $('#hExpect', body).value,
      }, { afterCoding: codingBegun(ws) });
      ws.focusNext('hMeasure');
      ws.changed();
      ws.say(`H${h.number} added.`);
    } catch (error) {
      $('#hypothesisError', body).textContent = error.message;
    }
  };
  $('#describeOnly', body)?.addEventListener('click', () => {
    ws.project.setDescribeOnly(true);
    ws.focusNext('undoDescribe');
    ws.changed();
    ws.say('Describe only: no tests planned.');
  });
  $('#undoDescribe', body)?.addEventListener('click', () => {
    ws.project.setDescribeOnly(false);
    ws.focusNext('hMeasure');
    ws.changed();
  });
  for (const button of $$('[data-remove-h]', body)) button.onclick = () => {
    const h = ws.project.removeHypothesis(button.dataset.removeH);
    ws.focusNext('hMeasure');
    ws.changed();
    if (h) ws.say(`H${h.number} removed.`);
  };
}
