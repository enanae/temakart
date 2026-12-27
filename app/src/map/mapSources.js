// What view A needs from each reading screen, in one shape, so the map
// code does not depend on either screen's inner workings.
//   request()      what to ask the map worker for
//   unit           'paragraph' or 'answer'
//   look(i)        how dot i is drawn: unread, read, or marked with a fill
//   legend         the marked dots in words; legendFill their colour
//   textHtml(i)    the text, with de-identification placeholders
//   meta(i)        who and which question
//   closest(i)     the model's 5 closest [[index, similarity]], or null
//                  when they are hidden (coding blind)
//   among          which answers those come from, in words, or null
//   outside(i)     whether dot i is not among them (a first sample)
//   open(i)        read this one in the list
//   sets           whether the panel offers a search and the person's own
//                  themes and codes (mapSets.js)
import { cssVar } from '../ui/dom.js';
import { shownHtml } from '../ui/shownText.js';
import { markedHtml } from '../ui/coding/parts.js';
import { HELP } from '../core/project.js';
import { paragraphMapRequest, answerMapRequest } from './wholeMap.js';

const CLOSEST = 5;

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
    meta: (i) => metaLine(ws, corpus.unit(i)),
    closest: (i) => corpus.neighboursOf(i, { count: CLOSEST }),
    among: null,
    outside: () => false,
    open: (i) => ws.go(i),
    sets: false,
  };
}

// The coding screen: one dot per whole answer; a coded answer is marked
// with the highlighter. While coding blind, the closest answers stay hidden
// here too, as beside the answer.
export function answerSource(ws) {
  const outside = (i) => !ws.inSample(ws.answers[i].personId);
  const blind = () => ws.sampleBlind || (ws.project.help !== HELP.WHILE && !ws.project.similarOpen);
  return {
    request: () => answerMapRequest(ws.corpus, ws.answers, ws.vectors),
    unit: 'answer',
    count: ws.answers.length,
    current: ws.current,
    look(i) {
      if (ws.project.codes.codesOf(ws.answers[i].id).length) return { kind: 'marked', fill: cssVar('--yellow'), small: true };
      if (ws.isRead(i)) return { kind: 'read' };
      return { kind: outside(i) ? 'outside' : 'unread' };
    },
    legend: 'coded',
    legendFill: '--yellow',
    textHtml: (i) => markedHtml(ws, ws.answers[i]),
    meta: (i) => [ws.studentName(i), ws.corpus.questionName(ws.answers[i].question)].filter(Boolean).join(' · '),
    closest: (i) => (blind() ? null : ws.similarTo(i).slice(0, CLOSEST)),
    among: ws.includedAnswers(),
    outside,
    open: (i) => ws.go(i),
    sets: !ws.sampleBlind, // the reliability sample is coded from the codebook alone
  };
}
