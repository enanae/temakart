// Splits interview data into the units we can embed: whole interviews,
// answers, paragraphs and sentences. Pure functions, no browser APIs.

const PARAGRAPH_BREAK = /\n\s*\n/;
// A sentence ends at . ! ? or … followed by whitespace.
const SENTENCE_END = /(?<=[.!?…])\s+(?=\S)/;
// Transcription marks such as "(ler)" or "[uhørbart]" on their own.
const TRANSCRIPTION_MARK = /^[([][^)\]]*[)\]]\.?$/;

export const UNIT_KINDS = ['interview', 'answer', 'paragraph', 'sentence'];

export function splitParagraphs(text) {
  return text.split(PARAGRAPH_BREAK).map((p) => p.trim()).filter(Boolean);
}

// A transcription mark that stands alone after a full stop belongs to the
// sentence before it, not to a sentence of its own.
function attachLoneMarks(sentences, piece) {
  if (TRANSCRIPTION_MARK.test(piece) && sentences.length > 0) {
    sentences[sentences.length - 1] += ` ${piece}`;
  } else {
    sentences.push(piece);
  }
  return sentences;
}

export function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(SENTENCE_END)
    .map((s) => s.trim())
    .filter(Boolean)
    .reduce(attachLoneMarks, []);
}

function answerUnits(answers) {
  return answers.map((a) => ({ id: a.answerId, interviewId: a.interviewId, text: a.text }));
}

function paragraphUnits(answers) {
  return answers.flatMap((a) =>
    splitParagraphs(a.text).map((text, i) => ({
      id: `${a.answerId}-P${i + 1}`,
      interviewId: a.interviewId,
      answerId: a.answerId,
      text,
    })),
  );
}

function sentenceUnits(answers) {
  return answers.flatMap((a) =>
    splitParagraphs(a.text).flatMap((paragraph, p) =>
      splitSentences(paragraph).map((text, s) => ({
        id: `${a.answerId}-P${p + 1}-${s + 1}`,
        interviewId: a.interviewId,
        answerId: a.answerId,
        text,
      })),
    ),
  );
}

function interviewUnits(answers) {
  const byInterview = new Map();
  for (const a of answers) {
    if (!byInterview.has(a.interviewId)) byInterview.set(a.interviewId, []);
    byInterview.get(a.interviewId).push(a.text);
  }
  return [...byInterview].map(([id, texts]) => ({ id, interviewId: id, text: texts.join('\n\n') }));
}

const BUILDERS = {
  interview: interviewUnits,
  answer: answerUnits,
  paragraph: paragraphUnits,
  sentence: sentenceUnits,
};

// answers: [{ answerId, interviewId, text }] with empty answers removed.
export function buildUnits(answers, kind) {
  const build = BUILDERS[kind];
  if (!build) throw new Error(`Unknown unit kind: ${kind}`);
  return build(answers);
}
