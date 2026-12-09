// Methods as data (epic H2): every analysis method the app knows is one
// entry here, built from the method sketches Ane accepted on 4 December
// 2026. A method has kinds (schools); each kind names its own steps, and
// each step opens one tool. A profile says, per tool, whether it is on at
// the start, one switch away, or off, with the reason the method's own
// authors give. Nothing is off for good: the Method panel can switch any
// tool on. Adding a method or a tool is a change to this file only.

// built: false for tools from later epics. They stay in the table so the
// profiles are complete, but the app shows only built tools. note: one line
// for the Method panel. Right-sizing (6 Dec): phase: a tool that is one
// method's own phase (focused coding, the outcome space, the framework
// matrix...); the Method panel lists it only while it is on, so other
// methods do not show it. unused: no method's route opens it; it stays for
// projects that switched it on, and is otherwise not offered.
export const TOOLS = Object.freeze([
  { id: 'deidentify', note: 'Find names and other details that could identify a student. Always step 1.', name: 'De-identify', built: true },
  { id: 'preconceptions', note: 'Write what you expect before reading, as a reflexive note.', name: 'Your preconceptions', built: true },
  { id: 'familiarisation', note: 'Read the data before coding, one student or one question at a time, and note first ideas, without codes.', name: 'Familiarisation', built: true },
  { id: 'readCode', note: 'Read whole answers and code them, or parts of them, in your own words.', name: 'Read and code', built: true },
  { id: 'similar', note: 'Similar answers shown beside the answer you read.', name: 'Similar answers while reading', built: true },
  { id: 'growTheme', note: 'Answers similar to the ones you coded, but without the code yet; you say yes or no.', name: 'Code suggestions', built: true }, // design round 36: it suggests answers for codes, and comes before themes exist
  { id: 'focusedCoding', note: 'Choose the most significant or frequent initial codes as focused codes, group others under them, then code the remaining answers with only those.', name: 'Focused coding', built: true, phase: true },
  { id: 'codeCards', note: 'A definition, an example and a coding rule for each code.', name: 'Codebook', built: true },
  { id: 'memos', note: 'Dated notes on codes, categories, answers and the project, and on how they relate.', name: 'Memos', built: true },
  // Epic C5: the corpus tools. They have no step of their own unless the
  // method names one: their views sit in Compare groups and the
  // concordance in the bar over a selected word.
  { id: 'wordCounts', note: 'How often each word is used, and by how many students.', name: 'Word frequencies', built: true },
  { id: 'concordance', note: 'Every use of a word with the words around it (keyword in context).', name: 'Concordance', built: true },
  // Design round 6: summative content analysis codes each use of a search
  // term in its concordance; a use is coded as the sentence it stands in.
  { id: 'codeUses', note: 'Each use of a search term, with the words around it, gets a code; the use is coded as the sentence it stands in.', name: 'Code the uses', built: true, phase: true },
  { id: 'keywords', note: 'Words much more common in one group than in the others, in Compare groups.', name: 'Keywords (keyness)', built: true },
  { id: 'categories', note: 'Put codes that share a meaning together in a category, and name each category. Codes can move as your understanding changes.', name: 'Group codes into categories', built: true },
  { id: 'separates', note: 'Write how each category differs from the others.', name: 'What separates them (critical aspects)', built: true, unused: true },
  { id: 'defineCategories', note: 'Name each category and write what it is about and where it ends.', name: 'Defining and naming', built: true, phase: true },
  { id: 'preliminaryCoding', note: 'Code the first few students’ answers openly, in your own words, before you write the framework or template.', name: 'Preliminary coding', built: true, phase: true },
  { id: 'reviewThemes', note: 'Every theme side by side: keep each answer that fits, remove a code, or move the answer to another theme; then see the answers you read that are in no theme.', name: 'Reviewing themes', built: true, phase: true },
  { id: 'selectiveCoding', note: 'Choose the core category, tick the codes that relate to it, then code the remaining answers only for those (Glaser 1978).', name: 'Selective coding', built: true, phase: true },
  { id: 'relate', note: 'Compare two categories or codes side by side and write how they relate (theoretical or axial coding).', name: 'Relate categories and codes', built: true },
  { id: 'outcomeSpace', note: 'The categories in order, from the least to the most inclusive way of seeing, with what each level adds.', name: 'Outcome space', built: true, phase: true },
  { id: 'negativeCases', note: 'The computer shows answers a code may have missed or may not fit.', name: 'Negative cases', built: true },
  { id: 'wholeMap', note: 'Every answer on one map, placed by the embedding model: a List or Map switch while reading.', name: 'Map of all answers', built: true },
  // Design round 15 (6 Dec 2026): clustering and topic models are a tool
  // like any other, so a method can name them as a step and the Method
  // panel offers them; until then they were only on the Computational
  // tools screen, which no method opened.
  { id: 'patterns', note: 'The computer makes clusters of answers from their embeddings (clustering), or topics from the words they share (topic models); each cluster or topic can start a code.', name: 'Clusters and topic models', built: true },
  { id: 'outliers', note: 'Answers with no close neighbour in anyone else’s answers, to read on purpose as possible surprises.', name: 'Outliers', built: true },
  { id: 'noCodeFits', note: 'The answers you read and did not code, one at a time: code each with a new code from the data, or with a codebook code if it fits on a second look.', name: 'Answers no code fits', built: true, phase: true },
  { id: 'compare', note: 'Codes and categories by faculty and year, shown only here.', name: 'Compare groups', built: true },
  { id: 'frameworkMatrix', note: 'A matrix of students by codes, a summary in each cell, one sheet per theme (charting).', name: 'Framework matrix', built: true, phase: true },
  // Design round 53: what will be tested, written before coding all answers.
  { id: 'hypotheses', note: 'Write what you will test before coding all answers, or choose to describe only. Tests you did not plan are labelled exploratory.', name: 'Hypotheses', built: true, phase: true },
  // Design round 54 (framework F1, F3): Gale's Interpreting reads across the
  // whole matrix; a view of the matrix step, not a tool of its own.
  { id: 'interpretMatrix', note: 'The whole framework matrix, students by themes, with their groups: read across rows and down columns, and write memos (Gale and colleagues 2013).', name: 'Interpreting the matrix', built: true, phase: true },
  // Design round 55: the computer learns from the answers you coded and
  // codes the rest where it is sure, after a check like a second coder's.
  // Quantitative content analysis only (onlyFor): it needs variables and a
  // codebook tested for agreement (expert panel, 8 Dec 2026).
  { id: 'machineCoding', note: 'The computer learns from the answers you coded and codes the rest only where its confidence is high enough, after it is checked like a second coder, per variable and per group.', name: 'Machine-assisted coding', built: true, methodOnly: true, onlyFor: ['quant'] },
  { id: 'intercoder', note: 'A second coder codes the same answers, or a share of them, alone; then you lay the two codings side by side, settle each difference, and, where your method uses it, compute agreement.', name: 'Second coder', built: true },
  { id: 'newCodesCurve', note: 'New codes per 20 answers coded: evidence for a saturation argument, never a verdict.', name: 'Saturation curve (new codes)', built: true },
  { id: 'groupsHidden', name: 'Blind coding (groups hidden)', built: true },
  // Design round 53: Malterud's systematic text condensation, step 3: a
  // condensate per code group, on the report page beside its coded answers.
  // methodOnly: it needs its method's words (writingWords), so "Your own
  // choice of tools" does not offer it (design round 52).
  { id: 'condensation', note: 'Write a condensate for each code group: its meaning units retold as one text, in the participants’ words (Malterud 2012).', name: 'Condensation', built: true, phase: true, methodOnly: true },
  { id: 'report', note: 'Your codes and categories with counts and quotes.', name: 'Report', built: true },
  { id: 'auditTrail', name: 'Audit trail', built: true },
]);

