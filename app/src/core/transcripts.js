// Interview transcripts as answers (design round 16, option A): each
// interview is one person, each turn of the person interviewed is an
// answer, and the interview guide's questions are the questions. The rows
// made here go through the same column check as a spreadsheet, so there is
// one way in and one workflow.
//
// A speaker label is a short name and a colon at the start of a line
// ("I:", "R:", "Interviewer:", "Kari:"). A label used twice or more is a
// speaker; one used once before the first turn is a background variable
// ("Faculty: Humanities"). In each interview the speaker whose turns most
// often ask a question is the interviewer.

const LABEL = /^\s*([\p{L}][\p{L}\p{N} .'-]{0,29}?)\s*:\s*(.*)$/u;
const MAX_LABEL_WORDS = 3;
const GUIDE_SHARE = 0.3; // asked in this share of interviews, or more
const SIMILAR_WORDING = 0.6; // word overlap that counts as the same question

function labelOf(line) {
  const match = line.match(LABEL);
  if (!match || match[1].trim().split(/\s+/).length > MAX_LABEL_WORDS) return null;
  return { label: match[1].trim(), rest: match[2] };
}

// The lines of a text with where each starts in it, so a coded stretch
// from another tool (REFI-QDA positions) can be found again in an answer.
function linesOf(text) {
  const lines = [];
  let start = 0;
  for (const raw of text.split('\n')) {
    lines.push({ text: raw.endsWith('\r') ? raw.slice(0, -1) : raw, start });
    start += raw.length + 1;
  }
  return lines;
}

// A turn's pieces (lines, each with where it starts in the file) without
// blank lines at either end and with one blank line at most in between.
function trimmed(pieces) {
  const kept = [];
  for (const piece of pieces) {
    const blank = !piece.text.trim();
    if (blank && (!kept.length || !kept[kept.length - 1].text.trim())) continue;
    kept.push(blank ? { text: '', start: piece.start } : piece);
  }
  while (kept.length && !kept[kept.length - 1].text.trim()) kept.pop();
  return kept;
}

const textOfPieces = (pieces) => pieces.map((p) => p.text).join('\n');

// Splits a turn's pieces at blank lines: one list of pieces per paragraph.
function paragraphsOf(pieces) {
  const out = [[]];
  for (const piece of pieces) {
    if (piece.text.trim()) out[out.length - 1].push(piece);
    else if (out[out.length - 1].length) out.push([]);
  }
  return out.filter((p) => p.length);
}

// { meta: { name: value }, turns: [{ speaker, text, pieces }] }. Without
// speaker labels, each paragraph is a turn with no speaker.
export function parseTranscript(text) {
  const lines = linesOf(text);
  const uses = new Map();
  for (const line of lines) {
    const found = labelOf(line.text);
    if (found) uses.set(found.label, (uses.get(found.label) ?? 0) + 1);
  }
  const isSpeaker = (label) => (uses.get(label) ?? 0) >= 2;
  const meta = {};
  const turns = [];
  let turn = null;
  for (const line of lines) {
    const found = labelOf(line.text);
    if (found && isSpeaker(found.label)) {
      turn = { speaker: found.label, pieces: [{ text: found.rest, start: line.start + line.text.length - found.rest.length }] };
      turns.push(turn);
    } else if (found && !turn && found.rest.trim()) {
      meta[found.label] = found.rest.trim();
    } else if (turn) {
      turn.pieces.push(line);
    } else if (line.text.trim()) {
      turn = { speaker: null, pieces: [line] };
      turns.push(turn);
    }
  }
  const unlabelled = turns.every((t) => t.speaker === null);
  const made = unlabelled
    ? turns.flatMap((t) => paragraphsOf(t.pieces).map((pieces) => ({ speaker: null, pieces })))
    : turns.map((t) => ({ speaker: t.speaker, pieces: trimmed(t.pieces) }));
  return { meta, turns: made.map((t) => ({ ...t, text: textOfPieces(t.pieces) })).filter((t) => t.text.trim()) };
}

// Where the file's characters start..end fall in a turn's text, or null.
export function placeInTurn(pieces, start, end) {
  let at = 0;
  let from = null;
  let to = null;
  for (const piece of pieces) {
    const lo = Math.max(start, piece.start);
    const hi = Math.min(end, piece.start + piece.text.length);
    if (hi > lo) {
      if (from === null) from = at + lo - piece.start;
      to = at + hi - piece.start;
    }
    at += piece.text.length + 1;
  }
  return from === null ? null : { from, to };
}

const WHOLE = 0.9; // a stretch this much of an answer, or more, codes the whole answer

const asks = (text) => text.includes('?');

// The interviewer: the speaker with the largest share of turns that ask a
// question; null with fewer than two speakers.
export function interviewerOf(turns) {
  const bySpeaker = new Map();
  for (const { speaker, text } of turns) {
    if (speaker === null) continue;
    const s = bySpeaker.get(speaker) ?? { turns: 0, questions: 0 };
    s.turns += 1;
    s.questions += asks(text) ? 1 : 0;
    bySpeaker.set(speaker, s);
  }
  if (bySpeaker.size < 2) return null;
  return [...bySpeaker].sort(([, a], [, b]) => b.questions / b.turns - a.questions / a.turns)[0][0];
}

const wordsOf = (text) => text.toLocaleLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const keyOf = (text) => wordsOf(text).join(' ');

function overlap(a, b) {
  const x = new Set(a);
  const y = new Set(b);
  const shared = [...x].filter((w) => y.has(w)).length;
  return shared / (new Set([...x, ...y]).size || 1);
}

// The interview guide: questions asked in the same words in at least
// GUIDE_SHARE of the interviews (and at least two), in the order they are
// usually asked. interviews: [{ asked: [text, ...] }].
export function guideQuestions(interviews) {
  const seen = new Map();
  interviews.forEach(({ asked }) => {
    const once = new Set();
    asked.forEach((text, at) => {
      const key = keyOf(text);
      if (!key || once.has(key)) return;
      once.add(key);
      const entry = seen.get(key) ?? { text, interviews: 0, place: 0 };
      entry.interviews += 1;
      entry.place += at / Math.max(1, asked.length - 1);
      seen.set(key, entry);
    });
  });
  const needed = Math.max(2, Math.ceil(interviews.length * GUIDE_SHARE));
  return [...seen.values()]
    .filter((e) => e.interviews >= needed)
    .sort((a, b) => a.place / a.interviews - b.place / b.interviews)
    .map((e) => e.text);
}

// The guide question a question asks, by its number from 1, or 0.
function guideNumber(text, guide, guideWords) {
  const words = wordsOf(text);
  let best = 0;
  let bestOverlap = SIMILAR_WORDING;
  guideWords.forEach((g, k) => {
    const o = overlap(words, g);
    if (o >= bestOverlap) { best = k + 1; bestOverlap = o; }
  });
  return best;
}

const naturalOrder = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

// files: [{ name, text, codings? }], codings: [{ code, start, end }] as
// places in the file's text (from a REFI-QDA project). variables:
// { fileName: { name: value } }, from a spreadsheet chosen with the
// transcripts. Returns { rows, codings, summary }: rows as arrays, the
// header first, ready to write as a sheet; codings: [{ row, code, from,
// to }] by data row (0 is the first answer), from and to null for a code on
// the whole answer.
// Interviews are named "Interview 1", "Interview 2" in file-name order, as
// file names often hold the person's name.
export function transcriptRows(files, variables = {}) {
  const sorted = [...files].sort((a, b) => naturalOrder(a.name, b.name));
  const interviews = sorted.map((file, n) => {
    const { meta, turns } = parseTranscript(file.text);
    const interviewer = interviewerOf(turns);
    const asked = turns.filter((t) => interviewer !== null && t.speaker === interviewer).map((t) => t.text);
    const extra = variables[file.name.replace(/\.[^.]+$/, '').toLocaleLowerCase()] ?? {};
    return { id: `Interview ${n + 1}`, meta: { ...meta, ...extra }, turns, interviewer, asked, codings: file.codings ?? [] };
  });
  const guide = guideQuestions(interviews);
  const guideWords = guide.map(wordsOf);
  const metaNames = [...new Set(interviews.flatMap((i) => Object.keys(i.meta)))];
  const header = ['Interview', 'Question number', 'Question', 'Answer', ...metaNames];
  const rows = [header];
  const codings = [];
  for (const interview of interviews) {
    let number = 0;
    for (const { speaker, text, pieces } of interview.turns) {
      if (interview.interviewer !== null && speaker === interview.interviewer) {
        number = guideNumber(text, guide, guideWords) || number;
        continue;
      }
      const question = guide.length ? (guide[number - 1] ?? 'Before the first guide question') : 'Interview';
      rows.push([interview.id, guide.length ? number : 1, question, text, ...metaNames.map((m) => interview.meta[m] ?? '')]);
      for (const { code, start, end } of interview.codings) {
        const place = placeInTurn(pieces, start, end);
        if (!place) continue;
        // The answer is read without spaces at either end.
        const shown = text.trim();
        const lead = text.length - text.trimStart().length;
        const from = Math.max(0, place.from - lead);
        const to = Math.min(shown.length, place.to - lead);
        if (!(to > from)) continue;
        const whole = to - from >= WHOLE * shown.length;
        codings.push({ row: rows.length - 2, code, from: whole ? null : from, to: whole ? null : to });
      }
    }
  }
  return {
    rows,
    codings,
    summary: {
      interviews: interviews.length,
      answers: rows.length - 1,
      guide: guide.length,
      withoutSpeakers: interviews.filter((i) => i.interviewer === null).length,
      codes: new Set(codings.map((c) => c.code)).size,
      codings: codings.length,
    },
  };
}
