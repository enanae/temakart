// The memo beside the interview, the student's answers or the question being
// read in Familiarisation. It is saved with its button, and also when the
// person moves on without pressing it (28 Dec 2026: the text was gone).
export function writeInterviewMemo(ws, { personId, text }) {
  ws.project.writeMemo({ kind: 'interview', ref: personId }, text, `${ws.personName(personId).toLowerCase()}'s interview`);
  ws.interviewDraft = null;
}

// Fereday and Muir-Cochrane (2006) keep a summary with each question; in the
// other methods a note on a question is a memo on the project.
export function writeQuestionMemo(ws, { question, text, name, summary }) {
  if (summary) ws.project.setQuestionSummary(question, text, name);
  else ws.project.writeMemo({ kind: 'project' }, `${name}: ${text.trim()}`, 'the project');
  ws.questionDraft = null;
}

// Returns whether there was a memo to save.
export function saveReadingMemo(ws) {
  const [interview, question] = [ws.interviewDraft, ws.questionDraft];
  if (interview?.text.trim()) writeInterviewMemo(ws, interview);
  if (question?.text.trim()) writeQuestionMemo(ws, question);
  return Boolean(interview?.text.trim() || question?.text.trim());
}
