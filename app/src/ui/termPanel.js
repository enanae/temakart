// Design round 61 (8 Dec 2026): a search term as a dictionary entry, in
// the concordance of summative content analysis. The term's name over its
// words; each word a tag with its uses and its share of the hits on one bar
// (position on a common scale: Cleveland and McGill 1984); a word added by
// pressing it in a line (direct manipulation) or by typing it. The check is
// a blind, mixed sample read whole, with nothing marked, drawn as dots:
// hits that are about the term, hits that are not (and the word that
// brought them), and answers without a hit that are about it all the same.
import { $, $$, esc } from './dom.js';
import { plural } from './plural.js';
import { wordKey, quoteOfLine } from '../core/studiedWords.js';
import { toolOn } from '../core/route.js';
import { termWords, usesByWord, drawTermSample, termCheckOf, termCheckSentence, wordOfUse, firstUse, joinedFormsOf, compoundsEndingIn } from '../core/termCheck.js';
import { wordHeadOf } from './lexicon.js';

// Story B1: the words of a term changed. Where the method codes the uses
// (summative content analysis), the answers whose uses were coded under the
// old words are listed to look at again. found: the concordance of the
// term's words before the change.
export function reopenCodedUses(ws, word, found, texts, named) {
  if (!ws.project.method || !toolOn(ws.project, 'codeUses') || !found?.lines) return;
  const ids = new Set();
  for (const line of found.lines) {
    const place = quoteOfLine(ws.project.deid, ws.corpus.units, texts[line.i].text, line.id, line.at, line.end);
    if (ws.project.codes.segmentsOf(place.answerId).some((s) => s.from === place.from && s.to === place.to && s.codes.length)) ids.add(place.answerId);
  }
  if (ids.size) ws.project.reopenTermUses(word, [...ids], { named });
}

const SHARE_COLOURS = ['--dblue', '--lblue', '--green', '--orange', '--yellow', '--red'];
const colourOf = (i) => `var(${SHARE_COLOURS[i % SHARE_COLOURS.length]})`;

// The answers behind a concordance: answer id per line, and per answer its
// question and shown text. texts are the shown paragraphs, units in order.
export function answersOfTexts(ws, texts) {
  const units = ws.corpus.units;
  const answers = new Map();
  units.forEach((u, i) => {
    const a = answers.get(u.answerId) ?? { id: u.answerId, question: u.question, parts: [] };
    a.parts.push(texts[i].text);
    answers.set(u.answerId, a);
  });
  return { answerOf: (line) => units[line.i].answerId, answers };
}

// Design round 63: every form the term counts, ticked, with where it came
// from (the dictionary joined it, or you added it); compounds that end in
// the term's word, unticked, for the person to add.
const SOURCE = Object.freeze({ DICTIONARY: 'from the dictionary', YOURS: 'added by you', COMPOUND: 'ends in the word', APART: 'counted on its own' });

function formTick(form, uses, source, on, data) {
  return `<label class="check termForm"><input type="checkbox" ${on ? 'checked' : ''} ${data} data-focus="tick-${esc(form)}"> ${esc(form)} <span class="small">${uses} · ${source}</span></label>`;
}

// Forms of the term's words that the person counts on its own: offered
// back, unticked. Returns [{ form, uses }].
function apartFormsOf(ws, words, texts, head) {
  if (!head.dictionary) return [];
  const ends = new Set(words.map((w) => head(w)));
  const forms = ws.project.separatedForms.filter((f) => ends.has(head.dictionary(f)));
  if (!forms.length) return [];
  const uses = new Map(forms.map((f) => [f, 0]));
  for (const { text } of texts) {
    for (const m of text.matchAll(/\p{L}[\p{L}\p{N}-]*/gu)) {
      const t = m[0].toLocaleLowerCase('nb');
      if (uses.has(t)) uses.set(t, uses.get(t) + 1);
    }
  }
  return forms.map((form) => ({ form, uses: uses.get(form) }));
}

