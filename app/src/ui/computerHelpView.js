// Design round 29 (7 Dec 2026): computer help in one home. The Method
// panel says, for the project's method, that there is no chatbot, when the
// computer suggests (a line of three stops in time order), and where each
// computational tool in use can mislead. The longer story with its sources
// is in the panel's Help. The method page shows the same three stops, small,
// on every choice, so a student can see how much the computer does before
// choosing. Tools are still added and taken out only on the route line.
import { esc } from './dom.js';
import { STOPS, MISLEADS, MISLEAD_SOURCES, misleadsOf } from '../core/computerHelp.js';
import { toolById } from '../core/methods.js';

const stopWords = (ids) => STOPS.filter((s) => ids.includes(s.id)).map((s) => s.name.toLowerCase()).join(', ');

// The small mark on a method choice: three dots, the stops it covers
// filled. Its words are the choice's description for screen readers (the
// button's aria-describedby names `id`), so the choice's name stays its
// own words; the key above the list says it once for everyone.
export function stopDotsHtml(ids, id) {
  const dots = STOPS.map((s) => `<i${ids.includes(s.id) ? ' class="on"' : ''}></i>`).join('');
  return `<span class="stopDots" aria-hidden="true">${dots}</span><span class="srOnly" id="${esc(id)}" aria-hidden="true">The computer suggests: ${esc(stopWords(ids))}.</span>`;
}

// The line with its three stops named; `here` is filled. As an ordered
// list, so a screen reader hears the three in order and which is yours.
export function stopLineHtml(here = null, { label = 'When the computer suggests' } = {}) {
  const items = STOPS.map((s) => `<li class="${s.id === here ? 'on' : ''}">${s.id === here ? `<b>${esc(s.name)}</b><span class="srOnly"> (your method)</span>` : esc(s.name)}</li>`).join('');
  return `<ol class="stopLine" aria-label="${esc(label)}">${items}</ol>`;
}

function sourcesHtml() {
  const rows = MISLEAD_SOURCES.map(([what, text, cite]) => `<li><b>${esc(what)}.</b> ${esc(text)} <span class="small">(${esc(cite)})</span></li>`).join('');
  return `<div data-help="Computational tools and bias"><p>Computer first is what Carlsen and Ralund (2022) call computer-led analysis; while you read, computer-assisted. What the computer cannot do for you: decide what a code means, see irony, or say when you have read enough.</p><ul>${rows}</ul></div>`;
}

// here: the method's stop; isOn(id): the tool is in use. explain: the
// explanation of how similar answers are found (a folded section), when the
// workspace can draw it.
export function computerHelpHtml({ here, isOn, explain = '' }) {
  const rows = misleadsOf(isOn).map((id) => `<li><b>${esc(toolById(id).name)}</b><span class="small">Can mislead: ${esc(MISLEADS[id])}</span></li>`).join('');
  return `<section class="compHelp" aria-labelledby="compHelpHead">
    <h3 id="compHelpHead">Computational tools</h3>
    <p class="small">No chatbot (generative AI): an embedding model, clustering and word counts, all on this computer. When the computer suggests in your method:</p>
    ${stopLineHtml(here)}
    ${rows ? `<ul class="misleads">${rows}</ul>` : ''}
    ${explain}
    <p><button class="btn small show" id="howModel" data-focus="howModel">Embedding model and settings</button></p>
    ${sourcesHtml()}
  </section>`;
}
