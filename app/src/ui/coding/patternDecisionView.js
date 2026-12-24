// Plan 8 part 3 (option C1): what becomes of a pattern after its two checks.
// A pattern the computer cannot find may still be there (Nelson 2020 confirms
// patterns; a failed classifier is not a failed pattern), so the researcher
// decides, and says why.
import { $, $$, esc } from '../dom.js';
import { PATTERN_CHOICE } from '../../core/patterns.js';

export const CHOICE_NAMES = Object.freeze({
  [PATTERN_CHOICE.CONFIRMED]: 'Confirmed',
  [PATTERN_CHOICE.READING]: 'Found by reading, not confirmed',
  [PATTERN_CHOICE.REJECTED]: 'Rejected',
});

// Confirming against the test, or without it, is allowed; the reason is asked.
function whyWords({ decision, test }) {
  if (decision.choice !== PATTERN_CHOICE.CONFIRMED || test?.pass) return 'Why';
  return test ? 'Why, although the computer could not find it' : 'Why, although the test was not run';
}

export function patternDecisionHtml(pattern) {
  const { choice = null, why = '' } = pattern.decision ?? {};
  const buttons = Object.entries(CHOICE_NAMES).map(([id, name]) => `<button class="btn small${choice === id ? ' decide on' : ''}" data-pattern-choice="${id}" data-focus="choice-${id}" aria-pressed="${choice === id}">${name}</button>`).join('');
  return `<section class="patternDecision" aria-labelledby="patternDecisionHead"><h3 class="small" id="patternDecisionHead">Your decision on this pattern</h3>
    <div class="nav" role="group" aria-labelledby="patternDecisionHead">${buttons}</div>
    ${choice ? `<label class="whyNote"><span class="small">${whyWords(pattern)}</span><textarea class="field" id="patternWhy" data-focus="patternWhy" rows="2">${esc(why)}</textarea></label>` : ''}</section>`;
}

export function wirePatternDecision(body, ws, pattern) {
  if (!pattern) return;
  for (const button of $$('[data-pattern-choice]', body)) button.onclick = () => {
    const chosen = button.dataset.patternChoice;
    const undone = pattern.decision?.choice === chosen;
    if (undone) delete pattern.decision;
    else pattern.decision = { choice: chosen, why: pattern.decision?.why ?? '', at: Date.now() };
    ws.project.history.add(`Pattern confirmation, “${pattern.name}”: ${undone ? 'decision removed' : CHOICE_NAMES[chosen].toLowerCase()}`);
    ws.focusNext(undone ? button.dataset.focus : 'patternWhy');
    ws.changed();
    ws.say(undone ? 'Decision removed.' : `${CHOICE_NAMES[chosen]}.`);
  };
  const why = $('#patternWhy', body);
  if (why) why.onchange = () => {
    pattern.decision.why = why.value.trim();
    ws.project.history.add(`Pattern confirmation, “${pattern.name}”: wrote why`, { note: pattern.decision.why });
    ws.save();
  };
}
