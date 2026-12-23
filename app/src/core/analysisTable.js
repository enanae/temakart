// The analysis table (Graneheim and Lundman 2004; Erlingsson and
// Brysiewicz 2017): one row per meaning unit and code, with the condensed
// meaning unit and the levels the code sits in. Design round 64 (Q7): the
// same rows are shown on screen and saved as the analysis-table file, and
// the person chooses example rows for the thesis appendix. One row per
// judgement besides: a unit judged relevant or not relevant, a theme an
// answer fits, a student's account placed, a framework cell, a question
// summary. Pure functions; texts pass through De-identify's placeholders.
import { UNIT_LABEL, UNIT_ROLES, condensedOf, relevanceOf, meaningUnitsOf, REASON_NAMES } from './meaningUnits.js';
import { columnName } from './frameworkMatrix.js';

export const HEAD = ['student', 'question', 'answer_id', 'unit', 'start', 'end', 'meaning_unit', 'condensed_meaning_unit', 'label', 'subcategory', 'category', 'theme', 'role', 'value', 'by'];

// A code's place as columns, from the top of its branch: one level is a
// category; two are a subcategory in a category; three or more add the
// theme on top (deeper levels join the theme, with " > ").
export function levelsOf(names) {
  if (!names.length) return { subcategory: '', category: '', theme: '' };
  if (names.length === 1) return { subcategory: '', category: names[0], theme: '' };
  if (names.length === 2) return { subcategory: names[1], category: names[0], theme: '' };
  const [subcategory, category] = [names.at(-1), names.at(-2)];
  return { subcategory, category, theme: names.slice(0, -2).join(' > ') };
}

// The key of a row, kept when the person chooses it as an example.
export const rowKey = (row) => [row.answerId, row.segment ?? '', row.kind, row.label ?? '', row.role ?? ''].join('|');

// rows: [{ kind: 'code' | 'unit' | 'judgement', student, question,
// answerId, segment, unit, from, to, meaningUnit, condensed, label,
// subcategory, category, theme, role, value, by, key }]. own(text, where)
// shows the person's text with placeholders; part(answer, { from, to })
// the answer's words with placeholders.
export function analysisRows(project, { answers, numbers, own = (text) => text, part = (a, s) => a.text.slice(s.from, s.to) }) {
  const book = project.categories;
  const pathOf = (category) => {
    const names = [];
    for (let c = category; c; c = book.parentOf(c)) names.unshift(own(c.name, 'code, category or summary'));
    return names;
  };
  const placesOf = (code) => {
    const places = book.categoriesOf(code).map(pathOf);
    return places.length ? places : [[]];
  };
  const byId = new Map(answers.map((a) => [String(a.id), a]));
  const studentOf = (personId) => numbers.get(personId) ?? numbers.get(String(personId)) ?? '';
  const personNumber = new Map(answers.map((a) => [String(a.personId), studentOf(a.personId)]));
  const rows = [];
  const push = (row) => { const r = { subcategory: '', category: '', theme: '', role: '', value: '', by: '', condensed: '', meaningUnit: '', ...row }; r.key = rowKey(r); rows.push(r); };
  for (const a of answers) {
    const units = meaningUnitsOf({ id: String(a.id), text: a.text }, project.codes, project.judgements);
    units.forEach(({ unit, from, to, codes }, i) => {
      const whole = unit.segment == null;
      const words = own(part(a, { from, to }), 'meaning unit');
      const condensed = condensedOf(project.judgements, unit);
      const base = {
        student: studentOf(a.personId), question: a.question ?? '', answerId: String(a.id), segment: unit.segment ?? null,
        unit: whole ? 'whole answer' : `part ${units.filter((u) => u.unit.segment != null).indexOf(units[i]) + 1}`,
        from: whole ? '' : from, to: whole ? '' : to, meaningUnit: words,
        condensed: condensed ? own(condensed, 'condensed meaning unit') : '',
        sameAsText: Boolean(condensed) && condensed.trim() === a.text.slice(from, to).trim(),
      };
      for (const code of codes) for (const names of placesOf(code)) push({ ...base, kind: 'code', label: own(code, 'code, category or summary'), ...levelsOf(names), _code: code });
      const mark = relevanceOf(project.judgements, unit);
      if (mark) push({ ...base, kind: 'unit', label: '', role: mark.role, value: mark.value ? (REASON_NAMES[mark.value] ?? mark.value) : '', by: 'you' });
      else if (!codes.length && condensed) push({ ...base, kind: 'unit', label: '' });
    });
  }
  for (const j of project.judgements.list) {
    if (j.label === UNIT_LABEL.CONDENSED || j.label === UNIT_LABEL.RELEVANCE) continue;
    const category = book.byId(j.label);
    const label = category ? own(category.name, 'code, category or summary') : own(columnName(j.label), 'code, category or summary');
    const names = category ? pathOf(category) : placesOf(j.label)[0];
    const value = j.value != null ? own(String(j.value), 'code, category or summary') : '';
    const common = { kind: 'judgement', label, ...levelsOf(names), role: j.role ?? '', value, by: j.by ?? '', segment: j.unit.segment ?? null };
    if (j.unit.question != null) { push({ ...common, student: '', question: j.unit.question, answerId: '', unit: 'every answer to the question', from: '', to: '', label: '', subcategory: '', category: '', theme: '' }); continue; }
    if (j.unit.student != null) { push({ ...common, student: personNumber.get(String(j.unit.student)) ?? '', question: '', answerId: '', unit: 'whole student', from: '', to: '' }); continue; }
    const a = byId.get(String(j.unit.answer));
    if (!a) continue;
    push({ ...common, student: studentOf(a.personId), question: a.question ?? '', answerId: String(a.id), unit: 'whole answer', from: '', to: '' });
  }
  return rows;
}

export const csvCells = (row) => [row.student, row.question, row.answerId, row.unit, row.from, row.to, row.meaningUnit, row.condensed, row.label, row.subcategory, row.category, row.theme, row.role, row.value, row.by];

// The levels with a name in any row: the on-screen table shows the theme
// column only once a theme exists, and so on.
export function shownLevels(rows) {
  return ['subcategory', 'category', 'theme'].filter((level) => rows.some((r) => r[level]));
}

// The table as it is read (plan 6, week 2): one row per meaning unit, its
// words once, with a line for each code. [{ key, keys, lines: [row] }]:
// keys are the keys of its lines, the first one names the unit.
export function unitsOf(rows) {
  const units = [];
  for (const row of rows) {
    const last = units.at(-1);
    const same = last && last.lines[0].answerId === row.answerId && (last.lines[0].segment ?? '') === (row.segment ?? '');
    if (same) { last.lines.push(row); last.keys.push(row.key); } else units.push({ key: row.key, keys: [row.key], lines: [row] });
  }
  return units;
}

// Units the person chose as examples, in table order, with how many the
// table has (walk change 4: examples are printed with the total). chosen
// holds row keys, so an example chosen before units were rows still is one.
export function examplesOf(units, chosen = []) {
  const keys = new Set(chosen);
  return { units: units.filter((u) => u.keys.some((k) => keys.has(k))), of: units.length };
}