export const TOOL_STATE = Object.freeze({ ON: 'on', AWAY: 'away', OFF: 'off' });

// Shared reasons, so the same argument reads the same everywhere.
const WHY = {
  machineQuant: 'Machine-assisted coding needs variables and a codebook tested for agreement, which quantitative content analysis has (Nelson and colleagues 2021).',
  growReflexive: 'Braun and Clarke see themes as built by the researcher, not suggested by the computer.',
  codebookReflexive: 'Reflexive thematic analysis uses no codebook fixed in advance or used to measure agreement (Braun and Clarke 2021).',
  curveReflexive: 'Braun and Clarke (2021) argue that saturation does not fit reflexive thematic analysis.',
  growGT: 'Grounded theory builds its categories through constant comparison; ready-made clusters would skip that step.',
  growPhen: 'Phenomenography looks for the researcher’s own grasp of the variation; ready-made clusters would steer it.',
  similarPhen: 'Phenomenography reads each answer on its own first; suggestions while reading would steer what you see.',
  growAbd: 'Abductive analysis looks for what surprises a theory; clusters the computer makes pull towards the typical.',
  patternsReflexive: 'Braun and Clarke (2021) see themes as built by the researcher, not found by an algorithm such as a topic model.',
  // Shape check 2 (9 Dec): every method either has the map of all answers
  // while reading, or says why not.
  mapReflexive: 'Braun and Clarke (2021) ask you to build themes from your own reading; a map of the answers placed by the embedding model can steer which ones you see as belonging together.',
  mapQuant: 'In quantitative content analysis the codebook decides which answers get a code (Krippendorff 2019; Neuendorf 2017); where an answer lies on a map does not.',
  patternsPhen: 'Categories of description come from reading the variation across whole answers (Marton and Booth 1997; Åkerlind 2005), not from clusters the computer makes.',
};

// on: on at the start; off: { tool: reason }; every other tool is one
// switch away.
const PROFILES = {
  qca: { on: ['preconceptions', 'readCode', 'codeCards', 'memos', 'categories', 'compare', 'report', 'auditTrail', 'similar', 'concordance', 'keywords', 'wordCounts', 'wholeMap'], off: {} },
  // Routes version 16 (method review Q5): Elo and Kyngäs and Graneheim and
  // Lundman condense and label; a codebook of rules for a second coder is
  // one switch away, not a step.
  qcaInterpretive: { on: ['preconceptions', 'readCode', 'memos', 'categories', 'compare', 'report', 'auditTrail', 'similar', 'concordance', 'keywords', 'wordCounts', 'wholeMap'], off: {} },
  // Routes version 16 (Q11): Mayring's model checks intracoder or
  // intercoder agreement (Mayring 2014).
  qcaMayring: { on: ['preconceptions', 'readCode', 'codeCards', 'memos', 'categories', 'compare', 'intercoder', 'report', 'auditTrail', 'similar', 'concordance', 'keywords', 'wordCounts', 'wholeMap'], off: {} },
  // Design round 52: Malterud (2012) asks for preconceptions to be written
  // down; she names no codebook, group comparison or agreement score.
  qcaMalterud: { on: ['preconceptions', 'familiarisation', 'readCode', 'similar', 'memos', 'categories', 'condensation', 'report', 'auditTrail', 'concordance', 'wholeMap'], off: {} },
  taReflexive: { on: ['preconceptions', 'familiarisation', 'readCode', 'memos', 'categories', 'relate', 'report', 'auditTrail', 'concordance'], off: { growTheme: WHY.growReflexive, patterns: WHY.patternsReflexive, codeCards: WHY.codebookReflexive, newCodesCurve: WHY.curveReflexive, wholeMap: WHY.mapReflexive } },
  taCodebook: { on: ['preconceptions', 'familiarisation', 'readCode', 'similar', 'growTheme', 'noCodeFits', 'memos', 'categories', 'relate', 'compare', 'report', 'auditTrail', 'concordance'], off: {} },
  taReliability: { on: ['readCode', 'similar', 'growTheme', 'codeCards', 'memos', 'categories', 'compare', 'intercoder', 'report', 'auditTrail', 'concordance'], off: {} },
  // Nelson (2020): the computer finds patterns first, the researcher
  // refines them by reading, then checks them across the whole data.
  gtComputational: { on: ['patterns', 'readCode', 'similar', 'memos', 'negativeCases', 'compare', 'report', 'auditTrail', 'wholeMap', 'concordance'], off: {} },
  // Design round 52: Tjora (2021) names no saturation curve or theoretical
  // coding; concepts are written on the code groups.
  gtTjora: { on: ['readCode', 'similar', 'memos', 'categories', 'defineCategories', 'report', 'auditTrail', 'wholeMap', 'concordance'], off: {} },
  gt: { on: ['preconceptions', 'readCode', 'similar', 'memos', 'categories', 'relate', 'newCodesCurve', 'report', 'auditTrail', 'wholeMap', 'concordance'], off: { growTheme: WHY.growGT } },
  // Guidelines assessment (Ane, 8 Dec): the shared map of all answers is on
  // where the method looks for variation; similar answers stay off.
  phen: { on: ['preconceptions', 'readCode', 'categories', 'outcomeSpace', 'groupsHidden', 'report', 'auditTrail', 'concordance', 'wholeMap'], off: { similar: WHY.similarPhen, growTheme: WHY.growPhen, patterns: WHY.patternsPhen } },
  // Returning-user walk (9 Dec, option A): Åkerlind's whole accounts are
  // sorted on the accounts board, so coding and grouping codes are away
  // (one switch on in the Method panel for those who want them).
  phenAccounts: { on: ['preconceptions', 'outcomeSpace', 'groupsHidden', 'report', 'auditTrail', 'concordance', 'wholeMap'], off: { similar: WHY.similarPhen, growTheme: WHY.growPhen, patterns: WHY.patternsPhen } },
  dca: { on: ['readCode', 'codeCards', 'noCodeFits', 'negativeCases', 'memos', 'categories', 'compare', 'intercoder', 'report', 'auditTrail', 'concordance', 'keywords', 'wordCounts'], off: {} },
  quant: { on: ['readCode', 'codeCards', 'concordance', 'keywords', 'wordCounts', 'compare', 'intercoder', 'hypotheses', 'report', 'auditTrail'], off: { wholeMap: WHY.mapQuant } },
  sum: { on: ['concordance', 'codeUses', 'keywords', 'wordCounts', 'compare', 'report', 'auditTrail'], off: {} },
  hyb: { on: ['preconceptions', 'readCode', 'codeCards', 'intercoder', 'noCodeFits', 'memos', 'categories', 'compare', 'report', 'auditTrail', 'concordance'], off: {} },
  fw: { on: ['preconceptions', 'familiarisation', 'readCode', 'memos', 'categories', 'frameworkMatrix', 'compare', 'report', 'auditTrail', 'concordance'], off: {} },
  own: { on: TOOLS.filter((t) => t.built && !t.methodOnly).map((t) => t.id), off: {} }, // a method-only phase (condensation) needs its method's route
  // Shape check 2 (9 Dec): the map shows answers far from the rest, where a
  // surprise may sit (Timmermans and Tavory 2012: defamiliarisation).
  abd: { on: ['preconceptions', 'readCode', 'memos', 'categories', 'relate', 'negativeCases', 'outliers', 'compare', 'report', 'auditTrail', 'concordance', 'wholeMap'], off: { growTheme: WHY.growAbd } },
};

