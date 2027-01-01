// Terminology gate (6 Dec 2026). Ane: "Give" passed as a button label
// although it is neither a research term nor a word users expect. These
// tests stop a new label from reaching the app without a named source.
//
// Every label a person sees (buttons, headings, menu and field names,
// tooltips, screen reader names, audit trail lines) must be listed in
// test/labels.txt with where the word comes from. When this test fails on
// a new label:
//   1. Look the term up in /mnt/project-files/reference/terminology.md
//      (the project's terminology guide) or the field's literature.
//   2. Add one line to labels.txt: the label, a tab, then its source:
//        guide                 a row of the terminology guide
//        field: <who uses it>  e.g. field: Charmaz 2014
//        software: <tools>     e.g. software: NVivo, ATLAS.ti
//        plain: <why>          an everyday word with no field term
//   3. If the term is new to the guide, add it to the guide too.
// Print the current labels with: node scripts/visibleLabels.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { appLabels, appText, bareLabel, labelsInPiece, stringPieces } from '../scripts/visibleLabels.mjs';

const SRC = new URL('../src/', import.meta.url).pathname;
const LIST = new URL('./labels.txt', import.meta.url).pathname;
const SOURCE = /^(guide(?: \(\S.*\))?|field: \S.*|software: \S.*|plain: \S.*)$/;

const listedRows = () => readFileSync(LIST, 'utf8').split('\n')
  .filter((line) => line.trim() && !line.startsWith('#'))
  .map((line) => line.split('\t'))
  .map(([label, source = '']) => [label, source.trim()]);
const listed = () => new Map(listedRows());