function formsHtml(ws, key, words, lines) {
  const head = wordHeadOf(ws);
  const joined = joinedFormsOf(words, lines, head);
  const ticks = words.flatMap((w, i) => [
    ...(i ? [formTick(w, lines.filter((l) => wordOfUse(words, l.match, head) === w).length, SOURCE.YOURS, true, `data-term-remove="${esc(w)}"`)] : []),
    ...joined.get(w).map((f) => formTick(f.form, f.uses, SOURCE.DICTIONARY, true, `data-term-apart="${esc(f.form)}" data-of="${esc(w)}"`)),
  ]);
  const shown = ws.corpus.units.map((u) => ({ text: ws.project.deid.shown(u.text, u.personId, u.id) }));
  const compounds = compoundsEndingIn(words, shown, head)
    .map((c) => formTick(c.word, c.uses, SOURCE.COMPOUND, false, `data-term-compound="${esc(c.word)}"`));
  const apart = apartFormsOf(ws, words, shown, head)
    .map((f) => formTick(f.form, f.uses, SOURCE.APART, false, `data-term-join="${esc(f.form)}"`));
  if (!ticks.length && !compounds.length && !apart.length) return '';
  return `<fieldset class="termForms"><legend class="small">Forms it counts</legend>${ticks.join('')}${apart.join('')}${compounds.join('')}</fieldset>`;
}

function wordsHtml(ws, key, found, texts) {
  const words = termWords(ws.project, key);
  const { answerOf } = answersOfTexts(ws, texts);
  const { list } = usesByWord(words, found?.lines ?? [], answerOf, wordHeadOf(ws));
  const total = Math.max(1, list.reduce((n, w) => n + w.uses, 0));
  const bar = list.map((w, i) => (w.uses ? `<span style="width:${(w.uses / total) * 100}%;background:${colourOf(i)}"></span>` : '')).join('');
  const tags = list.map((w, i) => `<li class="termWord" style="--c:${colourOf(i)}"><b>${esc(w.word)}</b> <span class="small">${w.uses}</span></li>`).join('');
  return `<div class="termShare" role="img" aria-label="${esc(list.map((w) => `${w.word} found ${plural(w.uses, 'time')}`).join(', '))}">${bar}</div>
    <ul class="termWords" aria-label="Words this search term counts">${tags}</ul>
    ${formsHtml(ws, key, words, found?.lines ?? [])}`;
}

// The term's block above its lines: name, words, and the check's state.
export function termHtml(ws, word, found, texts) {
  const key = wordKey(word);
  const { project } = ws;
  const check = termCheckOf(project, key);
  const state = !check ? '' : check.stale
    ? '<span class="small">The last check was for other words.</span>'
    : check.done ? `<span class="small">Checked: ${check.hits.fits} of ${check.hits.of} hits fit.</span>` : `<span class="small">Check started: ${check.decided} of ${check.sample.length} read.</span>`;
  return `<div class="termBlock">
    <label class="termNameLine"><span class="small">Name</span>
      <input class="field termName" id="termCalled" data-focus="termCalled" value="${esc(project.termNames[key] ?? '')}" placeholder="${esc(key)}" autocomplete="off"></label>
    ${wordsHtml(ws, key, found, texts)}
    <div class="nav"><button class="btn small" id="termCheck" data-focus="termCheck">${check && !check.done && !check.stale ? 'Go on with the check' : 'Check this term'}</button>${state}
      <button class="btn small back" id="kwicUnstudy" data-focus="kwicUnstudy">Remove from search terms</button></div>
    <p data-help="Search terms">Several words can count as one search term. Press a word in a line, or type it below, to add it. The check shows how often the term's count is right: answers with a hit and answers without one, read whole and unmarked (Grimmer and Stewart 2013).</p>
  </div>`;
}

// The words around a use, each word pressable to add it to the term.
export function addableHtml(text) {
  return text.split(/(\p{L}[\p{L}\p{N}-]*)/u).map((part, i) => (i % 2 && part.length > 2
    ? `<span class="ctxWord" data-add-word="${esc(part.toLocaleLowerCase('nb'))}" title="Add “${esc(part.toLocaleLowerCase('nb'))}” to this search term">${esc(part)}</span>`
    : esc(part))).join('');
}

