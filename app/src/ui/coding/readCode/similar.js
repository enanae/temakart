// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { misleadLine } from '../../../core/computerHelp.js';
import { readyLineHtml } from '../readyLine.js';
import { HELP } from '../../../core/project.js';
import { methodById, HELPS, readsBeforeCoding, startsFromCodebook } from '../../../core/methods.js';
import { $, $$, esc } from '../../dom.js';
import { plural } from '../../plural.js';
import { rememberOfferHtml } from '../../rememberChoice.js';
import { waitingAttrs } from '../../computerWait.js';
import { varietyWords } from '../../../core/variety.js';
import { piecesHtml, shownHtml } from '../../shownText.js';
import { piecesOfAnswer, quotePieces } from '../../../core/quotes.js';
import { whyState, whyCentre, whyHtml, sharedLine } from '../whyThese.js';
import { sentenceRanges } from '../../../core/closestSentence.js';
import { bySentence, matchingSentences, mostMatch } from '../../../core/matchingSentences.js';
import { drawNearMap } from '../../localMap.js';
import { partsDecorator } from '../parts.js';
import { codeNeighbours } from '../codeSuggestions.js';
import { codesOnHtml, codesToApply, codesToApplyHtml } from './codesToApply.js';
import { searchVector, searchedWith } from '../../../core/closeToCode.js';

export function varietyBar(ws) {
  // Design round 10 (cause K5) and 25: the coverage line comes when it can
  // be used; until then nothing shows here.
  if (!ws.hasMeaning) return '';
  const likeSeen = ws.variety.likeSeen();
  const words = varietyWords(likeSeen, ws.project.readAnswers.size);
  // The bar shows how much of the range is covered, never a score.
  // Second look (9 Dec, cause F; walk: keep the bar, drop the sentence):
  // the bar says it; the words stay for a screen reader. Week 3: the line on
  // reading by maximum variation is an explanation, so it is read under
  // Help (design round 23); on the survey coding step it took the first
  // screen past its 75 words once the similar answers came.
  return `<div class="variety"><span class="small"><b>Unread answers similar to one you have read</b><span class="srOnly">: ${esc(words)}</span></span>
    <div class="bar" aria-hidden="true"><i style="width:${Math.round(likeSeen * 100)}%"></i></div>
    <p class="small" data-help="Unread answers similar to one you have read">“Next most different” (D) reads by maximum variation: you see the full range early. A full bar does not mean saturation.</p></div>`;
}


// Round 5, S16: "code blind" belongs to methods that read answers first; a
// method that starts from words just keeps similar answers out of the way.
function hiddenWhy(ws) {
  const fromWords = methodById(ws.project.method?.id)?.help === HELPS.WORDS;
  return fromWords ? 'Similar answers are kept out of the way until you ask for them.' : 'Similar answers are hidden while you code blind, so your own view forms before the computer\'s.';
}

// The Help text on them while they are hidden.
export function hiddenHelpHtml(ws) {
  return `<p data-help="Similar answers">${hiddenWhy(ws)} Showing them is always allowed and is written in the audit trail. “Similar answers” shows them for this answer; “Show for every answer”, beside them, keeps them shown.</p>`;
}

// A similar answer as it shows in the project (placeholders and all),
// with the sentence that matches the open answer underlined and its coded
// segments marked. A one-sentence answer is shown whole, with no underline:
// there is no sentence to pick out (short answers, round 11).
export function nearHtml(ws, item, match, options = {}) {
  const near = match && hasSentences(item.text) ? match.there : null;
  return shownHtml(ws.project, item, partsDecorator(ws, item, { open: null, sentences: false, near, ...options }));
}

export const matchOf = (ws, text, other) => matchingSentences(text, other, (word) => ws.sharedWords.weight(word));

// The answer the list is about, and its similar answers in the order they
// are listed: [{ j, similarity, match }]. An answer that says several things
// has the ones that match the same sentence together (19-user walk, 27 Dec
// 2026: 11 of 15 who code chose this over a mark in the open answer, which
// would steer the reading of it). underSentences: whether they are listed so.
// Among short survey answers few match a sentence, and those are not the ones
// that fit best, so there the list keeps to the order of similarity.
export function listedSimilar(ws) {
  const centre = whyState(ws).open ? whyCentre(ws) : ws.current;
  const { text } = ws.answer(centre);
  const entries = ws.similarTo(centre).map(([j, similarity]) => ({ j, similarity, match: matchOf(ws, text, ws.answer(j).text) }));
  const underSentences = hasSentences(text) && mostMatch(entries);
  return { centre, entries: underSentences ? bySentence(entries) : entries, underSentences };
}

// One sentence of an answer (range: { start, end }), placeholders and all.
export function sentenceHtml(ws, answer, range) {
  return `<u class="near">${piecesHtml(quotePieces(piecesOfAnswer(ws.project.deid, answer.id, answer.personId, answer.text), { from: range.start, to: range.end }))}</u>`;
}