export const HELPS = Object.freeze({ WHILE: 'while', AFTER: 'after', WORDS: 'words' });
export const UNITS = Object.freeze({ PARAGRAPH: 'paragraph', SENTENCE: 'sentence', ANSWER: 'answer' });
export const UNIT_NAMES = Object.freeze({ paragraph: 'Paragraph', sentence: 'Sentence', answer: 'Whole answer' });

export const GROUPS = Object.freeze([
  { id: 'inductive', title: 'Start from the answers', term: 'inductive' },
  { id: 'deductive', title: 'Start from a codebook, theory or words', term: 'deductive' },
  { id: 'combined', title: 'Use both', term: 'combined' },
]);

// steps: [label, tool id]. The label is the kind's own word for the step.
// Round 17 walk (9 Dec 2026): in quantitative content analysis the codebook
// is fixed before all answers are coded; a code added after the agreement
// test is not covered by it (Neuendorf 2017, ch. 6). The field does not
// offer a new code, and the hint says what one would cost.
const FIXED_CODEBOOK = Object.freeze({ hint: 'Code with the codebook you tested. A new code changes the codebook, and the agreement test no longer covers it (Neuendorf 2017).', field: 'Code from your codebook' });

export const METHODS = Object.freeze([
  {
    id: 'qca', group: 'inductive', name: 'Qualitative content analysis',
    about: 'You code the answers openly, then group codes into subcategories and categories, step by step more abstract.',
    // Expert review Q13: open coding is the researcher's own first reading,
    // so the similar answers wait until after coding (as in reflexive TA);
    // the switch stays in the Method panel.
    help: HELPS.AFTER, unit: UNITS.PARAGRAPH, called: 'categories', profile: 'qca',
    kinds: [
      { id: 'eloKyngas', profile: 'qcaInterpretive', name: 'Elo and Kyngäs', does: 'Codes, then categories, step by step more abstract', cite: 'Elo and Kyngäs 2008', note: 'Open coding, creating categories, abstraction (Elo and Kyngäs 2008).',
        steps: [['Familiarisation', 'familiarisation'], ['Open coding', 'readCode'], ['Grouping and abstraction', 'categories'], ['Compare groups', 'compare'], ['Report with quotes', 'report']] },
      { id: 'graneheim', profile: 'qcaInterpretive', name: 'Graneheim and Lundman', does: 'Meaning units; categories for what is said, themes for what is meant', cite: 'Graneheim and Lundman 2004', note: 'Meaning units are condensed, coded, then sorted into categories (manifest content) and themes (latent content) (Graneheim and Lundman 2004).',
        steps: [['Familiarisation', 'familiarisation'], ['Meaning units and coding', 'readCode'], ['Categories (manifest) and themes (latent)', 'categories'], ['Report with quotes', 'report']],
        stepsBefore11: [['Familiarisation', 'familiarisation'], ['Meaning units and coding', 'readCode'], ['Categories (manifest)', 'categories'], ['Themes (latent)', 'categories'], ['Report with quotes', 'report']] },
      // Design round 52 (option B): Malterud's systematic text condensation,
      // her four steps, with code groups and subgroups made on the board and
      // condensed on the writing screen (Malterud 2012).
      { id: 'malterud', name: 'Systematic text condensation', does: 'Meaning units in code groups, a condensate per subgroup, then an analytic text per group', cite: 'Systematic text condensation, Malterud 2012', profile: 'qcaMalterud', called: 'code groups', condensate: 'Condensate', analysis: 'Analytic text', note: 'Total impression, meaning units sorted into code groups, condensation, and synthesising (Malterud 2012).',
        steps: [['Total impression', 'familiarisation'], ['Meaning units and code groups', 'readCode'], ['Code groups and subgroups', 'categories'], ['Condensation', 'condensation'], ['Synthesising', 'report']] },
      { id: 'mayringInductive', profile: 'qcaMayring', name: 'Mayring, inductive', does: 'A written rule for each category, checked after part of the answers', cite: 'Mayring 2014, inductive', codingWords: { hint: 'When a passage fits your definition, code it with a new category close to its words, or with a category you already have (subsumption, Mayring 2014).', field: 'Add a code, close to the student’s words' }, note: 'Inductive category formation with a written rule for what counts, revised after part of the material (Mayring 2014).',
        steps: [['Category definition and level of abstraction', 'codeCards'], ['Inductive category formation', 'readCode'], ['Main categories', 'categories'], ['Counts and quotes per category', 'report']],
        stepsBefore11: [['Category definition and level of abstraction', 'codeCards'], ['Inductive category formation', 'readCode'], ['Revise after 10 to 50 % of the answers', 'codeCards'], ['Categories', 'categories'], ['Counts and quotes per category', 'report']] },
    ],
  },
  {
    id: 'ta', group: 'inductive', name: 'Thematic analysis',
    about: 'You build themes from codes. The three kinds differ in whether a codebook and agreement scores belong in the work at all.',
    help: HELPS.AFTER, unit: UNITS.PARAGRAPH, called: 'themes', profile: 'taReflexive',
    kinds: [
      { id: 'reflexive', name: 'Reflexive (Braun and Clarke)', cite: 'Braun and Clarke 2006, 2021', profile: 'taReflexive', note: 'Themes are built by the researcher, not found. The six phases can be revisited in any order (Braun and Clarke 2006, 2021).',
        // Routes version 16 (method review RTA-07): the thematic map, themes
        // and how they relate, is drawn once there are themes (Braun and
        // Clarke 2006).
        steps: [['Familiarisation', 'familiarisation'], ['Coding', 'readCode'], ['Generating initial themes', 'categories'], ['Thematic map', 'relate'], ['Reviewing themes', 'reviewThemes'], ['Defining and naming themes', 'defineCategories'], ['Writing up', 'report']],
        stepsBefore16: [['Familiarisation', 'familiarisation'], ['Coding', 'readCode'], ['Generating initial themes', 'categories'], ['Reviewing themes', 'reviewThemes'], ['Defining and naming themes', 'defineCategories'], ['Writing up', 'report']] },
      { id: 'codebook', name: 'Codebook (template analysis)', cite: 'King 2012', profile: 'taCodebook', labels: { relate: 'Integrative themes and links' }, help: HELPS.WHILE, note: 'A structured codebook guides the coding and is revised as you go (King; Braun and Clarke call this codebook thematic analysis).',
        steps: [['Familiarisation', 'familiarisation'], ['Preliminary coding', 'preliminaryCoding'], ['First template of codes', 'categories'], ['Coding and revising the template', 'readCode'], ['Themes and report', 'report']],
        stepsBefore14: [['Familiarisation', 'familiarisation'], ['Preliminary coding', 'preliminaryCoding'], ['First template of codes', 'codeCards'], ['Coding and revising the template', 'readCode'], ['Themes', 'categories'], ['Themes and report', 'report']] },
      { id: 'reliability', name: 'Coding reliability', cite: 'Boyatzis 1998', profile: 'taReliability', help: HELPS.WHILE, note: 'Codes are defined in advance and two coders check agreement (Boyatzis 1998; Guest and colleagues 2012).',
        // Routes version 16 (method review F3): codebooks are also drafted
        // from the data (Boyatzis 1998; Guest and colleagues 2012).
        steps: [['Familiarisation', 'familiarisation'], ['Preliminary coding', 'preliminaryCoding'], ['Codebook with definitions', 'codeCards'], ['Two coders code a sample', 'intercoder'], ['Code the rest', 'readCode'], ['Themes and counts', 'categories'], ['Report', 'report']],
        stepsBefore16: [['Codebook with definitions', 'codeCards'], ['Two coders code a sample', 'intercoder'], ['Code the rest', 'readCode'], ['Themes and counts', 'categories'], ['Report', 'report']] },
    ],
  },
  {
    id: 'gt', group: 'inductive', name: 'Grounded theory',
    about: 'You compare each new answer with earlier ones and write memos, until your categories explain a process.',
    help: HELPS.WHILE, unit: UNITS.SENTENCE, called: 'categories', profile: 'gt',
    kinds: [
      { id: 'constructivist', name: 'Constructivist (Charmaz)', does: 'Initial codes, then focused codes, memos throughout', cite: 'Constructivist, Charmaz 2014', codingWords: { hint: 'Code for actions, with gerunds: what is happening here (“waiting for the others”)? Select the student’s words to code in vivo (Charmaz 2014).', field: 'Add a code: what is happening?' }, note: 'Initial coding (often line by line), then focused coding, then theoretical coding, with memos throughout (Charmaz 2014).',
        steps: [['Initial coding', 'readCode'], ['Focused coding', 'focusedCoding'], ['Theoretical coding', 'relate'], ['Theoretical sampling and saturation', 'newCodesCurve'], ['Report', 'report']],
        stepsBefore11: [['Initial coding', 'readCode'], ['Focused coding', 'focusedCoding'], ['Constant comparison', 'similar'], ['Theoretical coding', 'relate'], ['Theoretical saturation', 'newCodesCurve'], ['Report', 'report']] },
      { id: 'straussian', name: 'Straussian', does: 'Relate categories to each other, then around a core category', cite: 'Straussian, Strauss and Corbin 1990', note: 'Open coding, axial coding (relating categories), then selective coding around a core category (Strauss and Corbin 1990).',
        // Design round 36: categories come out of open coding before axial
        // coding relates them, and selective coding has its own step
        // (Strauss and Corbin 1990); routes version 12.
        steps: [['Open coding', 'readCode'], ['Categories', 'categories'], ['Axial coding', 'relate'], ['Selective coding', 'selectiveCoding'], ['Theoretical sampling and saturation', 'newCodesCurve'], ['Report', 'report']],
        stepsBefore11: [['Open coding', 'readCode'], ['Axial coding', 'relate'], ['Categories', 'categories'], ['Theoretical saturation', 'newCodesCurve'], ['Report', 'report']] },
      { id: 'classic', name: 'Classic (Glaser)', does: 'Let the theory emerge: selective, then theoretical coding', cite: 'Classic, Glaser 1978', note: 'Open coding, then selective and theoretical coding; the theory should emerge, not be forced (Glaser 1978).',
        steps: [['Open coding', 'readCode'], ['Selective coding', 'selectiveCoding'], ['Theoretical coding', 'relate'], ['Theoretical sampling and saturation', 'newCodesCurve'], ['Report', 'report']] },
      { id: 'computational', name: 'Computational (Nelson)', does: 'The computer finds patterns; you check them by reading', cite: 'Computational, Nelson 2020', profile: 'gtComputational', note: 'Computer-led pattern detection with clustering or topic models, guided reading to refine the patterns, then a confirmation test on answers they were not found in (Nelson 2020). Not a constant-comparison process theory.',
        // Design round 29: Nelson's confirmation tests the refined codes
        // across all the answers, so Pattern confirmation opens Negative
        // cases (answers a code may have missed or may not fit); it opened
        // the codebook, which is now one press away in the Method panel.
        steps: [['Pattern detection', 'patterns'], ['Pattern refinement', 'readCode'], ['Pattern confirmation', 'negativeCases'], ['Compare groups', 'compare'], ['Report', 'report']] },
      // Design round 52 (8 Dec 2026): Tjora presents stepwise-deductive
      // induction as a simpler alternative to grounded theory. Upward is
      // inductive (close codes, code groups, concepts); each stage is tested
      // back against the one below, which the kind's loop shows (option A).
      // Its groups are code groups, its own word (called).
      { id: 'tjora', name: 'Stepwise-deductive induction (Tjora)', does: 'Codes close to the words used, then code groups, then concepts, each tested against the step below', cite: 'Tjora 2021', profile: 'gtTjora', called: 'code groups', codingWords: { hint: 'Code close to the student’s own words.', field: 'Add a code, close to the student’s words' }, note: 'Empirical close coding, code grouping and concept development, each stage tested back against the one below (Tjora 2021).',
        steps: [['Empirical close coding', 'readCode'], ['Code grouping', 'categories'], ['Concept development', 'defineCategories'], ['Report', 'report']] },
    ],
  },
  {
    id: 'phen', group: 'inductive', name: 'Phenomenography',
    about: 'You look for the qualitatively different ways students see something. Variation matters more than frequency: a rare way of seeing counts as much as a common one.',
    help: HELPS.AFTER, unit: UNITS.ANSWER, called: 'categories of description', profile: 'phen',
    // Expert review P13: the two kinds differ in how the analyst works, not
    // by school: a pool of meanings cut from all the answers (Marton 1986;
    // Marton and Booth 1997), or each student's answers kept whole as one
    // account and the categories tested against them (Åkerlind 2005, 2012).
    // Ids stay, so saved projects keep their kind.
    kinds: [
      { id: 'marton', name: 'Pool of meanings', does: 'Answers from all students pooled and sorted into categories of description, then the outcome space', cite: 'Marton 1986; Marton and Booth 1997', note: 'Answers from all students are pooled and sorted into categories of description, which the outcome space then relates (Marton 1986; Marton and Booth 1997).',
        steps: [['Your preconceptions', 'preconceptions'], ['Familiarisation', 'familiarisation'], ['Read and code whole answers', 'readCode'], ['Categories of description', 'categories'], ['Outcome space', 'outcomeSpace'], ['Test categories against the answers', 'reviewThemes'], ['Report', 'report']],
        stepsBefore16: [['Your preconceptions', 'preconceptions'], ['Familiarisation', 'familiarisation'], ['Read and code whole answers', 'readCode'], ['Categories of description', 'categories'], ['Outcome space', 'outcomeSpace'], ['Test categories against the answers', 'reviewThemes'], ['Compare groups', 'compare'], ['Report', 'report']],
        stepsBefore14: [['Your preconceptions', 'preconceptions'], ['Familiarisation', 'familiarisation'], ['Read and code whole answers', 'readCode'], ['Categories of description', 'categories'], ['Outcome space', 'outcomeSpace'], ['Negative cases', 'negativeCases'], ['Compare groups', 'compare'], ['Report', 'report']] },
      // Returning-user walk (9 Dec, cause 1), option A: whole accounts all
      // the way. Accounts are sorted into categories of description and the
      // descriptions revised against them in one step, with no coding step
      // (Åkerlind 2005, 2012); routes version 18.
      { id: 'akerlind', profile: 'phenAccounts', name: 'Whole accounts', does: 'Each student’s answers read as one account; accounts sorted into categories of description, revised against them', cite: 'Åkerlind 2005, 2012', note: 'Each student’s answers are read together as one account; accounts are sorted into draft categories of description, and the descriptions revised against the accounts until they are stable (Åkerlind 2005, 2012).',
        steps: [['Your preconceptions', 'preconceptions'], ['Each student’s answers whole', 'familiarisation'], ['Categories of description', 'reviewThemes'], ['Outcome space', 'outcomeSpace'], ['Report', 'report']],
        stepsBefore18: [['Your preconceptions', 'preconceptions'], ['Each student’s answers whole', 'familiarisation'], ['Read and code whole answers', 'readCode'], ['Draft categories', 'categories'], ['Test categories against the answers', 'reviewThemes'], ['Outcome space', 'outcomeSpace'], ['Report', 'report']],
        stepsBefore16: [['Your preconceptions', 'preconceptions'], ['Each student’s answers whole', 'familiarisation'], ['Read and code whole answers', 'readCode'], ['Draft categories', 'categories'], ['Test categories against the answers', 'reviewThemes'], ['Outcome space', 'outcomeSpace'], ['Compare groups', 'compare'], ['Report', 'report']],
        stepsBefore14: [['Your preconceptions', 'preconceptions'], ['Each student’s answers whole', 'familiarisation'], ['Read and code whole answers', 'readCode'], ['Draft categories', 'categories'], ['Test categories against the answers', 'negativeCases'], ['Outcome space', 'outcomeSpace'], ['Compare groups', 'compare'], ['Report', 'report']] },
    ],
  },
  {
    id: 'dca', group: 'deductive', name: 'Directed content analysis',
    about: 'You start with codes and their definitions, code the answers with them, and add a new code only for what fits none.',
    help: HELPS.WHILE, unit: UNITS.PARAGRAPH, called: 'categories', profile: 'dca',
    kinds: [
      { id: 'hsiehShannon', name: 'Hsieh and Shannon', does: 'Codes from theory; a new code only for what fits none', cite: 'Hsieh and Shannon 2005', note: 'Codes come from theory; answers that fit no code are coded afterwards (Hsieh and Shannon 2005).',
        steps: [['Codebook from theory', 'codeCards'], ['Code the answers', 'readCode'], ['Answers no code fits', 'noCodeFits'], ['Compare groups', 'compare'], ['Report', 'report']] },
      { id: 'mayringDeductive', name: 'Mayring, deductive', does: 'Each code has a definition, an anchor example and a coding rule', cite: 'Mayring 2014, deductive', note: 'Each category has a definition, an anchor example and a coding rule (deductive category application, Mayring 2014).',
        steps: [['Coding agenda: definition, anchor example, coding rule', 'codeCards'], ['Trial coding and revision', 'readCode'], ['Main categories', 'categories'], ['Counts per category', 'report']] },
    ],
  },
  {
    id: 'quant', group: 'deductive', name: 'Quantitative content analysis',
    about: 'You code with a fixed codebook, two coders check agreement, and the result is counts and tables.',
    // Design round 54 (expert review Q5): coders code from the written
    // codebook alone, under the same conditions (Neuendorf 2017), so the
    // computer's similar answers wait until after coding, as in reflexive TA.
    help: HELPS.AFTER, unit: UNITS.ANSWER, called: 'codes', profile: 'quant', wholeAnswers: true,
    kinds: [
      // Design round 53: the two kinds split on where the codes come from
      // (Neuendorf 2017, ch. 6: a priori and emergent coding). Both write
      // hypotheses, or choose to describe, before coding all answers
      // (Riffe, Lacy, Watson and Fico 2019, ch. 3).
      { id: 'krippendorff', name: 'A priori coding', does: 'Codes come from theory or earlier studies; you define them before coding', cite: 'A priori coding, Krippendorff 2019; Neuendorf 2017', codingWords: FIXED_CODEBOOK, note: 'Codes are defined from theory before coding; reliability is reported as Krippendorff’s alpha (Krippendorff 2019; Neuendorf 2017).',
        steps: [['Codebook with definitions', 'codeCards'], ['Intercoder reliability', 'intercoder'], ['Hypotheses', 'hypotheses'], ['Code all answers', 'readCode'], ['Counts per code per group', 'compare'], ['Report', 'report']],
        stepsBefore11: [['Codebook with definitions', 'codeCards'], ['Intercoder reliability', 'intercoder'], ['Code all answers', 'readCode'], ['Counts per code per group', 'compare'], ['Report', 'report']] },
      { id: 'emergent', name: 'Emergent coding', does: 'Codes come from reading a sample of the answers; then the codebook is fixed', cite: 'Emergent coding, Neuendorf 2017; Züll 2016', codingWords: FIXED_CODEBOOK, note: 'The codebook is drafted on a sample of the answers, then fixed, tested by two coders and applied to all answers (Neuendorf 2017; Züll 2016).',
        steps: [['Preliminary coding', 'preliminaryCoding'], ['Codebook with definitions', 'codeCards'], ['Intercoder reliability', 'intercoder'], ['Hypotheses', 'hypotheses'], ['Code all answers', 'readCode'], ['Counts per code per group', 'compare'], ['Report', 'report']] },
    ],
  },
  {
    id: 'sum', group: 'deductive', name: 'Summative content analysis',
    about: 'You start from chosen words, count them, and then read each use in context to find out what it means.',
    help: HELPS.WORDS, unit: UNITS.SENTENCE, called: 'codes', profile: 'sum',
    kinds: [
      { id: 'hsiehShannon', name: 'Hsieh and Shannon', note: 'Counting is followed by interpreting the context (Hsieh and Shannon 2005).',
        steps: [['Choose search terms', 'wordCounts'], ['Concordance (keyword in context)', 'concordance'], ['Code the uses', 'codeUses'], ['Compare groups', 'compare'], ['Report', 'report']] },
    ],
  },
  {
    id: 'hyb', group: 'combined', name: 'Hybrid inductive and deductive',
    about: 'You begin with codes from theory or your research questions and add data-driven codes as you go.',
    help: HELPS.WHILE, unit: UNITS.PARAGRAPH, called: 'themes', profile: 'hyb',
    kinds: [
      { id: 'fereday', name: 'Fereday and Muir-Cochrane', cite: 'Fereday and Muir-Cochrane 2006', note: 'A template of codes from theory, combined with data-driven codes (Fereday and Muir-Cochrane 2006).',
        // Design round 60 (expert review H2): stage 2, testing the codes, is
        // a second coder on a few answers (Fereday and Muir-Cochrane 2006).
        steps: [['Codebook from theory', 'codeCards'], ['Test the codes with a second coder', 'intercoder'], ['Summarising the data', 'familiarisation'], ['Code with the codebook', 'readCode'], ['Connect codes and identify themes', 'categories'], ['Check against the data', 'reviewThemes'], ['Report', 'report']],
        stepsBefore16: [['Codebook from theory', 'codeCards'], ['Summarising the data', 'familiarisation'], ['Test the codebook, then code', 'readCode'], ['Connect codes and identify themes', 'categories'], ['Check against the data', 'reviewThemes'], ['Report', 'report']],
        stepsBefore14: [['Codebook from theory', 'codeCards'], ['Summarising the data', 'familiarisation'], ['Test the codebook, then code', 'readCode'], ['Connect codes', 'relate'], ['Themes', 'categories'], ['Check against the data', 'negativeCases'], ['Report', 'report']] },
    ],
  },
  {
    id: 'fw', group: 'combined', name: 'Framework method',
    about: 'You build a working framework (often from the questions of the study), index the answers with it, and chart a summary into a matrix of students by themes.',
    help: HELPS.WHILE, unit: UNITS.ANSWER, called: 'themes', profile: 'fw',
    kinds: [
      // Returning-user walk (9 Dec, cause 1): indexing applies the working
      // analytical framework, not a codebook (Gale and colleagues 2013).
      { id: 'gale', name: 'Gale and colleagues', codingWords: { hint: 'Code each answer with the codes of your working framework that fit it; add a code where the framework falls short (Gale and colleagues 2013).', field: 'Index with your framework, or add a code' }, note: 'Seven stages, from transcription to interpretation (Gale and colleagues 2013).',
        steps: [['Familiarisation', 'familiarisation'], ['Coding', 'preliminaryCoding'], ['Working analytical framework', 'categories'], ['Indexing', 'readCode'], ['Charting into the matrix', 'frameworkMatrix'], ['Interpreting', 'interpretMatrix'], ['Report', 'report']],
        stepsBefore14: [['Familiarisation', 'familiarisation'], ['Coding', 'preliminaryCoding'], ['Working analytical framework', 'codeCards'], ['Indexing', 'readCode'], ['Charting into the matrix', 'frameworkMatrix'], ['Interpreting', 'categories'], ['Report', 'report']] },
    ],
  },
  {
    id: 'abd', group: 'combined', name: 'Abductive analysis',
    about: 'You read with several theories in mind and pay most attention to answers that none of them explains well.',
    help: HELPS.AFTER, unit: UNITS.PARAGRAPH, called: 'categories', profile: 'abd',
    kinds: [
      // Design round 54 (abductive A1): abduction is not deduction plus
      // induction, so coding reads as open coding, with theories beside it.
      { id: 'timmermans', start: 'inductive', name: 'Timmermans and Tavory', note: 'Surprising findings drive new theorising (Timmermans and Tavory 2012).',
        // Routes version 16 (method review A4, A11): grouping codes and
        // relating them (code equations, Vila-Henninger 2024) come after
        // the surprises, which drive the analysis.
        steps: [['Theories you bring', 'preconceptions'], ['Familiarisation', 'familiarisation'], ['Read and code', 'readCode'], ['Outliers', 'outliers'], ['Negative cases', 'negativeCases'], ['Group codes into categories', 'categories'], ['Relate categories and codes', 'relate'], ['Report', 'report']],
        stepsBefore16: [['Theories you bring', 'preconceptions'], ['Familiarisation', 'familiarisation'], ['Read and code', 'readCode'], ['Outliers', 'outliers'], ['Negative cases', 'negativeCases'], ['Report', 'report']] },
    ],
  },
]);

