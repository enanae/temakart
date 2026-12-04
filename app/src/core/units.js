// Splits answers into paragraphs, the unit people read and compare.
// A paragraph ends at a blank line; a short answer stays whole.
// Pure functions: the same answers always give the same units.

const PARAGRAPH_BREAK = /\n\s*\n/;

export function splitParagraphs(text) {
  return text.split(PARAGRAPH_BREAK).map((p) => p.trim()).filter(Boolean);
}

// The id of paragraph i of an answer with count paragraphs. A short answer
// is one paragraph and keeps the answer's own id.
export function paragraphId(answerId, i, count) {
  return count > 1 ? `${answerId}-P${i + 1}` : answerId;
}

// answers: [{ answerId, personId, question, text, background }]
// Returns one unit per paragraph, carrying what the reader needs to place it.
export function buildParagraphUnits(answers) {
  return answers.flatMap((answer) => {
    const paragraphs = splitParagraphs(answer.text);
    return paragraphs.map((text, i) => ({
      id: paragraphId(answer.answerId, i, paragraphs.length),
      answerId: answer.answerId,
      personId: answer.personId,
      question: answer.question,
      background: answer.background,
      text,
    }));
  });
}

export function wordCount(text) {
  return text.split(/\s+/).filter(Boolean).length;
}