// The sentence of the open answer over the similar answers that match it,
// so that the two are read together. In the open answer itself nothing is
// marked. Where no two sentences clearly match, that is said.
function sentenceHead(ws, centre, match, k) {
  const answer = ws.answer(centre);
  const words = match
    ? sentenceHtml(ws, answer, match.here)
    : 'No clear match between two sentences';
  return `<p class="nearSentence${match ? '' : ' small'}" id="nearSentence-${k}">${words}</p>`;
}

// True when a text has two or more sentences, so picking one out means
// something. Many survey answers are one sentence or a few words.
export function hasSentences(text) {
  return sentenceRanges(text).length > 1;
}

// The answer waits only for the first sample's embeddings (plan 4 week 5),
// so the meter counts to those and not to the whole file's.
const waitsForSample = (ws) => Boolean(ws.project.activeSample) && ws.inSample(ws.answer(ws.current).personId);

// Design round 25: computer help is silent until it is asked for. While
// the similar answers are hidden (coding blind), the column has one plain
// button, and nothing about the computer; once asked for, or where the
// method shows them while reading, the shared ready line says how far the
// computer is until they are ready.
// The question is named only where it is not the one on the screen.
const toOtherQuestion = (ws, about, j) => ws.answers[about].question !== ws.answers[j].question;

export function similarBox(ws, inPanel = false) {
  if (ws.sampleBlind) {
    return `<div class="sealed"><p class="small">Hidden while you code the reliability sample, so that you and your partner both code from the codebook alone.</p>
      <p data-help="Similar answers">Coders in a reliability test work under the same conditions, from the written codebook (Neuendorf 2017). Similar answers come back once the sample is coded and compared.</p></div>`;
  }
  if (!ws.similarVisible) {
    return `<div class="sealed"><button class="btn small show showHide" id="openHere" data-focus="openHere">Show similar answers</button>${hiddenHelpHtml(ws)}</div>`;
  }
  if (!ws.similarReady()) return readyLineHtml(ws, 'You can code meanwhile.', { waiting: true, first: waitsForSample(ws) }) + rememberOfferHtml(ws.corpus.keepChoice);
  const near = codeNeighbours(ws);
  if (near) return nearCodeBox(ws, near);
  // Design round 50: "Why these?" explains them in place (whyThese.js);
  // centred on a similar answer, the list is that answer's own.
  const why = whyState(ws);
  const { centre: about, entries, underSentences } = listedSimilar(ws);
  const list = entries.map(({ j, similarity }) => [j, similarity]);
  let head = null;
  const cards = entries.map(({ j, similarity, match }, k) => {
    const meta = `${why.open ? `${similarity.toFixed(2)} · ` : degreeWords(ws, similarity, match)}${toOtherQuestion(ws, about, j) ? ws.answerSourceHtml(j) : esc(ws.studentName(j))}${why.open ? ` · ${sharedLine(ws, j)}` : ''}`;
    const starts = underSentences && (k === 0 || match?.here.start !== entries[k - 1].match?.here.start);
    if (starts) head = k;
    const card = nearCardHtml(ws, { j, k, focus: `similar-${k}`, match, head, meta, ...(codesOpenedInTurn(ws) ? { decisions: codesOnHtml(ws, j) } : { coding: codesToApplyHtml(ws, j, `apply-${k}`) }) });
    return `${starts ? sentenceHead(ws, about, match, k) : ''}${card}`;
  }).join('');
  const blind = ws.project.help !== HELP.WHILE;
  const seal = !blind ? '' : ws.project.similarOpen
    ? '<button class="btn small show showHide" id="sealAgain" data-focus="sealAgain">Hide again</button>'
    : '<button class="btn small show showHide" id="openForGood" data-focus="openForGood">Show for every answer</button>';
  const whyButton = `<button class="btn small show${why.open ? ' on' : ''}" id="whyThese" data-focus="whyThese" aria-pressed="${why.open}">Why these?</button>`;
  // Design round 51: the one place where the computer's similar answers meet
  // the person's coding, so its "Can mislead" line is said here.
  const note = `<p class="small nearNote" data-computer="similar">${pressHint(ws)} ${includedHint(ws)} ${esc(misleadLine('similar'))}</p>`;
  // Design round 32: in the panel the tab names the view, so the note and
  // its buttons share the space beside the picture; no row of its own.
  const top = inPanel
    ? `<div class="nearTop"><div class="sideHead inPanel">${note}<div class="nav">${whyButton}${seal}</div></div>`
    : `<div class="sideHead"><h2>Similar answers</h2>${whyButton}${seal}</div>
    <div class="nearTop">${note}`;
  const centre = centreSwitch(ws);
  return `<div class="similarOpen">${centre}${top}<p data-help="Similar answers">${helpOnPress(ws)} Closer to the middle of the picture is more similar. “Why these?” shows how similar each one is and the words it shares. Underlined: the two sentences that match best, by the unusual words they share or by almost the same spelling. Sharing words is not the same as sharing an idea: that is for you to judge.${startsFromCodebook(ws.project.method) ? ' Read them for answers that do not fit your codes too, not only for ones that confirm them (Hsieh and Shannon 2005).' : ''}</p><div class="nearMap" id="nearMap"></div></div>
    ${why.open ? whyHtml(ws, list) : ''}
    <div class="cards" data-arrows role="group" aria-label="Similar answers">${cards}</div></div>`;
}