// Right-sizing (6 Dec 2026, Ane made Claude product owner for the
// evening): the method screen lists 7 method families, not 10 methods.
// Directed and summative content analysis are approaches of qualitative
// content analysis, as Hsieh and Shannon (2005) name its three approaches;
// the hybrid approach is a kind of thematic analysis, as Fereday and
// Muir-Cochrane (2006) present it. The methods underneath, their kinds,
// steps and citations, and every saved project, are unchanged: a family
// only groups them on the screen. An approach is a method, or one kind of
// it; its starting point (inductive, deductive, combined) is the method's.
// Design round 25 (round 10, problem 2): every choice says what it is for,
// with the established name and its source under it. A family names what
// you end with, an approach where your codes come from, a kind how you get
// there (does, cite). These were the questions of “I’m not sure”, which is
// gone: one way to choose.
export const FAMILIES = Object.freeze([
  { id: 'qca', end: 'Categories that describe what is said',
    approaches: [
      { method: 'qca', name: 'Conventional', from: 'From reading the answers' },
      { method: 'dca', name: 'Directed', from: 'From codes set in advance (theory, earlier studies, interview guide)' },
      { method: 'sum', name: 'Summative', shownAs: 'from chosen words', from: 'From chosen words, counted first' }] },
  { id: 'ta', end: 'Themes that tell a story about the data',
    approaches: [
      { method: 'ta', kind: 'reflexive', name: 'Reflexive', from: 'From your own reading; themes are built, not found' },
      { method: 'ta', kind: 'codebook', name: 'Codebook (template)', term: 'combined', from: 'From a codebook you revise as you code' },
      { method: 'ta', kind: 'reliability', name: 'Coding reliability', term: 'deductive', from: 'Coded themes you can count and check; defined first, two coders check agreement' },
      { method: 'hyb', name: 'Hybrid inductive and deductive', from: 'From theory, plus new codes from the answers' }] },
  { id: 'gt', end: 'An explanation of a process', approaches: [{ method: 'gt' }] },
  { id: 'phen', end: 'The different ways people see something', approaches: [{ method: 'phen' }] },
  { id: 'fw', end: 'A table of people by themes, with summaries', approaches: [{ method: 'fw' }] },
  { id: 'quant', end: 'Counts and tables', approaches: [{ method: 'quant' }] },
  { id: 'abd', end: 'New ideas from what a theory does not explain', approaches: [{ method: 'abd' }] },
].map((family) => {
  const first = METHODS.find((m) => m.id === family.approaches[0].method);
  return { name: first.name, about: first.about, ...family };
}));

