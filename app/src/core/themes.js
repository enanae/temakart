// A theme is something a person names and fills with answers they have
// confirmed. The tool may propose answers, but only a "yes" adds one.
// Answers are referred to by unit id, so a saved theme book never holds
// interview text.

export const HIGHLIGHTERS = ['--hl1', '--hl2', '--hl3', '--hl4', '--hl5', '--hl6'];
const PROPOSALS_SHOWN = 5;

// Six highlighters, each plain first and then striped, so up to twelve
// themes never look the same. After that the looks repeat.
const LOOKS = [false, true].flatMap((striped) => HIGHLIGHTERS.map((colour) => ({ colour, striped })));

const sameName = (a, b) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

export class Theme {
  constructor({ name, colour, striped = false, members = [], rejected = [], proposed = [] }) {
    this.name = name;
    this.colour = colour;
    this.striped = striped;
    this.members = new Set(members);
    this.rejected = new Set(rejected);
    this.proposed = new Set(proposed); // members that came from a tool proposal
  }

  has(unitId) { return this.members.has(unitId); }

  add(unitId) {
    this.members.add(unitId);
    this.rejected.delete(unitId);
  }

  remove(unitId) {
    this.members.delete(unitId);
    this.proposed.delete(unitId);
  }

  confirmProposal(unitId) {
    this.add(unitId);
    this.proposed.add(unitId);
  }

  rejectProposal(unitId) { this.rejected.add(unitId); }

  toJSON() {
    return {
      name: this.name,
      colour: this.colour,
      striped: this.striped,
      members: [...this.members],
      rejected: [...this.rejected],
      proposed: [...this.proposed],
    };
  }
}

// One model for themes (6 Dec 2026): in a project with a method, a theme
// made on the old reading screen becomes a code with the same name, on
// every answer that has one of its confirmed paragraphs. Once, written in
// the audit trail; the themes themselves are kept as they were.
// answerIdOf(unitId): the answer a paragraph belongs to, or undefined.
export function carryThemesIntoCodes(project, book, answerIdOf) {
  if (!project.method || project.themesCarried) return 0;
  let carried = 0;
  for (const theme of book.themes) {
    const answers = new Set([...theme.members].map(answerIdOf).filter(Boolean));
    let added = 0;
    for (const answerId of answers) if (project.codeAnswer(answerId, theme.name) !== null) added++;
    if (answers.size) {
      project.history.add(`Theme “${theme.name}” from Theme suggestions became the code “${project.findCode(theme.name) ?? theme.name}” on ${answers.size} ${answers.size === 1 ? 'answer' : 'answers'}`);
      carried++;
    }
  }
  project.themesCarried = true;
  return carried;
}

export class ThemeBook {
  constructor(themes = []) { this.themes = themes; }

  static fromJSON(list) { return new ThemeBook(list.map((t) => new Theme(t))); }

  // Throws when the name is empty or already taken, so the caller can say why.
  create(name, firstUnitId) {
    this.checkName(name);
    const theme = new Theme({ name: name.trim(), ...this.freeLook(), members: firstUnitId ? [firstUnitId] : [] });
    this.themes.push(theme);
    return theme;
  }

  rename(theme, name) {
    this.checkName(name, theme);
    theme.name = name.trim();
  }

  // Returns what is needed to put the theme back with restore().
  remove(theme) {
    const index = this.themes.indexOf(theme);
    this.themes.splice(index, 1);
    return { theme, index };
  }

  restore({ theme, index }) {
    this.themes.splice(Math.min(index, this.themes.length), 0, theme);
  }

  checkName(name, except = null) {
    if (!name.trim()) throw new Error('Type a name for the theme first.');
    if (this.themes.some((t) => t !== except && sameName(t.name, name))) {
      throw new Error(`There is already a theme called “${name.trim()}”.`);
    }
  }

  // The first look no theme is using, so a deleted theme's colour comes back.
  freeLook() {
    const used = (look) => this.themes.some((t) => t.colour === look.colour && t.striped === look.striped);
    return LOOKS.find((look) => !used(look)) ?? LOOKS[this.themes.length % LOOKS.length];
  }

  themesOf(unitId) { return this.themes.filter((t) => t.has(unitId)); }

  toJSON() { return this.themes.map((t) => t.toJSON()); }
}

// "More like these": units that turn up among the neighbours of the
// confirmed answers, scored by summed similarity. Units the person said
// no to, or already confirmed, are skipped.
// neighboursById: Map(unitId -> [[unitId, similarity], ...])
export function proposalsFor(theme, neighboursById, count = PROPOSALS_SHOWN) {
  const score = new Map();
  for (const member of theme.members) {
    for (const [other, similarity] of neighboursById.get(member) ?? []) {
      if (theme.members.has(other) || theme.rejected.has(other)) continue;
      score.set(other, (score.get(other) ?? 0) + similarity);
    }
  }
  return [...score].sort((a, b) => b[1] - a[1]).slice(0, count).map(([id]) => id);
}

export function peopleCount(theme, unitsById) {
  return new Set([...theme.members].map((id) => unitsById.get(id)?.personId)).size;
}