// Six-week plan, week 2 (19-user walk, option A): the similar answers can
// centre on this answer or on the answers coded with a code, in the same
// place, so the answer being read never leaves the screen. The code is the
// one they centre on, else the last one applied to this answer.
// The row stays before there is a code too: coming with the first code, it
// pushed the similar answers down 50 px under the person's eyes.
function centreSwitch(ws) {
  const codes = ws.project.codes.codesOf(ws.answer(ws.current).id);
  const code = ws.similarCode ?? codes[codes.length - 1];
  const on = Boolean(ws.similarCode);
  const choice = (value, label, pressed, k, waiting = '') => `<button ${waiting}${value ? ` title="${label}"` : ''} class="${pressed ? 'on' : ''}" aria-pressed="${pressed}" data-centre="${esc(value)}" data-focus="centre-${k}">${label}</button>`;
  return `<div class="centreSwitch"><span class="small">Similar to</span><div class="seg" role="group" aria-label="Similar to">${choice('', 'this answer', !on, 0)}${code ? choice(code, `answers coded “${esc(code)}”`, on, 1, waitingAttrs(ws)) : ''}</div></div>`;
}

// The similar answers centred on a code: not coded yet, closest first,
// each decided by the person (Apply code or Not this) or opened to read.
// Where the method reads each answer before coding it (design round 56),
// an answer is decided once it is shown in full.
function nearCodeBox(ws, { code, source, items }) {
  const hasDefinition = Boolean(ws.project.codeCards.of(code).definition.trim());
  const how = `Not coded yet, most similar to ${esc(searchedWith(hasDefinition, source.coded))} first. ${readsInPlace(ws) ? pressHint(ws) : 'You decide each one, or press it to open it.'} ${includedHint(ws)}`;
  const head = `<div class="similarOpen">${centreSwitch(ws)}<div class="nearTop"><div class="sideHead inPanel"><p class="small nearNote">${how} ${esc(misleadLine('similar'))}</p></div><div class="nearMap" id="nearMap"></div></div></div>`;
  if (source.state && source.state !== 'ready') return `${head}<p class="small">${source.error ? `The search stopped: ${esc(source.error)}` : `Finding answers close to “${esc(code)}”…`}</p>`;
  if (!items.length) return `${head}<p class="small">Every answer close to “${esc(code)}” is coded or set aside with Not this.</p>`;
  const card = (item, k) => {
    const others = (item.same?.length ?? 1) - 1;
    const match = item.nearest !== undefined ? matchOf(ws, ws.answer(item.nearest).text, ws.answer(item.index).text) : null;
    const meta = [item.similarity !== undefined ? ws.corpus.closenessLabel(item.similarity) : null, ws.studentName(item.index), others ? `and ${others} more with the same words` : null].filter(Boolean).map(esc).join(' · ');
    const decisions = codesOnHtml(ws, item.index) + ws.project.words`<button class="btn small apply" data-near-apply="${k}" data-focus="near-apply-${k}">Apply code “${esc(code)}”</button><button class="btn small" data-near-not="${k}" data-focus="near-not-${k}">Not this</button>`;
    return nearCardHtml(ws, { j: item.index, k, focus: `near-${k}`, match, meta, decisions });
  };
  return `${head}<div class="cards" data-arrows role="group" aria-label="Answers close to “${esc(code)}”">${items.map(card).join('')}</div>`;
}

// Plan 4 week 4 (19-user walk, option B): where the method reads each
// answer before coding it, a similar answer is shown in full in the list
// first, and only then has its decisions. The answer being coded stays in
// place, so the two are compared side by side.
const readsInPlace = (ws) => readsBeforeCoding(ws.project.method);

const pressHint = (ws) => (readsInPlace(ws) ? 'Press one to read it in full.' : 'Press one to open it.');

// During a first sample the list holds the sample's answers only
// (codingWorkspace.js, similarTo).
const includedHint = (ws) => `Among ${ws.includedAnswers()}.`;

