// Two-week plan, story B2 (expert review cause 6; design round 57 left the
// roles supports and contradicts to build). An answer is evidence for or
// against a theory you bring (abductive analysis: it fits the theory, or
// it surprises it; Timmermans and Tavory 2012) or a relation between
// categories (grounded theory: a relation is checked against the answers,
// and an answer that goes against it is a negative case; Corbin and Strauss
// 2015, Charmaz 2014). Each mark is a judgement in the one store: unit
// { answer }, label theory:<id> or relation:<id>, role supports or
// contradicts; the two exclude each other. For a theory, "surprising" is
// kept in the theory book, where it was before, and stands for contradicts.
export const EVIDENCE = Object.freeze({ SUPPORTS: 'supports', CONTRADICTS: 'contradicts' });

export const theoryLabel = (id) => `theory:${id}`;
export const relationLabel = (id) => `relation:${id}`;

// The role an answer has under the label, or null.
export function evidenceOf(project, label, answerId) {
  for (const role of Object.values(EVIDENCE)) if (project.judgements.find({ answer: answerId }, label, role)) return role;
  return null;
}

// { supports: [answer ids], contradicts: [answer ids] }, in the order judged.
export function evidenceFor(project, label) {
  return {
    supports: project.judgements.answersWith(label, EVIDENCE.SUPPORTS),
    contradicts: project.judgements.answersWith(label, EVIDENCE.CONTRADICTS),
  };
}

// Sets the answer's role under the label: role, or null for none. Returns
// whether it changed.
export function setEvidence(project, label, answerId, role) {
  const was = evidenceOf(project, label, answerId);
  if (was === role) return false;
  if (was) project.judgements.remove({ answer: answerId }, label, was);
  if (role) project.judgements.add({ unit: { answer: answerId }, label, role });
  return true;
}

// Takes every mark under the label away (its theory or relation is gone).
export function forgetEvidence(project, label) {
  for (const role of Object.values(EVIDENCE)) for (const id of project.judgements.answersWith(label, role)) project.judgements.remove({ answer: id }, label, role);
}