function dotsHtml(check, words, answersById) {
  if (!check.done) {
    return `<div class="termDots" aria-hidden="true">${check.sample.map((x, i) => `<span class="tDot${x.fits === null ? '' : ' seen'}${i === check.decided ? ' now' : ''}"></span>`).join('')}</div>`;
  }
  const row = (hit) => check.sample.filter((x) => x.hit === hit).map((x) => {
    const cls = hit ? (x.fits ? 'fit' : 'misfit') : (x.fits ? 'missed' : 'out');
    return `<span class="tDot ${cls}"></span>`;
  }).join('');
  const misfitWords = new Map();
  for (const x of check.sample.filter((s) => s.hit && s.fits === false)) {
    const text = answersById.get(x.id)?.parts.join(' ') ?? '';
    const use = firstUse(words, text, wordHeadOf(ws));
    const word = use ? wordOfUse(words, use, wordHeadOf(ws)) : words[0];
    misfitWords.set(word, (misfitWords.get(word) ?? 0) + 1);
  }
  const brought = [...misfitWords].map(([w, n]) => `${esc(w)} ${n}`).join(', ');
  return `<div class="termRows" aria-hidden="true">
      <div><span class="small">With a hit</span><div class="termDots">${row(true)}</div>${brought ? `<span class="small">Doesn’t fit: ${brought}</span>` : ''}</div>
      <div><span class="small">Without a hit</span><div class="termDots">${row(false)}</div></div>
    </div>`;
}

// The check, in place of the lines while it runs.
export function checkHtml(ws, word, texts) {
  const key = wordKey(word);
  const { project } = ws;
  const name = project.termName(key);
  const check = termCheckOf(project, key);
  const { answers } = answersOfTexts(ws, texts);
  const words = check.words;
  const head = `<h3 id="termCheckHead" tabindex="-1" data-focus="termCheckHead">${check.done ? `Checked: “${esc(name)}”` : `Does this answer fit “${esc(name)}”?`}</h3>`;
  const back = '<button class="btn small back" id="termBack" data-focus="termBack">Back to the lines</button>';
  if (check.done) {
    return `<section class="termCheckPane" aria-labelledby="termCheckHead">${head}
      ${dotsHtml(check, words, answers)}
      <p class="termCheckSentence">${esc(termCheckSentence(name, words, check))}</p>
      <div class="nav"><button class="btn small" id="termAgain" data-focus="termAgain">Check again</button>${back}</div></section>`;
  }
  const at = check.sample.find((x) => x.fits === null);
  const text = answers.get(at.id)?.parts.join('\n\n') ?? '';
  const hits = check.sample.filter((x) => x.hit).length;
  const barLine = check.decided ? (check.bar ? `<p class="small">Holds if at least ${check.bar} of ${hits} hits fit (set before the first answer).</p>` : '')
    : `<div class="sampleLine barLine"><label class="small" for="termBar">Holds if at least</label>
      <input class="field sampleSize" type="number" min="1" max="${hits}" id="termBar" data-focus="termBar" value="${check.bar ?? Math.ceil(hits * 0.8)}">
      <span class="small">of ${hits} hits fit${check.bar ? ', set.' : '.'}</span>${check.bar ? '' : '<button class="btn small" id="setTermBar" data-focus="setTermBar">Set before the first answer</button><span class="small">Optional.</span>'}</div>`;
  return `<section class="termCheckPane" aria-labelledby="termCheckHead">${head}
    ${dotsHtml(check, words, answers)}
    <p class="small" role="status">Answer ${check.decided + 1} of ${check.sample.length}. Some have a hit and some do not; nothing is marked.</p>
    ${barLine}
    <blockquote class="quote termAnswer">${esc(text)}</blockquote>
    <div class="yesNo"><button class="btn small decide" id="termFits" data-focus="termFits" aria-keyshortcuts="Y">Fits “${esc(name)}” <kbd>Y</kbd></button><button class="btn small decide" id="termNot" data-focus="termNot" aria-keyshortcuts="N">Doesn’t fit <kbd>N</kbd></button></div>
    <div class="nav">${check.decided ? '<button class="btn small back" id="termUndo" data-focus="termUndo">Back one answer</button>' : ''}${back}</div>
  </section>`;
}

// Draws a new sample for the term: up to 10 answers with a hit, and up to
// 10 answers to the same questions without one.
export function startCheck(ws, word, found, texts, named) {
  const key = wordKey(word);
  const { answerOf, answers } = answersOfTexts(ws, texts);
  const hits = new Set((found?.lines ?? []).map(answerOf));
  const questions = new Set([...hits].map((id) => answers.get(id)?.question));
  const others = [...answers.values()].filter((a) => !hits.has(a.id) && questions.has(a.question)).map((a) => a.id);
  ws.project.startTermCheck(key, drawTermSample([...hits], others), termWords(ws.project, key), { named });
}

