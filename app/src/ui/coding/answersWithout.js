// The answers without a code, beside the answers with it (design round of 29
// Dec 2026, "Help people find missed ideas"). In a long answer the search for
// ideas ends with the first code (satisficing: Simon 1956), and every list the
// app had to go back to held answers without any code, so an answer with one
// was never met again. Braun and Clarke (2006, phase 4) read the dataset again
// "to code any additional data within themes that has been missed in earlier
// coding stages"; reading for one code at a time is a new question to the same
// answer. The order only says where to look first: the person judges each
// answer, read whole, and nothing is counted as left to do.
import { $, esc } from '../dom.js';
import { misleadLine } from '../../core/computerHelp.js';
import { rulesFor } from '../../core/kindRules.js';
import { waitingAttrs } from '../computerWait.js';
import { shownHtml } from '../shownText.js';
import { partsDecorator } from './parts.js';
import { quoteSourceHtml } from '../quoteSource.js';
import { answersWithoutCode } from './similarSentences.js';
import { codesToApplyHtml, wireCodesToApply } from './readCode/codesToApply.js';

const PAGE = 20; // answers drawn at once

// Where an answer has one code only, a second one would break the rule; and a
// code nobody has used or defined gives nothing to compare with.
export const canReadWithout = (ws, code) => Boolean(ws.readOne) && !rulesFor(ws.project).exclusive
  && Boolean(ws.answersWithCode(code).length || definitionOf(ws, code));

const definitionOf = (ws, code) => ws.project.codeCards.of(code).definition.trim();

// The choice stays from code to code, until a code is opened from another screen.
export const readsWithout = (ws, code) => Boolean(ws.readingWithout) && ws.hasMeaning && canReadWithout(ws, code);

export function withOrWithoutHtml(ws, code) {
  if (!canReadWithout(ws, code)) return '';
  const without = readsWithout(ws, code);
  const choice = (value, label, on, waiting = '') => `<button type="button" class="${on ? 'on' : ''}" data-with-code="${value}" data-focus="withCode-${value}" aria-pressed="${on}" ${waiting}>${ws.project.words(label)}</button>`;
  return `<div class="seg" role="group" data-arrows aria-label="${ws.project.words('Answers to show')}">${choice('with', 'With this code', !without)}${choice('without', 'Without this code', without, waitingAttrs(ws))}</div>`;
}

// During a first sample every answer is opened and coded in turn, so only
// those opened are read again. Answers set aside with Not this stay away.
function mayList(ws, code) {
  const nonAnswers = ws.nonAnswerIndexes();
  const notThis = new Set(ws.project.challengeOf(code).notThis);
  const opened = (id) => !ws.project.activeSample || ws.project.readAnswers.has(id);
  return (i) => !nonAnswers.has(i) && ws.inSample(ws.answers[i].personId) && !notThis.has(ws.answers[i].id) && opened(ws.answers[i].id);
}

const keyOf = (ws, code) => `${code}\n${definitionOf(ws, code)}`;
const comparing = (share) => `Comparing sentences… ${Math.floor(share * 100)}%`;

// The list for a code. It keeps its order while the project is open, so that the
// person finds the place again; the answers that got the code since are under
// it, and leave the list.
function openList(ws, code) {
  if (ws.withoutCode?.code === code && ws.withoutCode.key === keyOf(ws, code)) return;
  const lists = (ws.withoutLists ??= new Map());
  const key = keyOf(ws, code);
  const kept = lists.get(key);
  if (kept && kept.state !== 'failed') {
    kept.order = kept.order.filter((i) => !ws.project.codes.hasCode(ws.answers[i].id, code));
    ws.withoutCode = kept;
    return;
  }
  const list = { code, key, state: 'reading', order: [], near: new Map(), shown: PAGE };
  lists.set(key, list);
  ws.withoutCode = list;
  compare(ws, list).then(() => { if (ws.withoutCode === list && ws.tab === 'codebook') ws.render(); });
}

async function compare(ws, list) {
  const { code } = list;
  const definition = definitionOf(ws, code);
  const onProgress = (share) => { const line = $('#withoutWait', ws.container); if (line && ws.withoutCode === list) line.textContent = comparing(share); };
  try {
    Object.assign(list, await answersWithoutCode(ws, code, { definition: definition ? await ws.readOne(definition) : null, mayFind: mayList(ws, code), onProgress }), { state: 'ready' });
    ws.project.history.add(ws.project.words`Read the answers without the code “${code}”, those with the most similar sentence first`);
    ws.save();
  } catch (error) {
    Object.assign(list, { state: 'failed', error: error?.message ?? String(error) });
  }
}

const foundAs = ({ code }) => `an answer listed as similar to those coded “${code}”`;

function rowHtml(ws, list, i, k) {
  const answer = ws.answers[i];
  const text = shownHtml(ws.project, answer, partsDecorator(ws, answer, { open: null, sentences: false, near: list.near.get(i) ?? null }));
  return `<li class="studentAnswer"><span class="t" data-own>${text}</span>
    <small>${quoteSourceHtml(ws.answerSourceHtml(i), `data-open-under="${esc(answer.id)}" data-focus="openUnder-${k}"`)}</small>
    ${codesToApplyHtml(ws, i, `without-${k}`, list)}</li>`;
}

function listHtml(ws, list) {
  if (list.state === 'reading') return `<p class="small" id="withoutWait" role="status">${comparing(0)}</p>`;
  if (list.state === 'failed') return `<p class="small" role="alert">The search stopped: ${esc(list.error)}. Press Without this code to try again.</p>`;
  if (!list.order.length) return ws.project.words('<p class="small">No other answer to read for this code.</p>');
  const more = Math.min(PAGE, list.order.length - list.shown);
  return `<div class="underAnswers" data-least-room="240" data-list-key="without|${esc(list.code)}"><ol>${list.order.slice(0, list.shown).map((i, k) => rowHtml(ws, list, i, k)).join('')}</ol>${more > 0 ? `<button type="button" class="btn small show" id="moreWithout" data-focus="moreWithout">Show ${more} more</button>` : ''}</div>`;
}

export function chooseWithout(ws, without) {
  ws.readingWithout = without;
  ws.withoutCode = null; // opened again, the answers that got the code have left it
}

export function answersWithoutHtml(ws, code) {
  openList(ws, code);
  const list = ws.withoutCode;
  const say = list.state === 'ready' && list.order.length ? `<p class="small" data-computer="similar">${ws.project.words(`${list.near.size ? 'Most similar sentence first, underlined.' : 'Most similar first.'} It can mean something else. Stop when reading on adds nothing new.`)}</p>` : '';
  return `${say}${listHtml(ws, list)}<p data-help="Without this code">${ws.project.words`An answer often holds more than one idea, and coding tends to stop at the first. Here you read answers that do not have the code, with one question: does this answer say it too? The order comes from how similar the sentences are to those of the answers that have the code, and from its definition if you wrote one. It lists the ${list.order.length || 'most'} most similar, and an answer that says the same in quite other words can be missing. Press + to apply the code, or “Code this answer” to type another. Braun and Clarke (2006) go back to the dataset after making themes, to code what was missed earlier, and stop when it adds nothing substantial.`} ${esc(misleadLine('similar'))}</p>`;
}

export function wireAnswersWithout(body, ws) {
  const list = ws.withoutCode;
  wireCodesToApply(body, ws, () => foundAs(list), { centre: list });
  $('#moreWithout', body)?.addEventListener('click', () => {
    const from = list.shown;
    list.shown = from + PAGE;
    ws.focusNext(`openUnder-${from}`);
    ws.render();
  });
}
