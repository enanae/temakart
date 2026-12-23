// The made-up students of test-data/recognisable as a project with codes,
// themes and quotes, for the tests of files for readers.
import { readFileSync } from 'node:fs';
import { buildParagraphUnits } from '../../src/core/units.js';
import { answersFromUnits, blindNumbers } from '../../src/core/answers.js';
import { Project } from '../../src/core/project.js';

export const DATA = JSON.parse(readFileSync(new URL('../../../test-data/recognisable/students.json', import.meta.url), 'utf8'));

export function recognisable(method = { id: 'ta', kind: 'reflexive', called: 'themes' }) {
  const raw = DATA.students.flatMap((s) => s.quotes.map((text, k) => ({ answerId: `${s.id}-S${k + 1}`, personId: s.id, question: `q${k + 1}`, background: { Studieprogram: s.Studieprogram }, text })));
  const answers = answersFromUnits(buildParagraphUnits(raw));
  const project = new Project();
  project.chooseMethod({ help: 'while', label: 'Test', ...method });
  const idOf = (n) => `REC-${String(n).padStart(2, '0')}`;
  for (const [name, students] of Object.entries(DATA.themes)) {
    const code = name.toLowerCase();
    project.categories.create(name).codes.push(code);
    for (const n of students) {
      for (const a of answers.filter((x) => x.personId === idOf(n))) {
        project.codeAnswer(a.id, code);
        if (!project.quotes.ofAnswer(a.id).length) project.chooseQuote({ answerId: a.id, personId: a.personId, from: 0, to: a.text.length }, { who: `student ${n}`, words: 9 });
      }
    }
  }
  const context = { answers, answersById: new Map(answers.map((a) => [a.id, a])), numbers: blindNumbers(answers.map((a) => a.personId)), groupNames: ['Studieprogram'], shownAnswer: (a) => project.deid.shown(a.text, a.personId, a.id) };
  return { project, context, units: buildParagraphUnits(raw) };
}