// “Similar” only repeats the name of the list; the other two say something.
// An answer with a matching sentence shows what it is similar in instead.
const degreeWords = (ws, similarity, match) => { if (match) return ''; const label = ws.corpus.closenessLabel(similarity); return label === 'Similar' ? '' : `${label} · `; };

// In a first sample every answer is opened and coded in turn, so its codes
// are given there: of the codes pressed onto unopened answers, 39 in 100 did
// not fit (simulated users, 27 Dec 2026).
const codesOpenedInTurn = (ws) => Boolean(ws.project.activeSample);

function helpOnPress(ws) {
  if (codesOpenedInTurn(ws)) return 'Press a similar answer to open and code it. In the first sample every answer is opened and coded in turn, so no code is applied from this list.';
  const codes = codesToApply(ws).length;
  const here = ws.project.words`press “Code this answer” to code it in the list: type a code in your own words, or press + on a code that fits, and ✓ to remove one you just applied`;
  if (readsInPlace(ws)) return `Press a similar answer to read it in full here. Then ${codes ? here : 'open it to code it'}.`;
  return `Press a similar answer to open it${codes ? `, or ${here}` : ''}.`;
}

// One similar answer in either list. match: from matchingSentences, or null.
// head: the number of the sentence it stands under, if any. decisions: its
// buttons, as HTML, once it is shown in full; coding: the way to code it, which
// shows it in full (codesToApply.js).
export function nearCardHtml(ws, { j, k, focus, match = null, head = null, meta, decisions = '', coding = '' }) {
  const inPlace = readsInPlace(ws);
  const inFull = ws.nearInFull.has(j);
  const press = inPlace ? `data-near-full="${j}" aria-expanded="${inFull}"` : `data-go="${j}" data-from-similar`;
  const card = `<button class="card plain" ${press} data-focus="${focus}"${head === null ? '' : ` aria-describedby="nearSentence-${head}"`}>
      <span class="t${inFull ? '' : ' clip'}">${nearHtml(ws, ws.answer(j), match)}</span><small><span class="nearNo" aria-hidden="true">${k + 1}</span>${meta}</small></button>`;
  const more = inFull ? '' : `<button class="btn small show nearMore" data-near-more="${j}" data-focus="more-${focus}" hidden></button>`;
  const open = inPlace && inFull ? `<button class="btn small" data-go="${j}" data-from-similar data-focus="open-${focus}">Open the answer</button>` : '';
  const buttons = `${coding}${inPlace && !inFull ? '' : decisions}${open}`;
  return `<div class="nearCard" data-arrow-item>${card}${more}${buttons ? `<div class="nav">${buttons}</div>` : ''}</div>`;
}

// An answer shown in full can push its decisions below the window; the page
// scrolls just enough to show them, unless the answer is taller than it.
export function bringDecisionsIntoView(j) {
  const entry = $(`#tabBody [data-near-full="${j}"][aria-expanded="true"]`)?.closest('.nearCard');
  if (entry && entry.offsetHeight < innerHeight) entry.scrollIntoView({ block: 'nearest' });
}

// The small map beside the similar answers: this answer in the middle,
// each similar answer numbered as in the list, as far out as it differs.
// onPick(index): a dot was pressed.
export function drawNear(body, ws, onPick) {
  const box = $('#nearMap', body);
  if (!box) return;
  const near = codeNeighbours(ws);
  if (near) {
    drawNearMap(box, {
      centre: searchVector(null, ws.indexesWith(near.code).map((i) => ws.vectors[i])),
      near: near.items.map(({ index }) => ({ i: index, vector: ws.vectors[index] })),
      onPick,
    });
    return;
  }
  const { centre, entries } = listedSimilar(ws);
  drawNearMap(box, {
    centre: ws.vectorOf(centre),
    near: entries.map(({ j }) => ({ i: j, vector: ws.vectorOf(j) })),
    onPick,
  });
}

const MOST_LINES = 6; // of a similar answer in the list; most survey answers fit
const FADE = 28; // px, as in reading.css

// Similar answers show whole, so that people judge what they say and not how
// they begin. One much longer than the rest is cut round its matching
// sentence, fades where it goes on, and has a button for the rest (backlog
// 13.7; visibility of system status, Nielsen 1994).
export function cutLongNear(body) {
  for (const text of $$('.nearCard .clip', body)) {
    const lines = Math.round(text.scrollHeight / parseFloat(getComputedStyle(text).lineHeight));
    if (!(lines > MOST_LINES + 1)) continue; // the button is no shorter than one line
    text.classList.add('cut');
    const more = $('.nearMore', text.closest('.nearCard'));
    more.hidden = false;
    more.textContent = `Show ${plural(lines - MOST_LINES, 'more line')}`;
    const near = $('.near', text);
    if (near && near.offsetTop + near.offsetHeight > text.clientHeight - FADE) {
      text.scrollTop = near.offsetTop - FADE;
      text.classList.add('cutAbove');
    }
  }
}