export const familyOf = (methodId) => FAMILIES.find((f) => f.approaches.some((a) => a.method === methodId)) ?? null;

// The approach a method and kind belong to: the one that names the kind,
// else the one for the whole method.
export function approachOf(methodId, kindId) {
  const family = familyOf(methodId);
  if (!family) return null;
  return family.approaches.find((a) => a.method === methodId && a.kind === kindId)
    ?? family.approaches.find((a) => a.method === methodId && !a.kind) ?? null;
}

// "I'll choose the tools myself": not one of the ten methods, so it is kept
// apart from the list. Every built tool is on.
export const OWN = Object.freeze({
  id: 'own', group: null, name: 'Your own choice of tools',
  about: 'For a method not listed here. Add the tools you want as steps, and use them in any order.',
  help: HELPS.AFTER, unit: UNITS.PARAGRAPH, called: 'categories', profile: 'own',
  kinds: [{ id: 'own', name: 'Your own', note: '', steps: [['Read and code', 'readCode'], ['Codebook', 'codeCards'], ['Group codes into categories', 'categories'], ['Negative cases', 'negativeCases'], ['Compare groups', 'compare'], ['Report', 'report']] }],
});

// Epic H12: rounds and loops, from the loops sketch Ane's walk accepted on
// 4 December 2026. A kind's loop is none (close to straight), free (the
// authors describe moving back and forth and warn against a fixed cycle),
// or defined: steps from..to of the kind's own steps repeat until a
// stopping rule holds. evidence says what the app can show beside the
// rule; it never decides that the loop is done.
export const LOOP = Object.freeze({ NONE: 'none', FREE: 'free', DEFINED: 'defined' });
export const EVIDENCE = Object.freeze({ CHANGES: 'changes', COVERAGE: 'coverage', AGREEMENT: 'agreement', CURVE: 'curve' });

