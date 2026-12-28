// Plan 5, week 1 (one number for one thing): what each screen says about
// the counts of a project, so the route check can hold them against each
// other. A claim is { thing, value }: "students opened for coding" is
// "150 of 200". Two screens of the same project that name the same thing
// with different values disagree, whatever each one's own words are.
//
// Pure text in, claims out: a screen is what a person can read on it.

const N = '([\\d,]+)';
const PAIR = `${N} of (?:the )?${N}`;
const plain = (n) => n.replaceAll(',', '');

// Each thing and every way the app words it. A pair keeps both numbers; a
// phrase with one number is checked against that part of the pair.
const THINGS = [
  { thing: 'students opened for coding', pair: [`${PAIR} students? with at least one answer opened for coding`], done: [`out of the ${N} students? with an answer opened for coding`] },
  { thing: 'answers coded', pair: [`${PAIR} answers? coded(?! in step)`, `Codes were applied to [^:]*: ${N} answers of the ${N}`], done: [`(?<!under |code on )${N} coded answers`, `[\\d,]+ answers? opened for coding, ${N} coded`, `with a focused code yet: ${N} coded`, `for coding, and ${N} got at least one`] },
  { thing: 'answers opened for coding', pair: [`${PAIR} answers? opened for coding(?! in step)`], done: [`(?<!of |under )${N} answers opened for coding(?! and left| are in no| is in no)`, `I went through ${N} answers`, `Went through ${N} of [\\d,]+ answers so far`] },
  // A method that codes twice counts each coding step on its own answers
  // (plan 6, week 3), "298 of 597 answers on this step opened for coding" and
  // "298 of 597 answers opened for coding in step 5" (or "coded in step 6"):
  // not the project's count.
  { thing: 'answers not opened for coding', done: [`${N} answers? not opened for coding`] },
  { thing: 'answers left without a code', done: [`${N} answers? opened for coding and left without a code`] },
  { thing: 'answers with a focused code', pair: [`${PAIR} answers? with a focused code`] },
  { thing: 'answers without a focused code', done: [`${N} answers? with no focused code`] },
  { thing: 'answers in the patterns opened for coding', pair: [`${PAIR} answers? in the patterns opened for coding`] },
  { thing: 'answers read in Familiarisation', pair: [`${PAIR} (?:answers|students) read\\b`] },
  { thing: 'meaning units condensed', pair: [`${PAIR} meaning units? condensed`, `condensed ${N} meaning units? of ${N}`] },
  { thing: 'codes without a definition', pair: [`${PAIR} codes? without a definition`] },
  { thing: 'words checked', pair: [`${PAIR} words? checked`] },
  { thing: 'words to check', done: [`${N} words? to check`, `${N} found words? not checked`, `De-identify,? ${N} to check`] },
  { thing: 'coded cells charted', pair: [`${PAIR} coded cells charted(?! on this| :|:|\\))`] },
  { thing: 'coded cells to chart', done: [`${N} coded cells? to chart`] },
  { thing: 'codes in no group', pair: [`${PAIR} codes? in no (?:theme|category|group)`], done: [`(?<!of )${N} codes? in no (?:theme|category|group)`] },
  { thing: 'themes or categories saturated', pair: [`${PAIR} \\w+ saturated`] },
];

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const all = (text, pattern) => [...text.matchAll(new RegExp(`(?<![\\d,.])${pattern}`, 'gi'))];

function thingClaims(text) {
  return THINGS.flatMap(({ thing, pair = [], done = [] }) => [
    ...pair.flatMap((p) => all(text, p)).map((m) => ({ thing, value: `${plain(m[1])} of ${plain(m[2])}`, said: m[0] })),
    ...done.flatMap((p) => all(text, p)).map((m) => ({ thing, value: plain(m[1]), said: m[0] })),
  ]);
}

// "Sharing the work ... 67 of 150 students" in a card or under a heading, or
// "67 of 150" alone in its table row: the first count of students shortly
// after the name. A row with a count per group says something else, and so
// does "151 of 200 students read", which is about the reading step.
const NEAR = 60;
function groupClaims(text, names) {
  if (!names.length) return [];
  const pieces = text.split(new RegExp(`(${names.map(escaped).join('|')})`));
  const claims = [];
  for (let i = 1; i < pieces.length; i += 2) {
    const found = pieces[i + 1].match(new RegExp(`^[^]{0,${NEAR}}?(?<![\\d,.])${PAIR} students?\\b(?! with (?:at least one|an) answer| read\\b)|^\\t${PAIR} *(?=\\n(?!\\t)|$)`));
    if (found) claims.push({ thing: `students with “${pieces[i]}”`, value: `${plain(found[1] ?? found[3])} of ${plain(found[2] ?? found[4])}`, said: found[0].trim() });
  }
  return claims;
}

// names: the project's categories or themes.
export function claimsIn(text, names = []) {
  return [...thingClaims(text), ...groupClaims(text, names)];
}

const agree = (a, b) => a === b || a.split(' of ')[0] === b || b.split(' of ')[0] === a;

// screens: [{ screen, claims }]. One line per thing that has more than one
// value, with the screens that say each; [] when every screen agrees.
export function disagreements(screens) {
  const byThing = new Map();
  for (const { screen, claims } of screens) {
    for (const { thing, value } of claims) {
      const values = byThing.get(thing) ?? byThing.set(thing, new Map()).get(thing);
      (values.get(value) ?? values.set(value, new Set()).get(value)).add(screen);
    }
  }
  return [...byThing].filter(([, values]) => {
    const said = [...values.keys()];
    return said.some((a) => said.some((b) => !agree(a, b)));
  }).map(([thing, values]) => `${thing}: ${[...values].map(([value, where]) => `${value} (${[...where].slice(0, 3).join(', ')})`).join(' but ')}`);
}

// The steps passed with nothing done, on the places that name them. list:
// the marked rows of the list of steps on the report; overview: the rows
// that say "Not started"; report: its own line ("Not started: A, B", or
// "not started: 6 of 9 steps" when there are many). De-identify is left out:
// all three say how many words are left instead. [] when they agree.
export function stepDisagreements({ list, overview, report }) {
  const marked = list.filter((step) => step !== 'De-identify');
  const only = (a, b) => a.filter((x) => !b.includes(x));
  const found = [
    ...only(marked, overview).map((step) => `“${step}” is marked in the list of steps, not on the Overview`),
    ...only(overview, marked).map((step) => `“${step}” is marked on the Overview, not in the list of steps`),
  ];
  const line = report.match(/not started: ([^·\n]+)/i)?.[1].trim() ?? '';
  const counted = line.match(/^(\d+) of \d+ steps$/)?.[1];
  const agrees = counted ? Number(counted) === marked.length : line === marked.join(', ');
  if (report && !agrees) found.push(`the report says “${line}”, the list of steps marks ${marked.join(', ') || 'none'}`);
  return found;
}
