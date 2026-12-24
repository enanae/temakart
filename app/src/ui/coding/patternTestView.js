// Backlog 2.4: the second test of a pattern in Pattern confirmation, shown
// once the blind check is done (so it does not steer the reading). The
// computer learns the pattern from the person's coding and is scored like a
// second coder; below Krippendorff's 0.800 it says it cannot reproduce the
// pattern and gives no count. See core/patternTest.js.
import { $, esc } from '../dom.js';
import { plural } from '../plural.js';
import { rulerHtml } from '../ruler.js';
import { patternLabels, enoughToTest, patternTest, codesInPattern, MIN_EXAMPLES, GOOD } from '../../core/patternTest.js';

// The codes that stand for the pattern: the person's choice, kept with the
// pattern; a pattern named before design round 56 starts from its category.
function chosenCodes(ws, pattern) {
  if (pattern.codes) return pattern.codes;
  const category = pattern.categoryId ? ws.project.categories.byId(pattern.categoryId) : null;
  return category ? ws.project.categories.allCodes(category) : [];
}

function labelsOf(ws, pattern) {
  const mine = pattern.answerIds.map((id) => ws.indexById.get(id)).filter((i) => i !== undefined);
  return patternLabels({
    answers: ws.answers,
    codesOf: (id) => ws.project.ownCodesOf(id),
    patternCodes: chosenCodes(ws, pattern),
    read: (i) => ws.isRead(i),
    checked: pattern.checked ?? {},
    skip: ws.nonAnswerIndexes(),
    questions: new Set(mine.map((i) => ws.answers[i].question)),
  });
}

const fixed = (x) => x.toFixed(2);

function resultHtml(result, name) {
  if (result.alpha === null) return '<p class="small">Too few answers to judge.</p>';
  const verdict = result.pass
    ? `The computer reproduces “${esc(name)}” from your coding. Of the ${plural(result.left, 'answer')} not opened for coding, it would put ${result.inPattern} in the pattern.`
    : `The computer cannot reproduce “${esc(name)}” from your coding, so there is no count of it in the answers not opened for coding. The pattern may still be there: code more answers and test again, or report it as found by reading.`;
  return `<p class="patternAlpha small"><span>Your coding and the computer’s, on ${plural(result.n, 'answer')} it did not learn from: Krippendorff’s alpha ${fixed(result.alpha)} (${fixed(GOOD)} needed; temakart’s threshold)</span>${rulerHtml(Math.max(0, result.alpha), 1, result.pass ? '--green' : '--soft')}</p>
    <p role="status">${verdict}</p>`;
}

export function patternTestHtml(ws, pattern) {
  const labels = labelsOf(ws, pattern);
  const head = '<h3 class="small" id="patternTestHead">2. Can the computer find the pattern from your coding?</h3>';
  // Codes imported from the data file were made before the pattern
  // existed, so the test learns only from codes applied in the app.
  const used = codesInPattern(pattern.answerIds, (id) => ws.project.ownCodesOf(id));
  if (!used.length) return `<section class="patternTest" aria-labelledby="patternTestHead">${head}<p class="small">Code the pattern’s answers in Pattern refinement; the test learns from your codes.</p></section>`;
  const chosen = new Set(chosenCodes(ws, pattern).map((c) => c.toLocaleLowerCase()));
  const chips = used.map(({ code, n }, k) => {
    const on = chosen.has(code.toLocaleLowerCase());
    return `<button class="chip${on ? ' on' : ''}" data-pattern-code="${esc(code)}" data-focus="patternCode-${k}" aria-pressed="${on}">${on ? '✓' : '+'} ${esc(code)} <span class="count">${n}</span></button>`;
  }).join('');
  const pick = `<div class="patternCodes" role="group" data-arrows aria-labelledby="patternCodesHead"><span class="small" id="patternCodesHead">Codes that stand for the pattern (number = answers of the pattern with the code):</span>${chips}</div>`;
  const folded = chosen.size ? `<details class="patternPick"${ws.patternPickOpen === pattern.id ? ' open' : ''}><summary class="btn small show showHide">Change the codes</summary>${pick}</details>` : pick;
  const stands = chosen.size ? `<p class="small">Codes that stand for it: <span data-own>${chosenCodes(ws, pattern).map(esc).join(', ')}</span></p>` : '';
  let body;
  if (!chosen.size) body = '<p class="small">Pick the codes that stand for it.</p>';
  else if (!enoughToTest(labels)) {
    body = `<p class="small">It needs ${MIN_EXAMPLES} answers coded with the pattern’s codes and ${MIN_EXAMPLES} read without them: ${labels.yes.length} and ${labels.no.length} so far.</p>`;
  } else {
    const result = pattern.test;
    const run = `<button class="btn small go" id="patternTestRun" data-focus="patternTestRun">${result ? 'Test again' : 'Run the test'}</button>`;
    body = result ? `${resultHtml(result, pattern.name)}<div class="nav">${run}</div>` : `<p class="small">From ${plural(labels.yes.length, 'answer')} in the pattern and ${labels.no.length} outside it.</p><div class="nav">${run}<span class="small" id="patternTestBusy" role="status"></span></div>`;
  }
  return `<section class="patternTest" aria-labelledby="patternTestHead">${head}${stands}${body}${folded}</section>`;
}

export function wirePatternTest(body, ws, pattern) {
  if (!pattern) return;
  for (const chip of body.querySelectorAll('[data-pattern-code]')) {
    chip.onclick = () => {
      const code = chip.dataset.patternCode;
      const was = chosenCodes(ws, pattern);
      const on = was.some((c) => c.toLocaleLowerCase() === code.toLocaleLowerCase());
      pattern.codes = on ? was.filter((c) => c.toLocaleLowerCase() !== code.toLocaleLowerCase()) : [...was, code];
      delete pattern.test;
      ws.project.history.add(`Pattern confirmation, “${pattern.name}”: ${on ? 'took' : 'put'} the code “${code}” ${on ? 'out of' : 'into'} the codes that stand for it`);
      ws.patternPickOpen = pattern.id;
      ws.focusNext(chip.dataset.focus);
      ws.changed();
    };
  }
  const button = $('#patternTestRun', body);
  if (!button) return;
  button.onclick = () => {
    button.disabled = true;
    const busy = $('#patternTestBusy', body);
    if (busy) busy.textContent = 'Testing on the answers you coded…';
    // Let the line show before the work holds the page for a moment.
    setTimeout(() => {
      const labels = labelsOf(ws, pattern);
      const result = patternTest(labels, ws.vectors, ws.project.computerTools.seed ?? 1);
      pattern.test = { ...result, at: Date.now() };
      const said = result.pass ? `reproduced it, alpha ${fixed(result.alpha)}; ${result.inPattern} of ${result.left} answers not opened for coding in it` : `could not reproduce it, alpha ${result.alpha === null ? 'not judged' : fixed(result.alpha)}`;
      ws.project.history.add(`Pattern confirmation, “${pattern.name}”: second test, a classifier learned from ${labels.yes.length} answers in the pattern and ${labels.no.length} outside it ${said} (Krippendorff’s alpha on held-out answers, 5 folds)`);
      ws.save();
      ws.focusNext('patternTestRun');
      ws.render();
      ws.say(result.pass ? 'The computer reproduces the pattern.' : 'The computer cannot reproduce the pattern from your coding.');
    }, 30);
  };
}
