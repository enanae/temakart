// A theme is something a person names and fills with answers they have
// confirmed. The tool may propose answers, but only a "yes" adds one.
// Answers are referred to by unit id, so a saved theme book never holds
// interview text.

export const HIGHLIGHTERS = ['--hl1', '--hl2', '--hl3', '--hl4', '--hl5', '--hl6'];
const PROPOSALS_SHOWN = 5;

export class Theme {
  constructor({ name, colour, members = [], rejected = [], proposed = [] }) {
    this.name = name;
    this.colour = colour;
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
      members: [...this.members],
      rejected: [...this.rejected],
      proposed: [...this.proposed],
    };
  }
}

export class ThemeBook {
  constructor(themes = []) { this.themes = themes; }

  static fromJSON(list) { return new ThemeBook(list.map((t) => new Theme(t))); }

  create(name, firstUnitId) {
    const colour = HIGHLIGHTERS[this.themes.length % HIGHLIGHTERS.length];
    const theme = new Theme({ name, colour, members: firstUnitId ? [firstUnitId] : [] });
    this.themes.push(theme);
    return theme;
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
