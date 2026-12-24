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
export const PATTERN_CHECKS_SHEET = 'Pattern checks';
const C = Object.freeze({ pattern: 'Pattern', answer: 'Answer id', inside: 'In the cluster', fits: 'Fits the name', by: 'By' });
export const SURPRISES_SHEET = 'Surprises';
export const MEMOS_SHEET = 'Memos';
const M = Object.freeze({ about: 'About', on: 'On', also: 'Also about', text: 'Memo', by: 'By', at: 'When', discussed: 'Discussed', reflexive: 'Reflexive journal' });
const S = Object.freeze({ theory: 'Theory', answer: 'Answer id', why: 'Why it does not fit' });
const PREFIXES = ['theory', 'explanation', 'relation', 'term', 'question'];

// A judgement's label as { kind, name }, by name rather than by id.
export function labelByName(project, label) {
  // Condensed text and relevance marks (story B8) are labels of their own.
  if (label.startsWith('unit:')) return { kind: 'unit', name: label };
  const category = project.categories.byId(label);
  if (category) return { kind: 'category', name: category.name };
  const [prefix, ...rest] = label.split(':');
  const id = rest.join(':');
  if (PREFIXES.includes(prefix) && rest.length) {
    if (prefix === 'theory') return { kind: 'theory', name: project.theories.byId(id)?.name ?? id };
    if (prefix === 'explanation') return { kind: 'explanation', name: project.explanations.byId(id)?.text ?? id };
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
  if (kind === 'unit' || (kind === 'other' && name.startsWith('unit:'))) return name;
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

// Backlog 5.6: each pattern's blind sample, as fixed at its first decision,
// with this coder's decisions ("yes", "no", or empty while not decided),
// so a second coder can check the same answers blind and the two readings
// can be compared.
export function patternChecksSheet(project, me = '') {
  const sampled = (project.computerTools?.patterns ?? []).filter((p) => p.name && p.sample?.length);
  if (!sampled.length) return null;
  const said = (v) => (v === true ? 'yes' : v === false ? 'no' : '');
  const rows = sampled.flatMap((p) => p.sample.map((x) => [p.name, x.id, x.inside ? 'yes' : 'no', said(p.checked?.[x.id]), me]));
  return { name: PATTERN_CHECKS_SHEET, rows: [[C.pattern, C.answer, C.inside, C.fits, C.by], ...rows] };
}

// [{ name, sample: [{ id, inside }], checked: { id: fits }, by }] per pattern.
export function readPatternChecks(sheets) {
  const sheet = sheets.find((s) => s.name === PATTERN_CHECKS_SHEET);
  if (!sheet) return [];
  const byName = new Map();
  for (const r of sheet.rows) {
    const name = text(r[C.pattern]);
    const id = text(r[C.answer]);
    if (!name || !id) continue;
    const one = byName.get(name) ?? { name, sample: [], checked: {}, by: text(r[C.by]) };
    one.sample.push({ id, inside: text(r[C.inside]).toLowerCase() === 'yes' });
    const fits = text(r[C.fits]).toLowerCase();
    if (fits === 'yes' || fits === 'no') one.checked[id] = fits === 'yes';
    byName.set(name, one);
  }
  return [...byName.values()];
}

// A second coder takes in the first coder's patterns to check blind: each
// pattern with a fixed sample that this project has no pattern of the
// same name for comes in with that sample, none of the other coder's
// decisions, and their name as `from`. Returns how many came in.
export function takePatternsToCheck(project, checks, patterns, from) {
  const list = project.computerTools?.patterns;
  if (!list) return 0;
  let n = 0;
  for (const check of checks) {
    if (list.some((p) => sameName(p.name, check.name))) continue;
    const members = patterns.find((p) => sameName(p.name, check.name))?.answerIds ?? check.sample.filter((x) => x.inside).map((x) => x.id);
    const id = `p${list.reduce((most, p) => Math.max(most, Number(p.id.slice(1)) || 0), 0) + 1}`;
    list.push({ id, name: check.name, k: -1, runAt: null, answerIds: [...members], categoryId: null, checked: {}, sample: check.sample.map((x) => ({ ...x })), half: check.sample.length / 2, from });
    n += 1;
  }
  return n;
}

// Expert review A12: the answers marked surprising for each theory, with
// the line on why. shown(text, where): the person's text with placeholders.
export function surprisesSheet(project, shown = (t) => t) {
  const book = project.theories;
  const rows = (book?.theories ?? []).flatMap((theory) => book.surprisesFor(theory.id).map((answer) => [shown(theory.name, 'theory name'), answer, shown(book.whyOf(answer, theory.id), 'why it does not fit')]));
  return rows.length ? { name: SURPRISES_SHEET, rows: [[S.theory, S.answer, S.why], ...rows] } : null;
}

const text = (v) => (v === undefined || v === null ? '' : String(v).trim());

// [{ theory, answerId, why }] from a file, or [].
export function readSurprises(sheets) {
  const sheet = sheets.find((s) => s.name === SURPRISES_SHEET);
  if (!sheet) return [];
  // Rows come back keyed by the header (file/workbook.js readSheets).
  return sheet.rows.map((r) => ({ theory: text(r[S.theory]), answerId: text(r[S.answer]), why: text(r[S.why]) })).filter((x) => x.theory && x.answerId);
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

// Backlog 5.4: memos travel in the coding file with their author. A memo's
// subjects go by name (a category's name, not its id), as labels do; the
// text is de-identified by shown(). Columns: About (kind), On (name or id),
// Also (more subjects, "kind: name" separated by " | "), Memo, By, When
// (ISO time), Discussed, Reflexive journal.
const subjectName = (project, { kind, ref }) => (kind === 'category' ? project.categories.byId(ref)?.name ?? '' : ref ?? '');

export function memosSheet(project, me = '', shown = (t) => t) {
  const memos = project.memos?.memos ?? [];
  if (!memos.length) return null;
  const rows = memos.map((m) => [m.about.kind, subjectName(project, m.about), (m.also ?? []).map((a) => `${a.kind}: ${subjectName(project, a)}`).join(' | '), shown(m.text, 'memo'), m.by || me, new Date(m.at).toISOString(), m.discussed ? 'yes' : '', m.reflexive ? 'yes' : '']);
  return { name: MEMOS_SHEET, rows: [[M.about, M.on, M.also, M.text, M.by, M.at, M.discussed, M.reflexive], ...rows] };
}

// [{ about: { kind, name }, also: [{ kind, name }], text, by, at, discussed, reflexive }] from a file, or [].
export function readMemos(sheets, coder = '') {
  const sheet = sheets.find((s) => s.name === MEMOS_SHEET);
  if (!sheet) return [];
  const also = (cell) => text(cell).split(' | ').filter(Boolean).map((one) => { const [kind, ...rest] = one.split(': '); return { kind: kind.trim(), name: rest.join(': ').trim() }; });
  return sheet.rows.map((r) => ({
    about: { kind: text(r[M.about]), name: text(r[M.on]) }, also: also(r[M.also]), text: text(r[M.text]), by: text(r[M.by]) || coder,
    at: Date.parse(text(r[M.at])), discussed: text(r[M.discussed]) === 'yes', reflexive: text(r[M.reflexive]) === 'yes',
  })).filter((m) => m.text && m.about.kind && Number.isFinite(m.at));
}

// A subject by name back to this project's { kind, ref }: a category this
// project lacks leaves the memo on the project, so it is not lost.
function subjectFromName(project, { kind, name }) {
  if (kind === 'category') {
    const category = project.categories.categories.find((c) => sameName(c.name, name));
    return category ? { kind, ref: category.id } : null;
  }
  if (kind === 'project') return { kind, ref: null };
  return name ? { kind, ref: name } : null;
}

// Brings the memos of a coding file in. mine: true when the file is this
// coder's own (restored on another computer), so the memos are theirs;
// otherwise each keeps its author. Returns how many came in.
export function bringInMemos(project, memos, { mine = false } = {}) {
  let n = 0;
  for (const m of memos) {
    const subjects = [m.about, ...m.also].map((s) => subjectFromName(project, s)).filter(Boolean);
    const [about = { kind: 'project', ref: null }, ...rest] = subjects;
    try {
      if (project.memos.bringIn({ about, also: rest, text: m.text, at: m.at, by: mine ? '' : m.by, discussed: m.discussed, reflexive: m.reflexive })) n += 1;
    } catch { /* a subject kind this app does not know: left out */ }
  }
  return n;
}

// Backlog 5.5: named patterns from your own file come back into Pattern
// detection. They hold their answers but no run (the clusters are made on
// this computer), so the next run carries each name to the cluster that
// shares most of its answers, as a rerun does. Returns how many.
export function restorePatterns(project, patterns) {
  const list = project.computerTools?.patterns;
  if (!list) return 0;
  let n = 0;
  for (const { name, answerIds } of patterns) {
    if (list.some((p) => sameName(p.name, name))) continue;
    const id = `p${list.reduce((most, p) => Math.max(most, Number(p.id.slice(1)) || 0), 0) + 1}`;
    list.push({ id, name, k: -1, runAt: null, answerIds: [...answerIds], categoryId: project.categories.categories.find((c) => sameName(c.name, name))?.id ?? null, checked: {} });
    n += 1;
  }
  return n;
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