const free = (source) => ({ type: LOOP.FREE, source });
const defined = (from, to, rule, end, evidence, source, note = '') => ({ type: LOOP.DEFINED, from, to, rule, end, evidence, source, note });
const SATURATION = 'Theoretical sampling here means choosing which answers to read next, since the file is fixed.';
const LOOPS = {
  'qca/eloKyngas': free('Elo and Kyngäs (2008): abstraction continues as far as is reasonable and possible; any step can be reopened.'),
  'qca/graneheim': free('Graneheim and Lundman (2004): move back and forth between the whole and its parts.'),
  'qca/malterud': free('Malterud (2012): in synthesising, go back to the whole data to check that the descriptions still hold (recontextualisation).'),
  'qca/mayringInductive': defined(0, 1, 'Revise the category definition after 10 to 50 percent of the answers, then work through all of them again.', 'The categories are revised', EVIDENCE.CHANGES, 'Mayring (2014)'),
  'ta/reflexive': free('Braun and Clarke (2006, 2021): the phases are recursive, not linear; moving back and forth is expected.'),
  'ta/codebook': defined(2, 3, 'Apply the template, revise it, and apply it again until it covers the data.', 'The template fits the data', EVIDENCE.COVERAGE, 'King (2012)'),
  'ta/reliability': defined(1, 3, 'Code a sample, check agreement and revise the codebook until the coders agree.', 'The coders agree', EVIDENCE.AGREEMENT, 'Boyatzis (1998); Guest and colleagues (2012)'),
  'gt/constructivist': defined(0, 3, 'Code, compare and write memos until new answers no longer change the categories (theoretical saturation).', 'The categories are saturated', EVIDENCE.CURVE, 'Charmaz (2014)', SATURATION),
  'gt/straussian': defined(0, 4, 'Code, compare and write memos until new answers no longer change the categories (theoretical saturation).', 'The categories are saturated', EVIDENCE.CURVE, 'Strauss and Corbin (1990)', SATURATION),
  'gt/classic': defined(0, 3, 'Code, compare and write memos until new answers no longer change the categories (theoretical saturation).', 'The categories are saturated', EVIDENCE.CURVE, 'Glaser and Strauss (1967)', SATURATION),
  'gt/tjora': defined(0, 2, 'Test each stage against the one below: codes against the answers, code groups against the codes, concepts against the code groups.', 'Every code is in a code group and each group has a concept', EVIDENCE.CHANGES, 'Tjora (2021)'),
  'phen/marton': defined(3, 5, 'Draft the categories and test them against the answers until they are stable.', 'The categories are stable', EVIDENCE.CHANGES, 'Marton (1986)'),
  // Åkerlind works on the categories and the structure between them (the
  // outcome space) together, so the outcome space is inside the loop, as it
  // is for Marton.
  'phen/akerlind': defined(2, 3, 'Sort the accounts into categories of description, draft the outcome space, and revise both against the accounts until they are stable.', 'The categories are stable', EVIDENCE.CHANGES, 'Åkerlind (2005)'),
  'dca/mayringDeductive': defined(0, 1, 'Trial-code, then revise the coding agenda before the main run.', 'The coding agenda is revised', EVIDENCE.CHANGES, 'Mayring (2014)'),
  'quant/emergent': defined(0, 2, 'Draft the codebook on the first sample, test reliability, and revise it until alpha reaches the chosen level (0.800, or 0.667 for tentative conclusions).', 'The coders agree', EVIDENCE.AGREEMENT, 'Krippendorff (2019); Neuendorf (2017)'),
  'quant/krippendorff': defined(0, 1, 'Pilot-code and test reliability, revising the codebook, until alpha reaches the chosen level (0.800, or 0.667 for tentative conclusions).', 'The coders agree', EVIDENCE.AGREEMENT, 'Krippendorff (2019); Neuendorf (2017)'),
  'hyb/fereday': defined(0, 2, 'Test the code manual on a sample before applying it to all answers.', 'The code manual works', EVIDENCE.COVERAGE, 'Fereday and Muir-Cochrane (2006)'),
  'fw/gale': defined(1, 2, 'Refine the working framework over rounds of coding before applying it to all answers.', 'The framework is stable', EVIDENCE.CHANGES, 'Gale and colleagues (2013)'),
  // Design round 58: Nelson (2020) repeats detection and refinement, with
  // changed settings or more answers, until the patterns are useful (F6).
  'gt/computational': defined(0, 1, 'Detect patterns, read them closely, and run detection again with changed settings until the patterns are useful.', 'The patterns are useful', EVIDENCE.CHANGES, 'Nelson (2020)'),
  // Design round 58: search terms are found before and during the analysis
  // (Hsieh and Shannon 2005), so going back to add one is expected (S11).
  'sum/hsiehShannon': free('Hsieh and Shannon (2005): search terms are found before and during the analysis; go back and add a term when you find one.'),
  'abd/timmermans': free('Timmermans and Tavory (2012): move freely between surprising observations and theories.'),
};
const NO_LOOP = Object.freeze({ type: LOOP.NONE });

