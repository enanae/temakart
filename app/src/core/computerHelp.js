// Design round 29 (7 Dec 2026, "Guide new students to computer help"):
// what the computer does in a method, said the same way on the method page
// and in the Method panel. A student told to "use AI for coding" needs to
// see three things before choosing: when the computer suggests (before you
// read, while you read, or only after you code), that there is no chatbot,
// and where each computational tool can mislead. The terms computer-led and
// computer-assisted are Carlsen and Ralund's (2022).
import { FAMILIES, HELPS, TOOL_STATE, methodById, presetFor, helpBuilt } from './methods.js';

// The three stops, in time order: the computer first, side by side, after.
export const STOPS = Object.freeze([
  { id: 'first', name: 'Computer first', term: 'computer-led' },
  { id: 'while', name: 'While you read', term: 'computer-assisted' },
  { id: 'after', name: 'When you ask', term: '' }, // round 20 cause 3: was "After you code"
]);

// When the computer first suggests, from which tools are on and when
// similar answers show: clustering or topic models as a step put the
// computer first; similar answers while reading or theme suggestions put it
// beside you; otherwise it shows things only when you open them.
export function stopFrom({ help, isOn }) {
  // Method review (8 Dec, S12): summative content analysis counts chosen
  // words; unless a tool that finds answers is switched on, the computer
  // suggests nothing, so no stop is named.
  if (help === HELPS.WORDS && !['growTheme', 'negativeCases', 'outliers'].some(isOn)) return null;
  if (isOn('patterns')) return 'first';
  if (helpBuilt(help) === HELPS.WHILE || isOn('growTheme')) return 'while';
  return 'after';
}

export function stopOfKind(methodId, kindId) {
  const preset = presetFor(methodId, kindId);
  return stopFrom({ help: preset.help, isOn: (id) => preset.tools[id]?.state === TOOL_STATE.ON });
}

// The stops a family's kinds cover, in time order: thematic analysis spans
// reflexive (after you code) and codebook (while you read).
export function stopsOfFamily(familyId) {
  const family = FAMILIES.find((f) => f.id === familyId);
  if (!family) return [];
  const found = new Set();
  for (const approach of family.approaches) {
    const method = methodById(approach.method);
    const kinds = approach.kind ? [approach.kind] : method.kinds.map((k) => k.id);
    for (const kind of kinds) found.add(stopOfKind(method.id, kind));
  }
  return STOPS.map((s) => s.id).filter((id) => found.has(id));
}

// Where each computational tool can mislead, in one short line. The
// sources are in the Method panel's Help (MISLEAD_SOURCES).
export const MISLEADS = Object.freeze({
  patterns: 'Clusters and topics change with k, seed and word list.',
  similar: 'You may code to match them (anchoring).',
  wholeMap: 'Near on the map is not always similar.',
  growTheme: 'Favours typical answers; rare ones get less attention.',
  negativeCases: 'Finds only what the embeddings capture.',
  outliers: 'Finds only what the embeddings capture.',
  wordCounts: 'Dialect spellings count as different words.',
  keywords: 'Depends on spelling and the stop-word list.',
  // Design round 51 (Help panels): the rules that find words to check.
  deidentify: 'Misses details that identify without a name.',
  // Design round 55.
  machineCoding: 'Copies your mistakes; may code some groups worse.',
});

