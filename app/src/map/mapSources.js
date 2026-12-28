// What the reading map needs from each reading screen, in one shape, so the
// map code does not depend on either screen's inner workings.
//   request()      what to ask the map worker for
//   unit           'paragraph' or 'answer'
//   look(i)        how dot i is drawn: unread, read, or marked with a fill
//   legend         the marked dots in words; legendFill their colour
//   textHtml(i, beside)   the text, with de-identification placeholders;
//                  beside: an answer whose matching sentence is underlined;
//                  coded passages are then not marked, which was taken for
//                  what the computer found similar
//   sentenceMatches(i, beside)   whether the two share a sentence
//   shortHtml(i, beside)  the same, or that sentence alone in a long text
//   meta(i)        who and which question
//   ranked(i)      the others, most similar first: [[index, similarity]], or
//                  null when they are hidden (coding blind)
//   mayShow        whether they may be shown when they are hidden
//   oneOnly()      whether they show for one answer at a time
//   showFor(i), showAll()   shows them for this answer, or from now on
//   outside(i)     whether dot i is not among them (a first sample)
//   codeable(i)    whether answer i can be coded beside the map (codeOnMap.js)
//   open(i)        read this one in the list
//   memoHtml(i)    the way to write a memo on this one, or ''
//   sets           whether the panel offers a search and the person's own
//                  themes and codes (mapSets.js)
import { cssVar } from '../ui/dom.js';
import { shownHtml } from '../ui/shownText.js';
import { markedHtml } from '../ui/coding/parts.js';
import { hasSentences, matchOf, nearHtml, sentenceHtml } from '../ui/coding/readCode/similar.js';
import { rulesFor } from '../core/kindRules.js';
import { memoButtonHtml } from '../ui/memoBlock.js';
import { mostSimilar } from '../core/neighbours.js';
import { paragraphMapRequest, answerMapRequest } from './wholeMap.js';

const LONG = 260; // letters: a longer answer is cut to its matching sentence beside a dot

// The reading screen: one dot per paragraph; a dot in a theme takes the
// theme's colour.
export function paragraphSource(ws, metaLine) {
  const { corpus } = ws;
  return {
    request: () => paragraphMapRequest(corpus),
    unit: 'paragraph',
    count: corpus.size,
    current: ws.current,
    look(i) {
      const theme = ws.themes.themesOf(ws.idOf(i))[0];
      if (theme) return { kind: 'marked', fill: cssVar(theme.colour) };
      return { kind: ws.isRead(i) ? 'read' : 'unread' };
    },
    legend: 'in a theme, in the theme’s colour',
    legendFill: '--hl1',
    textHtml: (i) => shownHtml(ws.project, corpus.unit(i)),
    shortHtml: (i) => shownHtml(ws.project, corpus.unit(i)),
    meta: (i) => metaLine(ws, corpus.unit(i)),
    sentenceMatches: () => false,
    ranked: (i) => mostSimilar(i, corpus.size, (j) => corpus.vectors[j], (j) => corpus.unit(j).personId !== corpus.unit(i).personId),
    mayShow: false,
    oneOnly: () => false,
    outside: () => false,
    codeable: () => false,
    open: (i) => ws.go(i),
    memoHtml: () => '',
    sets: false,
  };
}

const answerThing = (ws, i) => ({ kind: 'answer', ref: ws.answers[i].id });

// The coding screen: one dot per whole answer; a coded answer is marked
// with the highlighter. While coding blind, the similar answers stay hidden
// here too, as beside the answer, until they are asked for.
export function answerSource(ws) {
  const rules = rulesFor(ws.project);
  const outside = (i) => !ws.inSample(ws.answers[i].personId);
  const matchWith = (i, beside) => matchOf(ws, ws.answers[beside].text, ws.answers[i].text);
  const textHtml = (i, beside) => {
    if (beside === undefined) return markedHtml(ws, ws.answers[i]);
    return nearHtml(ws, ws.answers[i], i === beside ? null : matchWith(i, beside), { only: [] });
  };
  const isMarked = (i) => ws.project.codes.codesOf(ws.answers[i].id).length > 0;
  return {
    request: () => answerMapRequest(ws.corpus, ws.answers, ws.vectors),
    unit: 'answer',
    count: ws.answers.length,
    current: ws.current,
    look(i) {
      if (isMarked(i)) return { kind: 'marked', fill: cssVar('--yellow'), small: true };
      if (ws.isRead(i)) return { kind: 'read' };
      return { kind: outside(i) ? 'outside' : 'unread' };
    },
    isMarked,
    legend: 'coded',
    legendFill: '--yellow',
    textHtml,
    sentenceMatches: (i, beside) => [i, beside].some((k) => hasSentences(ws.answers[k].text)) && matchWith(i, beside) !== null,
    shortHtml(i, beside) {
      const answer = ws.answers[i];
      const match = beside !== undefined && answer.text.length > LONG ? matchWith(i, beside) : null;
      return match ? `… ${sentenceHtml(ws, answer, match.there)} …` : textHtml(i, beside);
    },
    meta: (i) => [ws.studentName(i), ws.corpus.questionName(ws.answers[i].question)].filter(Boolean).join(' · '),
    ranked: (i) => (ws.similarShownFor(i) ? ws.rankedSimilar(i) : null),
    mayShow: !ws.sampleBlind,
    oneOnly: () => ws.similarForOneOnly,
    showFor(i) { ws.showSimilarFor(i); ws.save(); },
    showAll() { ws.showSimilarFromNowOn(); ws.save(); },
    outside,
    // Where a part of the answer is what gets the code, it is chosen in the list.
    codeable: (i) => !ws.sampleBlind && !outside(i) && rules.condense !== 'on' && !rules.unitFirst,
    open: (i) => ws.go(i),
    memoHtml(i) {
      const about = answerThing(ws, i);
      const before = ws.mapPickedBefore ?? i; // a memo may compare the two
      return memoButtonHtml([about], ws.memosAbout(about), { beside: before === i ? [] : [answerThing(ws, before)] });
    },
    sets: !ws.sampleBlind, // the reliability sample is coded from the codebook alone
  };
}