// On in every method's profile (epic B4): de-identification comes before
// anything is shared, whatever the method.
const ALWAYS_ON = ['deidentify'];

const toolIds = new Set(TOOLS.map((t) => t.id));

export const toolById = (id) => TOOLS.find((t) => t.id === id) ?? null;
export const methodById = (id) => (id === OWN.id ? OWN : METHODS.find((m) => m.id === id) ?? null);

export function kindOf(method, kindId) {
  return method.kinds.find((k) => k.id === kindId) ?? method.kinds[0];
}

// The settings and tool states for one method and kind: { help, unit,
// called, steps, tools: { id: { state, reason } } }. A kind may override
// the method's profile and help.
// stepsBefore11: a kind's steps before routes version 11 (design round 17,
// one name per screen), kept so saved projects find their step again.
export function presetFor(methodId, kindId = null) {
  const method = methodById(methodId);
  if (!method) throw new Error(`There is no method “${methodId}”.`);
  const kind = kindOf(method, kindId);
  const profile = PROFILES[kind.profile ?? method.profile];
  const tools = Object.fromEntries(TOOLS.map(({ id }) => {
    if (ALWAYS_ON.includes(id)) return [id, { state: TOOL_STATE.ON }];
    const only = TOOLS.find((t) => t.id === id).onlyFor;
    if (only && !only.includes(method.id)) return [id, { state: TOOL_STATE.OFF, reason: WHY.machineQuant }];
    if (profile.off[id]) return [id, { state: TOOL_STATE.OFF, reason: profile.off[id] }];
    return [id, { state: profile.on.includes(id) ? TOOL_STATE.ON : TOOL_STATE.AWAY }];
  }));
  const loop = LOOPS[`${method.id}/${kind.id}`] ?? NO_LOOP;
  return { method: method.id, kind: kind.id, help: kind.help ?? method.help, unit: method.unit, called: kind.called ?? method.called, labels: kind.labels ?? {}, steps: kind.steps, stepsBefore16: kind.stepsBefore16 ?? kind.steps, stepsBefore14: kind.stepsBefore14 ?? kind.stepsBefore16 ?? kind.steps, stepsBefore11: kind.stepsBefore11 ?? kind.stepsBefore14 ?? kind.stepsBefore16 ?? kind.steps, tools, loop };
}

// The way of working the app has today for a method's help. Word tools are
// not built yet, so a word-first method starts without suggestions.
export const helpBuilt = (help) => (help === HELPS.WORDS ? HELPS.AFTER : help);

// For tests: every problem with the table, as plain sentences.
export function profileProblems() {
  const problems = [];
  for (const [name, profile] of Object.entries(PROFILES)) {
    for (const id of [...profile.on, ...Object.keys(profile.off)]) if (!toolIds.has(id)) problems.push(`Profile ${name} names an unknown tool “${id}”.`);
    for (const [id, reason] of Object.entries(profile.off)) {
      if (!reason?.trim()) problems.push(`Profile ${name} switches “${id}” off without a reason.`);
      if (profile.on.includes(id)) problems.push(`Profile ${name} has “${id}” both on and off.`);
    }
  }
  for (const method of [...METHODS, OWN]) {
    if (!PROFILES[method.profile]) problems.push(`Method ${method.id} names an unknown profile.`);
    if (method !== OWN && !GROUPS.some((g) => g.id === method.group)) problems.push(`Method ${method.id} is in an unknown group.`);
    for (const kind of method.kinds) {
      if (kind.profile && !PROFILES[kind.profile]) problems.push(`Kind ${method.id}/${kind.id} names an unknown profile.`);
      for (const [label, tool] of kind.steps) if (!toolIds.has(tool)) problems.push(`Step “${label}” of ${method.id}/${kind.id} opens an unknown tool “${tool}”.`);
      if (kind.steps.at(-1)?.[1] !== 'report') problems.push(`The last step of ${method.id}/${kind.id} is not the report.`);
      const preset = presetFor(method.id, kind.id);
      const { loop } = preset;
      if (loop.type === LOOP.DEFINED && !(loop.from >= 0 && loop.from <= loop.to && loop.to < kind.steps.length - 1)) problems.push(`The loop of ${method.id}/${kind.id} does not cover steps before the report.`);
      if (loop.type !== LOOP.NONE && !loop.source) problems.push(`The loop of ${method.id}/${kind.id} names no source.`);
      for (const [label, tool] of kind.steps) {
        if (preset.tools[tool].state === TOOL_STATE.OFF) problems.push(`Step “${label}” of ${method.id}/${kind.id} opens a tool its profile switches off.`);
      }
    }
  }
  return problems;
}