// Wires the term block and the check. redraw(focus) draws the pane again;
// whole(focus) draws the step too, where the term's name and counts show.
export function wireTerm(root, ws, st, { found, texts, redraw, whole = redraw, named }) {
  const key = wordKey(st.word);
  const project = ws.project;
  const name = $('#termCalled', root);
  if (name) {
    const save = () => { if (project.nameTerm(key, name.value, { named })) { ws.save?.(); ws.say?.(`The search term is called “${project.termName(key)}”.`); whole('termCalled'); } };
    name.addEventListener('change', save);
    name.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); save(); } });
  }
  $('#termCheck', root)?.addEventListener('click', () => {
    const check = termCheckOf(project, key);
    if (!check || check.done || check.stale) startCheck(ws, st.word, found, texts, named);
    st.checking = true;
    ws.save?.();
    redraw('termCheckHead');
  });
  $('#termAgain', root)?.addEventListener('click', () => { startCheck(ws, st.word, found, texts, named); ws.save?.(); redraw('termCheckHead'); });
  $('#termBack', root)?.addEventListener('click', () => { st.checking = false; redraw('termCheck'); });
  $('#setTermBar', root)?.addEventListener('click', () => {
    try { project.setTermBar(key, $('#termBar', root).value); } catch (error) { ws.say?.(error.message); return; }
    ws.save?.();
    redraw('termFits');
  });
  const mark = (fits) => {
    const check = termCheckOf(project, key);
    const at = check?.sample.find((x) => x.fits === null);
    if (!at) return;
    project.markTermAnswer(key, at.id, fits);
    ws.save?.();
    redraw(termCheckOf(project, key).done ? 'termCheckHead' : 'termFits');
  };
  $('#termFits', root)?.addEventListener('click', () => mark(true));
  $('#termNot', root)?.addEventListener('click', () => mark(false));
  $('#termUndo', root)?.addEventListener('click', () => {
    const check = termCheckOf(project, key);
    const last = [...check.sample].reverse().find((x) => x.fits !== null);
    if (last) project.markTermAnswer(key, last.id, null);
    ws.save?.();
    redraw('termFits');
  });
  const pane = $('.termCheckPane', root);
  pane?.addEventListener('keydown', (event) => {
    if (event.target.matches('input, textarea') || event.ctrlKey || event.metaKey || event.altKey) return;
    const k = event.key.toLowerCase();
    if (k === 'y' && $('#termFits', root)) { event.preventDefault(); mark(true); }
    if (k === 'n' && $('#termNot', root)) { event.preventDefault(); mark(false); }
  });
  // Design round 63: untick a dictionary form to count it on its own (in
  // every word tool: one rule); untick your own word to take it out; tick
  // a compound to add it.
  const changed = (focus, said) => { reopenCodedUses(ws, key, found, texts, named); ws.save?.(); ws.say?.(said); whole(focus); };
  for (const box of $$('[data-term-apart]', root)) {
    box.onchange = () => {
      const form = box.dataset.termApart;
      project.separateForm(form, box.dataset.of, { named });
      changed(`tick-${form}`, `“${form}” is counted on its own now, in every word tool. Counting rules lists it, to join it again.`);
    };
  }
  for (const box of $$('[data-term-join]', root)) {
    box.onchange = () => {
      const form = box.dataset.termJoin;
      project.joinFormAgain(form, { named });
      changed(`tick-${form}`, `“${form}” is counted as the dictionary does again.`);
    };
  }
  for (const box of $$('[data-term-remove]', root)) {
    box.onchange = () => {
      const form = box.dataset.termRemove;
      project.removeWordForm(key, form, { named });
      changed('termCalled', `“${form}” no longer counts for “${project.termName(key)}”.`);
    };
  }
  for (const box of $$('[data-term-compound]', root)) {
    box.onchange = () => {
      const form = box.dataset.termCompound;
      try { project.addWordForm(key, form, { named }); } catch (error) { ws.say?.(error.message); return; }
      changed(`tick-${form}`, `“${form}” now counts for “${project.termName(key)}”.`);
    };
  }
  for (const span of $$('[data-add-word]', root)) {
    span.onclick = (event) => {
      event.stopPropagation();
      const form = span.dataset.addWord;
      try { project.addWordForm(key, form, { named }); } catch (error) { ws.say?.(error.message); return; }
      reopenCodedUses(ws, key, found, texts, named);
      ws.save?.();
      ws.say?.(`“${form}” now counts for “${project.termName(key)}”.`);
      whole(`form-${form}`);
    };
  }
}
