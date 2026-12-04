// Asked once per project, after the file check and before reading: when
// should the computer help? Both choices are equal and neither is picked
// in advance. An optional box keeps what the person expects to find, to be
// shown again when groups are compared.
import { $, $$, esc } from './dom.js';
import { HELP } from '../core/project.js';

// groups: the names of the group columns, such as ["Faculty", "Year"].
// codesBrought: how many codes came in with the file (fix story 4 from user
// test round 3): codes can only be changed in "After I have coded", so
// "While I read" is no longer called the choice for codebooks.
function choices(groups, codesBrought) {
  const named = groups.length ? groups.join(' and ').replace(/(?<= and )\p{Lu}/u, (c) => c.toLocaleLowerCase()) : '';
  return [
    {
      help: HELP.WHILE,
      title: 'While I read',
      points: ['Similar answers beside every answer', named && `${named} shown on each answer`, 'Grow a theme with suggestions'],
      note: codesBrought ? 'Faster. Your codes from the file are shown on each answer, but cannot be changed here.' : 'Faster. Good when you have a deadline.',
    },
    {
      help: HELP.AFTER,
      title: 'After I have coded',
      points: [
        'You read and code alone',
        codesBrought && `Your ${codesBrought === 1 ? 'code' : `${codesBrought} codes`} from the file can be changed, merged and defined in the Codebook`,
        named && `${named} ${groups.length > 1 ? 'stay' : 'stays'} hidden until you compare`,
        'When you are ready, the computer helps you look for negative cases',
      ],
      note: 'Keeps your first reading your own. You can switch at any time.',
    },
  ].map((choice) => ({ ...choice, points: choice.points.filter(Boolean) }));
}

function option({ help, title, points, note }) {
  return `<label class="opt" data-help="${help}">
    <input type="radio" name="help" value="${help}" class="srOnly">
    <h2><span class="radio" aria-hidden="true"></span>${title}</h2>
    <ul>${points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <p class="small">${note}</p>
  </label>`;
}

// onChoose(help, expectationText)
export function renderHelpScreen(container, { groups, codesBrought = 0, onChoose }) {
  container.innerHTML = `<section class="helpChoice">
    <h1>When should the computer help?</h1>
    <p class="lede">The computer can show which answers mean something similar. Some people want that while they read. Others want to form their own view first and use the computer to check it.</p>
    <fieldset class="choice">
      <legend class="srOnly">When should the computer help?</legend>
      ${choices(groups, codesBrought).map(option).join('')}
    </fieldset>
    <div class="expect">
      <label for="expectation"><b>Your preconceptions <span class="small">(optional)</span></b></label>
      <span class="small" id="expectationHelp">A reflexive note: what do you expect to find? Only you see this. It is kept with the project and shown next to your results when you compare groups.</span>
      <textarea id="expectation" aria-describedby="expectationHelp"></textarea>
    </div>
    <div class="nav startNav">
      <button class="btn go" id="start" disabled>Start reading</button>
      <span class="small" id="startHelp">Choose one of the two first.</span>
    </div>
  </section>`;

  const start = $('#start', container);
  for (const radio of $$('input[name="help"]', container)) {
    radio.onchange = () => {
      for (const opt of $$('.opt', container)) opt.classList.toggle('on', opt.dataset.help === radio.value);
      start.disabled = false;
      $('#startHelp', container).textContent = '';
    };
  }
  start.onclick = () => onChoose($('input[name="help"]:checked', container).value, $('#expectation', container).value);
}
