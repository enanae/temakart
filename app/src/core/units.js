// Splits answers into paragraphs, the unit people read and compare.
// A paragraph ends at a blank line; a short answer stays whole.
// Pure functions: the same answers always give the same units.

const PARAGRAPH_BREAK = /\n\s*\n/;

export function splitParagraphs(text) {
  return text.split(PARAGRAPH_BREAK).map((p) => p.trim()).filter(Boolean);
}

// answers: [{ answerId, personId, question, text, background }]
// Returns one unit per paragraph, carrying what the reader needs to place it.
export function buildParagraphUnits(answers) {
  return answers.flatMap((answer) => {
    const paragraphs = splitParagraphs(answer.text);
    return paragraphs.map((text, i) => ({
      id: paragraphs.length > 1 ? `${answer.answerId}-P${i + 1}` : answer.answerId,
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