// Design round 51 (8 Dec 2026, Help panels by job): a screen marks the
// computer output it shows with data-computer (a tool id); its Help says,
// under "Computer help here", what the computer did there and where it can
// mislead, for those outputs only, instead of a general text about all of
// them. Name and one line of what it did, in plain words.
export const COMPUTER_DID = Object.freeze({
  similar: ['Similar answers', 'Found on this computer by the embedding model, which turns each answer into numbers (its embedding), so that answers about the same thing get similar numbers. These are the answers most similar to this one.'],
  wholeMap: ['Map of all answers', 'Every answer placed by the embedding model, so that similar answers lie near each other.'],
  answerSearch: ['Search the answers', 'Your sentence is turned into numbers by the embedding model, as each answer is, and the answers with the most similar numbers are listed. It finds similar wording and topics, so answers that say the opposite can be among them. In each answer, the sentence most similar to what you typed is underlined.'],
  growTheme: ['Suggestions', 'Answers close to the ones with a code, but without it yet.'],
  negativeCases: ['Least typical', 'Coded answers least like the rest of their code, by their embeddings. Only you can judge whether one contradicts the code, which makes it a negative case.'],
  outliers: ['Outliers', 'Answers with no close neighbour among other students’ answers, by their embeddings.'],
  clusters: ['Clusters', 'Made by the computer from the embedding model, for an overview before coding; they are not codes or themes. Most typical answers come first in each.'],
  mostDifferent: ['Next most different', 'Opens the unread answer least like every answer you have read, by their embeddings (maximum variation).'],
  patterns: ['Clusters and topic models', 'Clusters of answers from their embeddings, or topics from the words they share.'],
  wordCounts: ['Word frequencies', 'Words counted on this computer, by the counting rules.'],
  keywords: ['Keywords (keyness)', 'Words much more common in one group than in the others (log-likelihood).'],
  machineCoding: ['Machine-assisted coding', 'A model trained on this computer from the answers you coded (logistic regression on their embeddings), checked on answers it did not learn from. Kept only while the page is open.'],
  deidentify: ['Words to check', 'Found by simple rules: lists of first names, surnames, places, universities and colleges, course codes, capital letters in the middle of a sentence, and a few ways to say that someone was the only one. The same lists are used on the columns beside the answers, with a count of the students who share each value.'],
});

// The one line shown on the screen itself, where a computer suggestion
// meets a decision (all three fresh-eyes readers asked for it there).
export const misleadLine = (id) => (MISLEADS[id] ? `Can mislead: ${MISLEADS[id].charAt(0).toLowerCase()}${MISLEADS[id].slice(1)}` : '');

// The tools in MISLEADS that are on in this project, in the order above.
export function misleadsOf(isOn) {
  return Object.keys(MISLEADS).filter((id) => isOn(id));
}

// The longer story, with its sources, for the Method panel's Help.
export const MISLEAD_SOURCES = Object.freeze([
  ['The embedding model', 'Trained on other people’s text, mostly standard written language. It carries that text’s associations and misses irony, some negations and very short answers. Name the model and its version in your methods section.', 'Reimers and Gurevych 2020; Caliskan, Bryson and Narayanan 2017'],
  ['Similar answers, Apply code and theme suggestions', 'People tend to accept what a system suggests and look less for what it misses (automation bias), and the first thing seen anchors what follows. Apply code codes a similar answer without opening it. Code an answer yourself first, then look; the audit trail keeps what you applied and what you turned down.', 'Tversky and Kahneman 1974; Parasuraman and Manzey 2010; Chen et al. 2018'],
  ['Reading order', 'What you read first shapes your first codes. Next most different reads by maximum variation, Next answer in a random order; the methods section draft says which you used.', 'Patton 2015'],
  ['Clustering and topic models', 'Clusters and topics change with their number (k), the random seed, the unit and the word list, so the app runs each again with another seed. A cluster is a pattern to read, not a finding. Topic models fit short answers poorly; GSDMM is made for short texts.', 'Denny and Spirling 2018; Grimmer and Stewart 2013; Chang et al. 2009; Yin and Wang 2014'],
  ['Computer first (computer-led)', 'If you only name the computer’s clusters, the categories are the algorithm’s. Nelson’s computational grounded theory detects patterns, refines them by close reading, then confirms them across all the answers.', 'Nelson 2020; Carlsen and Ralund 2022; Baumer et al. 2017'],
  ['Machine-assisted coding', 'A classifier learns your coding, mistakes included, and is checked against you on answers it did not learn from. Errors that differ by group bias a comparison between groups, so it is checked per group; it codes only where its confidence is high enough and only values with enough examples.', 'Schonlau and Couper 2016; Song et al. 2020; TeBlunthuis, Hase and Chan 2024'],
  ['Word frequencies and keywords', 'Counts depend on spelling: dialect forms count as different words, and the stop-word list decides what disappears. Search the variants and name the list.', 'Baker 2006; Denny and Spirling 2018'],
  ['Chatbots (generative AI)', 'Not in temakart. Sending answer text to an outside service is usually not allowed for yellow or red data, and for reflexive work Braun, Clarke and co-signers reject it.', 'Jowsey et al. 2025'],
]);
