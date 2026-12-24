// The report's part on possible explanations (abductive analysis, plan 8
// part 3): each explanation, what it was made to explain, how it did on other
// answers, what was decided and why, and the answers that contradict it.
import { esc } from './dom.js';
import { plural } from './plural.js';
import { triedOn, OUTCOME } from '../core/explanations.js';

const OUTCOME_WORDS = { [OUTCOME.KEPT]: 'Kept', [OUTCOME.DROPPED]: 'Dropped' };

// quotesHtml(context, answers, key): the report's own way to show quotes.
export function explanationsHtml(ws, context, quotesHtml) {
  const { project } = ws;
  const shown = (text) => `<span data-own>${esc(project.deid.shown(text, null))}</span>`;
  const items = project.explanations.explanations.map((e) => {
    const { supports, contradicts, unclear } = triedOn(project, e);
    const tested = supports.length + contradicts.length + unclear.length;
    const tally = tested
      ? `Tested on ${plural(tested, 'other answer')}: ${supports.length} fit, ${contradicts.length} contradict${unclear.length ? `, ${unclear.length} cannot tell` : ''}.`
      : 'Not tested on other answers yet.';
    const against = contradicts.map((id) => context.answersById.get(id)).filter(Boolean);
    return `<h5>${shown(e.text)}</h5>
      <p class="small">Would explain ${plural(e.from.length, 'surprising answer')}. ${tally}${e.revised ? ` Changed ${plural(e.revised, 'time')}.` : ''}</p>
      ${e.outcome ? `<p class="small"><b>${OUTCOME_WORDS[e.outcome]}</b>${e.why ? `: ${shown(e.why)}` : ''}</p>` : ''}
      ${against.length ? `<p class="small">Answers that contradict it:</p>${quotesHtml(context, against, `explain-${e.id}`)}` : ''}`;
  }).join('');
  return `<section class="reportCat" aria-labelledby="extraExplanations"><h4 id="extraExplanations">Possible explanations</h4>${items || '<p class="small">No explanation written yet. Add one in the step “Possible explanations”.</p>'}</section>`;
}
