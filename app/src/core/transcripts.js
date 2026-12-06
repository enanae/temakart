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

const tidy = (text) => text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

// { meta: { name: value }, turns: [{ speaker, text }] }. Without speaker
// labels, the whole text is one turn with no speaker.
export function parseTranscript(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const uses = new Map();
  for (const line of lines) {
    const found = labelOf(line);
    if (found) uses.set(found.label, (uses.get(found.label) ?? 0) + 1);
  }
  const isSpeaker = (label) => (uses.get(label) ?? 0) >= 2;
  const meta = {};
  const turns = [];
  let turn = null;
  for (const line of lines) {
    const found = labelOf(line);
    if (found && isSpeaker(found.label)) {
      turn = { speaker: found.label, lines: [found.rest] };
      turns.push(turn);
    } else if (found && !turn && found.rest.trim()) {
      meta[found.label] = found.rest.trim();
    } else if (turn) {
      turn.lines.push(line);
    } else if (line.trim()) {
      turn = { speaker: null, lines: [line] };
      turns.push(turn);
    }
  }
  return { meta, turns: turns.map((t) => ({ speaker: t.speaker, text: tidy(t.lines.join('\n')) })).filter((t) => t.text) };
}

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

// files: [{ name, text }]. variables: { fileName: { name: value } }, from
// a spreadsheet chosen with the transcripts. Returns { columns, rows,
// summary }: rows as arrays, the header first, ready to write as a sheet.
// Interviews are named "Interview 1", "Interview 2" in file-name order, as
// file names often hold the person's name.
export function transcriptRows(files, variables = {}) {
  const sorted = [...files].sort((a, b) => naturalOrder(a.name, b.name));
  const interviews = sorted.map((file, n) => {
    const { meta, turns } = parseTranscript(file.text);
    const interviewer = interviewerOf(turns);
    const asked = turns.filter((t) => interviewer !== null && t.speaker === interviewer).map((t) => t.text);
    const extra = variables[file.name.replace(/\.[^.]+$/, '').toLocaleLowerCase()] ?? {};
    return { id: `Interview ${n + 1}`, meta: { ...meta, ...extra }, turns, interviewer, asked };
  });
  const guide = guideQuestions(interviews);
  const guideWords = guide.map(wordsOf);
  const metaNames = [...new Set(interviews.flatMap((i) => Object.keys(i.meta)))];
  const header = ['Interview', 'Question number', 'Question', 'Answer', ...metaNames];
  const rows = [header];
  for (const interview of interviews) {
    let number = 0;
    // Without speaker labels, each paragraph is an answer.
    const turns = interview.turns.every((t) => t.speaker === null)
      ? interview.turns.flatMap((t) => t.text.split(/\n\s*\n/).map((p) => ({ speaker: null, text: p.trim() })).filter((p) => p.text))
      : interview.turns;
    for (const { speaker, text } of turns) {
      if (interview.interviewer !== null && speaker === interview.interviewer) {
        number = guideNumber(text, guide, guideWords) || number;
        continue;
      }
      const question = guide.length ? (guide[number - 1] ?? 'Before the first guide question') : 'Interview';
      rows.push([interview.id, guide.length ? number : 1, question, text, ...metaNames.map((m) => interview.meta[m] ?? '')]);
    }
  }
  return {
    rows,
    summary: {
      interviews: interviews.length,
      answers: rows.length - 1,
      guide: guide.length,
      withoutSpeakers: interviews.filter((i) => i.interviewer === null).length,
    },
  };
}
