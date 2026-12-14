// Part of the coding screen (ui/coding/readCodeTab.js), split out by
// responsibility in plan 2's code-health day (Lane A, 9 Dec).
import { misleadLine } from '../../../core/computerHelp.js';
import { readyLineHtml } from '../readyLine.js';
import { HELP } from '../../../core/project.js';
import { methodById, HELPS, readsBeforeCoding, startsFromCodebook } from '../../../core/methods.js';
import { $, $$, esc } from '../../dom.js';
import { closenessLabel } from '../../../core/closeness.js';
import { varietyWords } from '../../../core/variety.js';
import { shownHtml } from '../../shownText.js';
import { whyState, whyCentre, whyHtml, sharedLine } from '../whyThese.js';
import { closestSentence, sentenceRanges } from '../../../core/closestSentence.js';
import { drawNearMap } from '../../localMap.js';
import { partsDecorator } from '../parts.js';
import { codeNeighbours } from '../codeSuggestions.js';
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
  return `<div class="variety"><span class="small"><b>Coverage of the variation</b><span class="srOnly">: ${esc(words)}</span></span>
    <div class="bar" aria-hidden="true"><i style="width:${Math.round(likeSeen * 100)}%"></i></div>
    <p class="small" data-help="Coverage of the variation">“Next most different” (D) reads by maximum variation: you see the full range early.</p></div>`;
}


// Round 5, S16: "code blind" belongs to methods that read answers first; a
// method that starts from words just keeps similar answers out of the way.
function hiddenWhy(ws) {
  const fromWords = methodById(ws.project.method?.id)?.help === HELPS.WORDS;
  return fromWords ? 'Similar answers are kept out of the way until you ask for them.' : 'Similar answers are hidden while you code blind, so your own view forms before the computer\'s.';
}

// A similar answer as it shows in the project (placeholders and all),
// with the sentence closest to the answer being coded underlined and its
// coded segments marked. A one-sentence answer is shown whole, with no
// underline: there is no sentence to pick out (short answers, round 11).
function nearHtml(ws, item, here) {
  const near = hasSentences(item.text) ? closestSentence(item.text, here) : null;
  const decorate = partsDecorator(ws, item, { open: null, sentences: false, near });
  return shownHtml(ws.project, item, decorate);
}

// True when a text has two or more sentences, so picking one out means
// something. Many survey answers are one sentence or a few words.
export function hasSentences(text) {
  return sentenceRanges(text).length > 1;
}