// Epic K3: how the coding step speaks, by the method's starting point.
// Deductive methods code with a codebook; open coding is for inductive ones.
const CODING_WORDS = Object.freeze({
  inductive: { hint: 'Name what you see, in your own words.', field: 'Add a code, in your own words' },
  deductive: { hint: 'Code with your codebook. Add a new code only when nothing in it fits.', field: 'Code from your codebook, or a new one' },
  combined: { hint: 'Use the codes from theory, and add data-driven codes where the answers show something they miss.', field: 'Code from your codebook, or a new one' },
});
// Preliminary coding is open coding in every method that has it, "in your
// own words" (King 2012; Gale and colleagues 2013; Neuendorf 2017,
// emergent coding), so it speaks as inductive coding does (design round 53).
// Otherwise the kind's own words where it has them (design round 52: Tjora),
// else the kind's own start (design round 54), never its family's.
export function codingWords(method, tool = null) {
  if (tool === 'preliminaryCoding') return CODING_WORDS.inductive;
  const own = METHODS.find(({ id }) => id === method?.id)?.kinds.find((k) => k.id === method?.kind)?.codingWords;
  return own ?? CODING_WORDS[startOf(method)] ?? CODING_WORDS.inductive;
}

// Design round 54 (method review, 8 Dec 2026): where a kind's codes start:
// 'inductive' (from the answers), 'deductive' (from a codebook) or
// 'combined'. The kind's own start first, then its approach's term on the
// method screen (template analysis is combined, coding reliability
// deductive, inside a thematic analysis family filed as inductive), then
// the method's group. Every shared screen reads this, never the group.
export function startOf(method) {
  const m = METHODS.find(({ id }) => id === method?.id);
  if (!m) return 'inductive';
  const kind = kindOf(m, method.kind);
  return kind.start ?? approachOf(m.id, kind.id)?.term ?? m.group;
}

// Design round 54: kinds that work from a codebook show where each code
// came from (directed D2, hybrid H1, template F10).
export const startsFromCodebook = (method) => startOf(method) !== 'inductive';

// Design round 55 (method review, causes 3 and 9): kinds whose sources
// warn against reading how many students have something as how much it
// matters. Their interpretive screens and report show no student counts
// until the person switches them on; Compare groups and every export
// always count (Braun and Clarke 2021; Elo and Kyngäs 2008; Graneheim
// and Lundman 2004; Charmaz 2014; Marton and Booth 1997; Gale et al.
// 2013; Timmermans and Tavory 2012).
const COUNTS_OFF = new Set(['ta/reflexive', 'ta/codebook', 'qca/eloKyngas', 'qca/graneheim', 'qca/malterud', 'gt/constructivist', 'gt/straussian', 'gt/classic', 'gt/tjora', 'phen/marton', 'phen/akerlind', 'fw/gale', 'hyb/fereday', 'abd/timmermans']);
// Design round 56 (method review RTA-09, QCA Q13): methods whose coding
// is the researcher's own engaged reading. A similar answer is opened and
// read before it is coded, never coded in place (no Apply code) (Braun and
// Clarke 2021; Marton and Booth 1997; Elo and Kyngäs 2008; Graneheim and
// Lundman 2004; Mayring 2014; Malterud 2012).
const READ_BEFORE_CODING = new Set(['ta/reflexive', 'phen/marton', 'phen/akerlind', 'qca/eloKyngas', 'qca/graneheim', 'qca/mayringInductive', 'qca/malterud']);
export const readsBeforeCoding = (method) => Boolean(method) && READ_BEFORE_CODING.has(`${method.id}/${method.kind}`);

export const countsByDefault = (method) => !method || !COUNTS_OFF.has(`${method.id}/${method.kind}`);

// Epic K3: the method's own word for a group of codes, for the screens
// they share. Methods whose groups are codes (counting methods) group
// codes into categories.
// The names of the levels of categories (design round 5), top first, for
// a tree with 1, 2 or 3 levels, in the method's own words.
const LEVELS = {
  categories: { 2: ['category', 'subcategory'], 3: ['main category', 'category', 'subcategory'] },
  themes: { 2: ['theme', 'subtheme'], 3: ['overarching theme', 'theme', 'subtheme'] },
  'qca/eloKyngas': { 2: ['main category', 'subcategory'], 3: ['main category', 'generic category', 'subcategory'] },
  'qca/graneheim': { 2: ['category', 'subcategory'], 3: ['theme', 'category', 'subcategory'] },
  'code groups': { 2: ['code group', 'subgroup'], 3: ['main group', 'code group', 'subgroup'] },
};

// The level name of a category at `depth` (0 at the top) in a tree of
// `height` levels; null in a tree of one level, where it is just a
// category or theme.
export function levelName(method, height, depth) {
  if (height < 2) return null;
  const words = LEVELS[`${method?.id}/${method?.kind}`] ?? LEVELS[method?.called] ?? LEVELS[method?.called === 'themes' ? 'themes' : 'categories'];
  return words[height]?.[depth] ?? null;
}

const SINGULAR = { themes: 'theme', categories: 'category', 'categories of description': 'category of description', 'code groups': 'code group' };
export function groupWords(method) {
  // Design round 48: in quantitative content analysis a category is a variable.
  if (method?.id === 'quant') return { many: 'variables', one: 'variable', Many: 'Variables', One: 'Variable' };
  const many = SINGULAR[method?.called] ? method.called : 'categories';
  const one = SINGULAR[many];
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  return { many, one, Many: cap(many), One: cap(one) };
}

// Design round 47: screens and files every method shares say the method's
// own word (theme, category of description) where they would say
// "category". "Core category" and the codebook's file keys stay as they are.
export function inMethodWords(text, method) {
  const g = groupWords(method);
  if (g.many === 'categories') return text;
  const swap = { category: g.one, categories: g.many, Category: g.One, Categories: g.Many };
  return text.replace(/(?<![Cc]ore )\b(category|categories|Category|Categories)\b(?! of description)/g, (w) => swap[w]);
}

// Design round 44: what a category holds. In grounded theory (not the
// computational kind) a category has a definition and properties, each
// with its dimension as a range (Strauss and Corbin 1990; Corbin and
// Strauss 2015; Charmaz 2014, ch. 7; Glaser 1978). Other methods write
// what makes a category different. Returns null where a method has no
// properties.
export function propertiesLabel(method) {
  if (method?.id !== 'gt' || method.kind === 'computational' || method.kind === 'tjora') return null;
  return method.kind === 'straussian' ? 'Properties and dimensions' : 'Properties';
}

// Design round 53: what the text written for each theme or category is
// called, and whether the method also writes a condensate per code group
// (Malterud's systematic text condensation sets condensate and analysis
// on its kind). null where the method writes none: quantitative content
// analysis ends in tables, summative content analysis in its search terms.
export function writingWords(method) {
  if (!method || method.id === 'quant' || method.id === 'sum') return null;
  const full = methodById(method.id);
  const kind = full ? kindOf(full, method.kind) : null;
  return { analysis: kind?.analysis ?? 'Analysis', condensate: kind?.condensate ?? null };
}

// Expert review Q11: methods whose unit of analysis is the whole answer,
// fixed in advance (quantitative content analysis; Neuendorf 2017, ch. 4).
// There, part of an answer is not coded: no sentence choosing, no Code in
// the selection bar.
export const codesWholeAnswers = (method) => Boolean(method && methodById(method.id)?.wholeAnswers);
