// Third screen (conversion view C): reading your file. Three steps, each
// with real progress, inside a line marked "Your computer". Each square in
// the mosaic is one paragraph; it turns dark when the model has read it.
import { $, esc, formatNumber, formatBytes, LOCK_ICON } from './dom.js';
import { timeLeft } from './meaningStatus.js';

// After this long, the model start counts as slow and the page says so.
const SLOW_START_SECONDS = 60;

function step(id, title) {
  return `<li class="step" id="${id}"><span class="mark"></span><span><b>${title}</b><span class="small" id="${id}Note"></span></span></li>`;
}

// onStartNow: the person chose to start reading before the model is done.
export function renderReadingScreen(container, { fileName, onStartNow }) {
  container.innerHTML = `<section class="reading">
    <h1>Finding similar answers</h1>
    <p class="lede">Each answer is split into paragraphs. An embedding model on this computer turns each paragraph into an embedding, a list of numbers. Paragraphs with similar wording and content get similar numbers.</p>
    <div class="fence">
      <div class="fenceTag">${LOCK_ICON} Your computer</div>
      <ol class="steps">
        ${step('stepModel', 'Load the embedding model')}
        ${step('stepRead', 'Read every paragraph')}
        ${step('stepNear', 'Find the most similar paragraphs')}
      </ol>
      <div class="bar"><i id="bar"></i></div>
      <div class="mosaic" id="mosaic" aria-hidden="true"></div>
      <p class="small">${esc(fileName)}. One square per paragraph.</p>
    </div>
    <div class="startNow">
      <button class="btn go" id="startNow">Start reading now</button>
      <p class="small">You can read and make themes while this runs. Similar answers appear beside each answer when they are ready.</p>
    </div>
    <p class="small" id="readError" role="alert"></p>
  </section>`;

  let cells = [];
  let started = 0;
  let slowTimer = 0;
  // The person can leave this screen ("Start reading now") while the
  // computer still works, so each update first checks the screen is still
  // there (round 4, R15: a console error on every run).
  const note = (id, text) => { const el = $(`#${id}Note`, container); if (el) el.textContent = text; };
  const state = (id, value) => { const el = $(`#${id}`, container); if (el) el.dataset.state = value; };
  const bar = (fraction) => { const el = $('#bar', container); if (el) el.style.width = `${(fraction * 100).toFixed(1)}%`; };

  state('stepModel', 'active');
  $('#startNow', container).onclick = onStartNow;
  // Keyboard and screen reader users land on the one thing they can do here.
  $('#startNow', container).focus({ preventScroll: true });
  return {
    units(units) {
      $('#mosaic', container).innerHTML = units.map(() => '<i></i>').join('');
      cells = [...$('#mosaic', container).children];
      note('stepRead', `${formatNumber(units.length)} paragraphs`);
    },
    model(received, total) {
      note('stepModel', `${formatBytes(received)} of ${formatBytes(total)}, from the app's own files`);
      bar(received / total);
    },
    modelStarting() {
      note('stepModel', 'Downloaded. Starting the model on this computer…');
      slowTimer = setTimeout(() => {
        note('stepModel', `Downloaded, but the model has not started after ${SLOW_START_SECONDS} seconds. It usually takes a few seconds. If nothing changes, this browser may not be able to run the model; Chrome, Edge and Firefox can.`);
      }, SLOW_START_SECONDS * 1000);
    },
    modelReady() {
      clearTimeout(slowTimer);
      state('stepModel', 'done');
      note('stepModel', 'Started on this computer');
      state('stepRead', 'active');
      started = performance.now();
      bar(0);
    },
    embedded(done, total, batch, share) {
      for (const i of batch) cells[i]?.classList.add('on');
      const left = timeLeft(started, share);
      note('stepRead', `${formatNumber(done)} of ${formatNumber(total)} paragraphs${left === null ? '' : ` · about ${left} s left`}`);
      bar(share);
    },
    recalled() {
      state('stepModel', 'done');
      note('stepModel', 'Not needed this time');
      for (const cell of cells) cell.classList.add('on');
      state('stepRead', 'done');
      note('stepRead', 'Remembered on this computer from last time');
    },
    neighbours(done, total) {
      if (done === total) state('stepNear', 'done'); else state('stepNear', 'active');
      state('stepRead', 'done');
      note('stepRead', `${formatNumber(total)} paragraphs read`);
      note('stepNear', `${formatNumber(done)} of ${formatNumber(total)}`);
      bar(done / total);
    },
    failed(error) {
      clearTimeout(slowTimer);
      $('#readError', container).textContent = `Something went wrong: ${error.message}. Nothing was sent anywhere. Try reloading the page.`;
    },
  };
}