// Design round 25: computer help is silent until it is asked for. While
// the similar answers are hidden (coding blind), the column has one plain
// button, and nothing about the computer; once asked for, or where the
// method shows them while reading, the shared ready line says how far the
// computer is until they are ready.
export function similarBox(ws, inPanel = false) {
  if (ws.sampleBlind) {
    return `<div class="sealed"><p class="small">Hidden while you code the reliability sample, so that you and your partner both code from the codebook alone.</p>
      <p data-help="Similar answers">Coders in a reliability test work under the same conditions, from the written codebook (Neuendorf 2017). Similar answers come back once the sample is coded and compared.</p></div>`;
  }
  if (!ws.similarVisible) {
    return `<div class="sealed"><button class="btn small show showHide" id="openHere" data-focus="openHere">Show similar answers</button>
      <p data-help="Similar answers">${hiddenWhy(ws)} Showing them is always allowed and is written in the audit trail. “Show similar answers” shows them for this answer; “Show from now on”, beside them, keeps them shown.</p></div>`;
  }
  if (!ws.hasMeaning) return readyLineHtml(ws, '', { waiting: true });
  const near = codeNeighbours(ws);
  if (near) return nearCodeBox(ws, near);
  // Design round 50: "Why these?" explains them in place (whyThese.js);
  // centred on a similar answer, the list is that answer's own.
  const why = whyState(ws);
  const list = ws.similarTo(why.open ? whyCentre(ws) : ws.current);
  const here = ws.answer(why.open ? whyCentre(ws) : ws.current).text;
  const apply = codeToApply(ws);
  const cards = list.map(([j, similarity], k) => `<div class="nearCard" data-arrow-item><button class="card plain" data-go="${j}" data-from-similar data-focus="similar-${k}">
      <span class="t clip">${nearHtml(ws, ws.answer(j), here)}</span><small><span class="nearNo" aria-hidden="true">${k + 1}</span>${why.open ? similarity.toFixed(2) : closenessLabel(similarity)} · ${esc(ws.studentName(j))}${why.open ? ` · ${sharedLine(ws, j)}` : ''}</small></button>${applyHtml(ws, apply, j, k)}</div>`).join('');
  const blind = ws.project.help !== HELP.WHILE;
  const seal = !blind ? '' : ws.project.similarOpen
    ? '<button class="btn small show showHide" id="sealAgain" data-focus="sealAgain">Hide again</button>'
    : '<button class="btn small show showHide" id="openForGood" data-focus="openForGood">Show from now on</button>';
  const whyButton = `<button class="btn small show${why.open ? ' on' : ''}" id="whyThese" data-focus="whyThese" aria-pressed="${why.open}">Why these?</button>`;
  // Design round 51: the one place where the computer's similar answers meet
  // the person's coding, so its "Can mislead" line is said here.
  const note = `<p class="small nearNote" data-computer="similar">${list.some(([j]) => hasSentences(ws.answer(j).text)) ? 'Underlined: the sentence with most words in common. ' : ''}Press one to open it.</p><p class="small misleadLine">${esc(misleadLine('similar'))}</p>`;
  // Design round 32: in the panel the tab names the view, so the note and
  // its buttons share the space beside the picture; no row of its own.
  const top = inPanel
    ? `<div class="nearTop"><div class="sideHead inPanel">${note}<div class="nav">${whyButton}${seal}</div></div>`
    : `<div class="sideHead"><h2>Similar answers</h2>${whyButton}${seal}</div>
    <div class="nearTop">${note}`;
  const centre = centreSwitch(ws);
  return `<div class="similarOpen">${centre}${top}<p data-help="Similar answers">Press a similar answer to open it${apply ? `, or apply code “${esc(apply)}” to it` : ''}. Closer to the middle of the picture is more similar. “Why these?” shows how close each one is and the words it shares.${startsFromCodebook(ws.project.method) ? ' Read them for answers that do not fit your codes too, not only for ones that confirm them (Hsieh and Shannon 2005).' : ''}</p><div class="nearMap" id="nearMap"></div></div>
    ${why.open ? whyHtml(ws, list) : ''}
    <div class="cards" data-arrows role="group" aria-label="Similar answers">${cards}</div></div>`;
}

// Six-week plan, week 2 (19-user walk, option A): the similar answers can
// centre on this answer or on the answers coded with a code, in the same
// place, so the answer being read never leaves the screen. The code is the
// one they centre on, else the last one applied to this answer.
function centreSwitch(ws) {
  const codes = ws.project.codes.codesOf(ws.answer(ws.current).id);
  const code = ws.similarCode ?? codes[codes.length - 1];
  if (!code) return '';
  const on = Boolean(ws.similarCode);
  const choice = (value, label, pressed, k) => `<button class="${pressed ? 'on' : ''}" aria-pressed="${pressed}" data-centre="${esc(value)}" data-focus="centre-${k}">${label}</button>`;
  return `<div class="centreSwitch"><span class="small">Similar to</span><div class="seg" role="group" aria-label="Similar to">${choice('', 'this answer', !on, 0)}${choice(code, `answers coded “${esc(code)}”`, on, 1)}</div></div>`;
}

