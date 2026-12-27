// Plain words for a similarity score, so nobody has to read decimals.
//
// Each embedding model has a scale of its own, so the same score means
// different things. Measured on the made-up survey (27 Dec 2026, hand-coded
// key, five similar answers each), similar answers that share an idea with
// the open one:
//                      Loosely similar   Similar   Very similar
//   multilingual model      29 %           44 %        93 %
//   Norwegian model         34 %           55 %       100 % (20 answers)
//
// similar, verySimilar: where the words begin. mentioned: a search whose most
// similar sentence is under it may be about something the answers do not
// mention (answerSearch.js).
const MULTILINGUAL = Object.freeze({ similar: 0.7, verySimilar: 0.85, mentioned: 0.4 });
const NORWEGIAN = Object.freeze({ similar: 0.6, verySimilar: 0.8, mentioned: 0.45 });

// modelId: as in the model's list of files; null before a model has read
// the file.
export const scaleOf = (modelId) => (modelId?.startsWith('nb-sbert') ? NORWEGIAN : MULTILINGUAL);

export function closenessLabel(similarity, { similar, verySimilar }) {
  if (similarity >= verySimilar) return 'Very similar';
  if (similarity >= similar) return 'Similar';
  return 'Loosely similar';
}
