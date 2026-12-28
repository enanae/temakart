// The Read choice (project.codingPattern) that lists the answers opened for
// coding and left without a code (backlog 14.2). Some have nothing to code,
// others were passed by: only reading them again tells which.
export const UNCODED = 'uncoded';

// butNot: the id of an answer not to count: the open one has no code yet only
// because it is being read now.
export function uncodedIds({ answers, codes, readAnswers, butNot = null }) {
  return answers.filter(({ id }) => id !== butNot && readAnswers.has(id) && !codes.codesOf(id).length).map(({ id }) => id);
}