// The similar answers centred on a code: not coded yet, closest first,
// each decided by the person (Apply code or Not this) or opened to read.
// Where the method reads each answer before coding it (design round 56),
// an answer is opened, not coded from the list.
function nearCodeBox(ws, { code, source, items }) {
  const hasDefinition = Boolean(ws.project.codeCards.of(code).definition.trim());
  const decides = !readsBeforeCoding(ws.project.method);
  const how = `Not coded yet, closest first to ${esc(searchedWith(hasDefinition, source.coded))}. ${decides ? 'You decide each one, or press it to open it.' : 'Press one to open it.'}`;
  const head = `<div class="similarOpen">${centreSwitch(ws)}<div class="nearTop"><div class="sideHead inPanel"><p class="small nearNote">${how}</p><p class="small misleadLine">${esc(misleadLine('similar'))}</p></div><div class="nearMap" id="nearMap"></div></div></div>`;
  if (source.state && source.state !== 'ready') return `${head}<p class="small">${source.error ? `The search stopped: ${esc(source.error)}` : `Finding answers close to “${esc(code)}”…`}</p>`;
  if (!items.length) return `${head}<p class="small">Every answer close to “${esc(code)}” is coded or set aside with Not this.</p>`;
  const card = (item, k) => {
    const others = (item.same?.length ?? 1) - 1;
    const here = item.nearest !== undefined ? ws.answer(item.nearest).text : '';
    const meta = [item.similarity !== undefined ? closenessLabel(item.similarity) : null, ws.studentName(item.index), others ? `and ${others} more with the same words` : null].filter(Boolean).map(esc).join(' · ');
    const buttons = decides ? `<div class="nav"><button class="btn small apply" data-near-apply="${k}" data-focus="near-apply-${k}">Apply code “${esc(code)}”</button><button class="btn small" data-near-not="${k}" data-focus="near-not-${k}">Not this</button></div>` : '';
    return `<div class="nearCard" data-arrow-item><button class="card plain" data-go="${item.index}" data-from-similar data-focus="near-${k}"><span class="t clip">${nearHtml(ws, ws.answer(item.index), here)}</span><small><span class="nearNo" aria-hidden="true">${k + 1}</span>${meta}</small></button>${buttons}</div>`;
  };
  return `${head}<div class="cards" data-arrows role="group" aria-label="Answers close to “${esc(code)}”">${items.map(card).join('')}</div>`;
}

// Shape check (6 Dec 2026), "make a theme of answers I have confirmed":
// the code applied last to this answer can be applied to a similar answer
// in place, without opening it ("Apply code", as in ATLAS.ti).
// Design round 56: not where coding is the researcher's own reading
// (readsBeforeCoding): a similar answer is opened and read instead.
export function codeToApply(ws) {
  if (readsBeforeCoding(ws.project.method)) return null;
  const codes = ws.project.codes.codesOf(ws.answer(ws.current).id);
  return codes.length ? codes[codes.length - 1] : null;
}

function applyHtml(ws, code, j, k) {
  if (!code) return '';
  const has = ws.project.codes.hasCode(ws.answer(j).id, code);
  return `<button class="btn small apply" data-apply="${j}" data-focus="apply-${k}" title="${has ? `Coded “${esc(code)}”` : `Apply code “${esc(code)}”`}"${has ? ' disabled' : ''}>${has ? `Coded “${esc(code)}”` : `Apply code “${esc(code)}”`}</button>`;
}

// The small map beside the similar answers: this answer in the middle,
// each similar answer numbered as in the list, as far out as it differs.
export function drawNear(body, ws) {
  const box = $('#nearMap', body);
  if (!box) return;
  const near = codeNeighbours(ws);
  if (near) {
    drawNearMap(box, {
      centre: searchVector(null, ws.indexesWith(near.code).map((i) => ws.vectors[i])),
      near: near.items.map(({ index }) => ({ i: index, vector: ws.vectors[index] })),
      onPick: (j) => ws.go(j, { fromSimilar: true }),
    });
    return;
  }
  const centre = whyState(ws).open ? whyCentre(ws) : ws.current;
  drawNearMap(box, {
    centre: ws.vectors[centre],
    near: ws.similarTo(centre).map(([j]) => ({ i: j, vector: ws.vectors[j] })),
    onPick: (j) => ws.go(j, { fromSimilar: true }),
  });
}

// Each similar answer is cut to a few lines; scroll its text so the
// underlined sentence is in sight.
export function showNearSentences(body) {
  for (const clip of $$('.clip', body)) {
    const near = $('.near', clip);
    if (near) clip.scrollTop = Math.max(0, near.offsetTop - 2);
  }
}

