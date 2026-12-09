// Two-week plan, story B3 (design round 60, team work beyond agreement;
// left over from PR 305 and 314). The coding file, the one exchange file
// between coders, also carries every judgement (placements, framework
// summaries, fits, evidence, search-term checks, question summaries) with
// the name of who made it, and the named patterns of computational grounded
// theory (Nelson 2020) with their answers. Labels travel by name, since
// another coder's categories and theories have ids of their own. Only ids,
// names and the coder's own words go in, never answer text; the coder's
// own words pass through de-identification first.
import { sameName } from './names.js';

export const JUDGEMENTS_SHEET = 'Judgements';
export const PATTERNS_SHEET = 'Patterns';
const J = Object.freeze({ unitKind: 'Unit kind', unit: 'Unit', labelKind: 'Label kind', label: 'Label', role: 'Role', value: 'Value', by: 'By', at: 'When' });
const P = Object.freeze({ pattern: 'Pattern', answer: 'Answer id' });
export const SURPRISES_SHEET = 'Surprises';
const S = Object.freeze({ theory: 0, answer: 1, why: 2 });
const PREFIXES = ['theory', 'relation', 'term', 'question'];

// A judgement's label as { kind, name }, by name rather than by id.
export function labelByName(project, label) {
  const category = project.categories.byId(label);
  if (category) return { kind: 'category', name: category.name };
  const [prefix, ...rest] = label.split(':');
  const id = rest.join(':');
  if (PREFIXES.includes(prefix) && rest.length) {
    if (prefix === 'theory') return { kind: 'theory', name: project.theories.byId(id)?.name ?? id };
    if (prefix === 'relation') {
      const r = project.relations.relations.find((x) => x.id === id);
      const end = (t) => (t.kind === 'category' ? project.categories.byId(t.ref)?.name ?? t.ref : t.ref);
      return { kind: 'relation', name: r ? `${end(r.from)} ${r.words} ${end(r.to)}` : id };
    }
    return { kind: prefix, name: id };
  }
  return { kind: project.findCode(label) ? 'code' : 'other', name: label };
}

// The label in this project that a { kind, name } from a file stands for,
// or null when this project has nothing of that name.
export function labelFromName(project, { kind, name }) {
  if (kind === 'category') return project.categories.categories.find((c) => sameName(c.name, name))?.id ?? null;
  if (kind === 'theory') { const t = project.theories.theories.find((x) => sameName(x.name, name)); return t ? `theory:${t.id}` : null; }
  if (kind === 'term' || kind === 'question') return `${kind}:${name}`;
  if (kind === 'code') return project.findCode(name);
  return null; // relations and others are read beside, not taken over
}

const unitOf = (unit) => (unit.student != null ? ['student', unit.student]
  : unit.question != null ? ['question', unit.question]
    : unit.segment != null ? ['segment', `${unit.answer}#${unit.segment}`] : ['answer', unit.answer]);

// me: this coder's name, for the judgements made in this browser ('you').
export function judgementsSheet(project, me = '', shown = (text) => text) {
  const list = project.judgements.list;
  if (!list.length) return null;
  const rows = list.map((j) => {
    const [unitKind, unit] = unitOf(j.unit);
    const { kind, name } = labelByName(project, j.label);
    const value = typeof j.value === 'string' ? shown(j.value) : j.value ?? '';
    return [unitKind, unit, kind, name, j.role ?? '', value, j.by === 'you' || !j.by ? me : j.by, j.at ?? ''];
  });
  return { name: JUDGEMENTS_SHEET, rows: [[J.unitKind, J.unit, J.labelKind, J.label, J.role, J.value, J.by, J.at], ...rows] };
}

export function patternsSheet(project) {
  const named = (project.computerTools?.patterns ?? []).filter((p) => p.name);
  if (!named.length) return null;
  return { name: PATTERNS_SHEET, rows: [[P.pattern, P.answer], ...named.flatMap((p) => p.answerIds.map((id) => [p.name, id]))] };
}

// Expert review A12: the answers marked surprising for each theory, with
// the line on why. shown(text, where): the person's text with placeholders.
export function surprisesSheet(project, shown = (t) => t) {
  const book = project.theories;
  const rows = (book?.theories ?? []).flatMap((theory) => book.surprisesFor(theory.id).map((answer) => [shown(theory.name, 'theory name'), answer, shown(book.whyOf(answer, theory.id), 'why it does not fit')]));
  return rows.length ? { name: SURPRISES_SHEET, rows: [['Theory', 'Answer id', 'Why it does not fit'], ...rows] } : null;
}

const text = (v) => (v === undefined || v === null ? '' : String(v).trim());

// [{ theory, answerId, why }] from a file, or [].
export function readSurprises(sheets) {
  const sheet = sheets.find((s) => s.name === SURPRISES_SHEET);
  if (!sheet) return [];
  return sheet.rows.slice(1).map((r) => ({ theory: text(r[S.theory]), answerId: text(r[S.answer]), why: text(r[S.why]) })).filter((x) => x.theory && x.answerId);
}

// The theories a partner found an answer surprising for, by name.
export const partnerSurprises = (partner, answerId) => (partner?.surprises ?? []).filter((x) => x.answerId === String(answerId));

// [{ unit, label: { kind, name }, role, value, by, at }] from a file, or [].
export function readJudgements(sheets, coder = '') {
  const sheet = sheets.find((s) => s.name === JUDGEMENTS_SHEET);
  if (!sheet) return [];
  return sheet.rows.map((r) => {
    const kind = text(r[J.unitKind]);
    const id = text(r[J.unit]);
    const unit = kind === 'student' ? { student: id } : kind === 'question' ? { question: id }
      : kind === 'segment' ? { answer: id.split('#')[0], segment: id.split('#').slice(1).join('#') } : { answer: id };
    const value = r[J.value];
    return { unit, label: { kind: text(r[J.labelKind]), name: text(r[J.label]) }, role: text(r[J.role]) || null, value: value === '' || value === undefined ? undefined : value, by: text(r[J.by]) || coder, at: text(r[J.at]) || undefined };
  }).filter((j) => id(j.unit) && j.label.name);
}
const id = (unit) => unit.student ?? unit.question ?? unit.answer;

// [{ name, answerIds }] from a file, or [].
export function readPatterns(sheets) {
  const sheet = sheets.find((s) => s.name === PATTERNS_SHEET);
  if (!sheet) return [];
  const byName = new Map();
  for (const r of sheet.rows) {
    const name = text(r[P.pattern]);
    const answer = text(r[P.answer]);
    if (name && answer) byName.set(name, [...(byName.get(name) ?? []), answer]);
  }
  return [...byName].map(([name, answerIds]) => ({ name, answerIds }));
}

// Restoring your own coding: the judgements whose labels this project has
// (after its codebook and categories came back) go back in, with their
// authors and times. Returns how many.
export function restoreJudgements(project, judgements) {
  let n = 0;
  for (const j of judgements) {
    const label = labelFromName(project, j.label);
    if (label && project.judgements.add({ unit: j.unit, label, role: j.role, value: j.value, by: j.by || 'you', at: j.at })) n += 1;
  }
  return n;
}

// Round 60, side by side for whole accounts (Åkerlind 2005): the category
// the partner placed a student's account in, by name, or null.
export function partnerPlacement(partner, personId) {
  return partner?.judgements?.find((j) => j.unit.student === String(personId) && j.role === 'primary' && j.label.kind === 'category')?.label.name ?? null;
}