// Words the terminology guide rules out: invented metaphors, and "give"
// for applying a code. Checked in every sentence a person can read.
const NEVER = [
  [/\b(give|gives|gave|given|giving)\b/i, 'say "apply code" / "code" (guide: Applying a code)'],
  [/\bcarry(ing)? on\b/i, 'say "Continue"'],
  // Split verbs too: "bring it in", "brings this file in" (phrasing audit, 9 Dec).
  [/\b(bring|brings|brought|bringing)\b(?:\s+[\w’']+){0,3}?\s+(in|back)\b/i, 'say "Import" or "Export"'],
  [/\b(raise|raises|raised|raising)\b/i, 'say "Choose focused codes"'],
  [/\b(fold|folds|folded|unfold|unfolded) (into|in|away)\b/i, 'say "Group under" or "collapse"'],
  [/\bsift\b/i, 'say "Code the remaining answers"'],
  [/\bgrow (a|the) theme\b/i, 'say "Theme suggestions"'],
  [/\blens(es)?\b/i, 'say "Corpus tools" or "Computational tools"'],
  [/\b(tag|tags|tagged|tagging)\b/i, 'say "code"'],
  [/\bproposals?\b/i, 'say "suggestions"'],
  [/\bquiet(er)?\b/i, 'never write quiet/quieter'],
  [/\bcode cards?\b|\bon the card\b/i, 'say "codebook entry"'],
  [/\bmeaning model\b/i, 'say "embedding model"'],
  [/\bby meaning\b/i, 'say "similar answers" or "clustering"'],
  // Added by the full phrasing audit of 9 Dec 2026 (thread "Check all app
  // phrasing against Ane's rules"): words the guide already ruled out that
  // the list above let through, and words the audit found.
  [/\b(take|takes|took|taken|taking)\b(?:\s+[\w’'“”…]+){0,4}?\s+(off|out|away)\b/i, 'say "Remove" (guide: Taking a code off an answer)'],
  [/\bpropos(e|es|ed|ing)\b/i, 'say "suggest" (guide: Theme suggestions)'],
  [/\bboards?\b/i, 'say "Grouping" (guide: Categories board)'],
  [/\b(close|closer|closest|similar)\s+in meaning\b/i, 'say "similar" (guide: by meaning)'],
  // Daily phrasing check, 14 Dec: "as the embedding model sees them" (sees joins reads).
  [/\b(computer|model)(’s)?\s+(reads|read|readings|understands|sees|see)\b|\bread by (a|the) model\b/i, 'never "the computer reads": say what it does (embeds, finds similar answers)'],
  [/\b(is|was|are) sure\b|%\s*sure\b|\bsurest\b|\bsurer\b|\bhow sure\b/i, 'say "confidence" (a classifier is not sure)'],
  [/\binterview (file|text)\b/i, 'say "data file" or "answer text" (one word for the file, survey or interview)'],
  [/\bmethods draft\b|\bmethod choices draft\b/i, 'say "methods section draft" (guide)'],
  [/\bwords? (you )?stud(y|ied)\b|\bwords? studied\b|\bstudied words?\b/i, 'say "search terms" (guide)'],
  [/\btwo-coder step\b/i, 'the step is called "Second coder"'],
  [/\bwhole(-dataset)? map\b/i, 'say "map of all answers" (guide)'],
  [/\buses per\b/i, 'say "frequency per" (guide: Frequency, not Uses)'],
  [/\bcarr(ies|ied) on\b/i, 'say "Continue" or "continues"'],
  [/\badded the code to\b|Code “…” added\.|\bAdded “…” to this answer\b|\bAdd the code\b/, 'say "Apply code", "Applied", "Coded “X”" (guide)'],
  // Daily phrasing check, 12 Dec: the key hint said "Enter adds" for Apply code.
  [/\b(Enter|Shift\+Enter)\s+adds\b/, 'say "Enter applies the code" (guide: Applying a code)'],
  [/\b(done|do) again\b/i, 'say "Redo" (software)'],
  // Baseline sourcing, 9 Dec: the measure is cosine similarity, and a
  // count of how often a word is found is its frequency.
  [/\bcloseness\b/i, 'say "similarity" (cosine similarity)'],
  [/\buses here\b|\b(stopped|started) studying\b/i, 'say "Frequency" / "search terms" (guide)'],
  // Full phrasing read, 15 Dec (after version 1.0): the same causes in new
  // shapes. A count of a word is its frequency; the model does not see;
  // one name for the methods section; privacy text says what is not sent.
  [/\buses and students\b|\bmost used first\b|…\s+uses(,|\s+in\b)/i, 'a count of a word is its frequency: say "frequency" or "found N times" (guide)'],
  [/\b(model|embeddings?)\s+(can|could|does|did|would|will)\s+(see|read|understand)\b|\bwith similar meanings?\b/i, 'never "the model sees": say what it does (embeds, finds similar answers)'],
  [/\bmethod section\b|\bmethods chapter\b/i, 'say "methods section" (guide: Methods section draft)'],
  [/\b(nothing|none) (is|was) sent\b(?! with)|\bnothing goes to\b/i, 'say exactly what is not sent: "none of your data" (privacy text must be exactly true)'],
  [/\brating statements?\b/i, 'say "rating scale (Likert item)" (guide)'],
  [/\bunsure\b/i, 'a number is not unsure: say "not reliable" (guide: confidence, not sure)'],
  [/\b(words?|phrases?)\s+to study\b|\bchose to study\b/i, 'say "search terms" (guide)'],
  [/\bcarried to\b/i, 'say "kept for" (no carry metaphor)'],
  // Daily phrasing check, 15 Dec: Braun and Clarke's word for codes that
  // fit no theme is a miscellaneous theme (2006, phase 3).
  [/\btheme of its own\b/i, 'say "a miscellaneous theme" (Braun and Clarke 2006)'],
  // Daily phrasing check, 22 Dec: one citation form ("et al.", as in APA 7);
  // "the rest" for the remaining answers; "saved files" claimed more than is
  // true, as the files for a second coder are not covered.
  [/\band colleagues\b/i, 'say "et al." (one citation form)'],
  [/\bcode the rest\b(?! of)/i, 'say "code the remaining answers" (guide)'],
  [/\bin saved files\b/i, 'say "in the files you save from it" (privacy text must be exactly true)'],
  [/^Skipped$/, 'say "Not started" (guide)'],
  // Daily phrasing check, 23 Dec: the same causes in new shapes. "And
  // others" for et al.; a longer "takes the codes of this … off"; words
  // are replaced in De-identify, not hidden; coding a sample is counted in
  // answers opened for coding, as everywhere else.
  [/\band others,? \(?\d{4}/i, 'say "et al." (one citation form)'],
  [/\btakes? the \S+(?:\s+\S+){1,6}?\s+off\b/i, 'say "Remove" (guide: Taking a code off an answer)'],
  [/\bhidden by de-identification\b/i, 'say "replaced in De-identify" (guide: Replace with a placeholder)'],
  [/\bis out of the (report|text)\b/i, 'say "Removed … from" (guide: Taking any item out)'],
  [/\bloose codes?\b/i, 'say "codes in no category yet" / "codes outside the variables" (guide)'],
  // Daily phrasing check, 24 Dec: "the rest" after a kind of coding, a
  // threshold called a limit, and two metaphors (a size that travels, a
  // category that is thin).
  [/\btook back\b/i, 'say "Removed" or "Undid" (guide: Taking any item out)'],
  [/\bcoding of the rest\b|\bapplied to the rest\b/i, 'say "the remaining answers" (guide)'],
  [/temakart’s limit\b/i, 'say "threshold" (guide)'],
  [/\btravels? with\b/i, 'say "is saved in" (no metaphor)'],
  [/\b(categories|ones) that are thin\b/i, 'say "that need further development" (Strauss and Corbin 1990)'],
  [/… of … read in the … sample|sample (·|again:) … of … read\b/, 'say "opened for coding" (guide: How far coding is)'],
  // Daily phrasing check, 26 Dec: "has this code" on a button for the done
  // state; "chosen words", which are the search terms in summative content
  // analysis; work not done yet called missing; answers called not condensed
  // when some of their meaning units are.
  [/\bthis answer has this (code|category)\b/i, 'say "Coded “X”" (guide: Applying a code)'],
  [/\bto the chosen words\b/i, 'say "the chosen part" (guide: What the code field codes)'],
  [/\bwith something missing\b/i, 'say what is not done yet (guide: Work the method asks for that was not done)'],
  [/\banswers? not condensed\b/i, 'say "meaning units not condensed" (Graneheim and Lundman 2004)'],
  // Daily phrasing check, 27 Dec: "the list" for a second list beside the
  // List view; similarity called closeness in other words.
  [/^Back to the list$/, 'name what the button goes back to (guide: Going back on the map)'],
  [/\bhow close each one is\b|\bclosest first\b/i, 'say "similar", "most similar to … first" (guide: Similarity)'],
  // Daily phrasing check, 28 Dec: "Add" for applying a code beside another
  // one; numbers that a model owns; a name only the project's makers know;
  // and a report on its own state that leaves out what is counted.
  [/^Add to …$|^Added “…” to …\.$|: added … “…” to …, still coded/, 'say "Apply" / "Applied" (guide: Applying a code)'],
  [/\b(embedding )?model’s numbers\b/i, 'say "embeddings" (guide: What the embedding model does with the answers)'],
  [/\bmodel bench\b/i, 'say "measured", with the date (no name from the project itself)'],
  [/^All … here shown\b/, 'say what is counted ("All 20 of these have been shown")'],
  // Daily phrasing check, 29 Dec: a sentence that leaves out whose codes or
  // which values are meant; the sampling help said "read" for answers that
  // were not opened; and a privacy line that names less than is stored.
  [/\bnone has its codes yet\b/i, 'say "once the codes for this text have been applied" (each text must make sense by itself)'],
  [/\bstudents have the same\./i, 'say "the same values" (each text must make sense by itself)'],
  [/\bthe answers you have not read by\b/i, 'say "the answers you have not opened" (guide: How far coding is)'],
  [/\bholds only the single words\b/i, 'name everything that is stored (privacy text must be exactly true)'],
  // Daily phrasing check, 1 Jan 2027: similarity called closeness once more;
  // a list with no word on whose codes; two idioms; and a group of what.
  [/\bclosest answers\b/i, 'say "most similar answers" (guide: Similarity)'],
  [/\bhas its codes yet\b/i, 'name the category or theme (each text must make sense by itself)'],
  [/\bunder way again\b/i, 'say "Continued the step" (guide: A step the person stops)'],
  [/\bhold\b.{0,20}\bagainst each other\b/i, 'say "compare"'],
  [/\(groups of fewer than five\)/i, 'say "groups of fewer than five students" (groups of what?)'],
];
// A piece of prose, not an id, class name, selector or internal status
// such as 'gave up': it starts with a capital, or runs to three words.
const isProse = (text) => /^[A-Z“]/.test(text) || text.trim().split(/\s+/).length >= 3;

test('the label finder reads labels out of templates, with values as …', () => {
  const pieces = stringPieces('const a = `<button class="x" title="Hi “${esc(c)}”">Apply code “${x ? `${y}` : \'z\'}”</button>`; // Give\nconst b = /`[^`]*`/g; const c = \'Undo\';');
  assert.deepEqual(pieces.map(labelsInPiece).flat(), ['Apply code “…”', 'Hi “…”']);
  assert.ok(pieces.includes('Undo'));
  assert.equal(bareLabel('Undo'), 'Undo');
  assert.equal(bareLabel('btn small'), null);
  assert.equal(bareLabel('A whole sentence. Then another.'), null);
});

// 23 Dec: a sentence in plain quotes showed its ${…} to the person, code and all.
test('no sentence shows the code of a value instead of the value', () => {
  assert.deepEqual(appText(SRC).filter(({ text }) => text.includes('${')), []);
});

test('every label in the app is in labels.txt, with a source', () => {
  const rows = listed();
  const missing = [...appLabels(SRC)].filter(([label]) => !rows.has(label))
    .map(([label, files]) => `${label}\t(in ${[...files].join(', ')})`);
  assert.deepEqual(missing, [], 'New labels need a line in test/labels.txt with their source (see the top of this test).');
  // Every row, not the last one per label: 25 Dec, 15 rows with "baseline"
  // stood unseen behind a second row for the same label.
  const noSource = listedRows().filter(([, source]) => !SOURCE.test(source)).map(([label]) => label);
  assert.deepEqual(noSource, [], 'These rows of labels.txt have no source of a known kind (guide, field:, software:, plain:).');
});

test('labels.txt lists no label the app no longer has', () => {
  const now = appLabels(SRC);
  const stale = [...listed().keys()].filter((label) => !now.has(label));
  assert.deepEqual(stale, [], 'Remove these rows from test/labels.txt.');
});

test('no sentence in the app uses a word the terminology guide rules out', () => {
  const hits = [];
  for (const { where, text } of appText(SRC)) {
    if (!isProse(text)) continue;
    for (const [word, instead] of NEVER) {
      const m = word.exec(text);
      if (m) hits.push(`${where}: “${m[0]}” in “${text.slice(Math.max(0, m.index - 40), m.index + 40)}”: ${instead}`);
    }
  }
  // Screen reader names, tooltips and placeholders live in attributes,
  // which the sentences above leave out (phrasing audit, 9 Dec: “Take …
  // off this memo” hid in an aria-label).
  for (const [label, files] of appLabels(SRC)) {
    for (const [word, instead] of NEVER) {
      const m = word.exec(label);
      if (m) hits.push(`${[...files].join(', ')}: “${m[0]}” in the label “${label}”: ${instead}`);
    }
  }
  assert.deepEqual(hits, []);
});

// The pages beside the app (what this version does, where your data goes)
// are plain HTML, so the checks above never read them (22 Dec: "tags" and
// "skipped" stood on the version page).
const PAGES = ['index.html', 'version.html', 'data-flow.html'];
const pageLines = (html) => html.replace(/<(style|script)[\s\S]*?<\/\1>/g, '')
  .replace(/<[^>]*>/g, '').split('\n').map((line) => line.trim()).filter(Boolean);

test('no page beside the app uses a word the terminology guide rules out', () => {
  const hits = PAGES.flatMap((page) => pageLines(readFileSync(new URL(`../public/${page}`, import.meta.url), 'utf8'))
    .flatMap((line) => NEVER.filter(([word]) => word.test(line)).map(([word, instead]) => `${page}: “${word.exec(line)[0]}” in “${line.slice(0, 80)}”: ${instead}`)));
  assert.deepEqual(hits, []);
});
