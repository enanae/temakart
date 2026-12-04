// Epic H3: "I'm not sure". Three plain questions, each answer with the
// field's term under it. The result names a method, says why in one
// sentence, and names one that is also close. Either opens the method
// screen with that method picked, so the kind can still be chosen.
import { $, $$, esc } from './dom.js';
import { QUESTIONS, suggestMethod, SKIPPED } from '../core/methodQuestions.js';
import { methodById } from '../core/methods.js';

function questionHtml({ id, text, answers }) {
  const options = answers.map((a) => `<label class="ask"><input type="radio" name="${id}" value="${a.id}">
      <span><b>${esc(a.text)}</b><span class="small">${esc(a.term)}</span></span></label>`).join('');
  return `<fieldset class="askGroup"><legend>${esc(text)}</legend>${options}</fieldset>`;
}

function resultHtml(result) {
  const method = methodById(result.method);
  const close = methodById(result.close);
  return `<h2>${esc(method.name)}</h2><p>${esc(result.why)}</p>
    <p class="small">Also close: ${esc(close.name)}. ${esc(close.line)}.</p>
    <div class="nav"><button class="btn" id="useSuggested">Use ${esc(method.name.toLocaleLowerCase())}</button>
    <button class="btn ghost" id="useClose">Use ${esc(close.name.toLocaleLowerCase())}</button></div>`;
}

// onPick({ method, kind, help, note }): open the method screen with this
// method picked. onBack(): back to the list, nothing picked.
export function renderNotSureScreen(container, { onPick, onBack }) {
  container.innerHTML = `<section class="methodChoice notSure">
    <h1>Find your method</h1>
    <p class="lede">Three questions. Each answer shows the term your field uses for it, so you can name your method in your method section.</p>
    ${QUESTIONS.map(questionHtml).join('')}
    <section class="mthDetail askResult" id="askResult" aria-live="polite"><p class="small">Answer the three questions to see the method that fits.</p></section>
    <div class="nav startNav">
      <button class="btn ghost" id="skipQuestions">Skip the questions</button>
      <button class="btn ghost" id="backToList">Back to the list</button>
    </div>
  </section>`;

  const resultBox = $('#askResult', container);
  const answer = (id) => $(`input[name="${id}"]:checked`, container)?.value;
  const show = () => {
    const answers = Object.fromEntries(QUESTIONS.map((q) => [q.id, answer(q.id)]));
    if (Object.values(answers).some((a) => !a)) return;
    const result = suggestMethod(answers);
    resultBox.innerHTML = resultHtml(result);
    $('#useSuggested', resultBox).onclick = () => onPick({ ...result, note: result.why });
    $('#useClose', resultBox).onclick = () => onPick({ method: result.close, kind: null, help: result.help, note: null });
  };
  for (const radio of $$('input[type=radio]', container)) radio.onchange = show;
  $('#skipQuestions', container).onclick = () => onPick({
    ...SKIPPED,
    note: 'You skipped the questions, so this starts with inductive qualitative content analysis, a common first choice. You can pick another method here.',
  });
  $('#backToList', container).onclick = onBack;
  $('h1', container).setAttribute('tabindex', '-1');
  $('h1', container).focus();
}
