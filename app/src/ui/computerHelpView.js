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

// Round 13 (7 Dec 2026): on a method choice, when the computer suggests,
// in words. The three dots and their key above the list read as a slider
// and as page dots to every fresh reader, on the screen with the most at
// stake; words need no key.
// Round 20 (cause 3): "after you code" made a reflexive reader ask whether
// the computer steps in; at this stop it shows things only when you open
// them (core/computerHelp.js stopFrom), so the words say that.
const STOP_WORDS = { first: 'first', while: 'while you read', after: 'when you ask' };
export function stopWordsHtml(ids) {
  const words = STOPS.filter((s) => ids.includes(s.id)).map((s) => STOP_WORDS[s.id]);
  if (!words.length) return '';
  const list = words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0];
  return `<span class="small stopWords">Computer suggests ${esc(list)}</span>`;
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
    <p><button class="btn small show" id="howModel" data-focus="howModel">Embedding model</button></p>
    ${sourcesHtml()}
  </section>`;
}
