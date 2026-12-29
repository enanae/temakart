// Theoretical sampling (design round 39, 7 Dec 2026). In grounded theory
// the analyst decides what data to look at next from the categories so
// far: to fill out a category's properties, or to see how far it varies
// (Glaser and Strauss 1967; Charmaz 2014). A survey file is fixed: no new
// questions, no new students. Here theoretical sampling can only mean
// choosing which answers to read next for a category, which Corbin and
// Strauss (2015) allow in data already collected. The sample is the
// answers closest to the category's coded answers that have not been
// read, from every group or from one; only answer ids are kept.
import { inGroupValue, NONE } from './ticks.js';
import { searchVector, closestAnswers } from './closeToCode.js';

export const SAMPLE = 'sample';
export const SAMPLE_SIZE = 20;

// While answers are read for a category, the step's own count is not what the
// person is finishing.
export const readsSample = ({ codingPattern }) => codingPattern === SAMPLE;

// Read once more, no answer among them is unread, so none is most different.
export const readsAgain = (project) => readsSample(project) && Boolean(project.codingSample?.again);

// Expert review GT4: theoretical sampling seeks variation and the
// category's boundaries, not only more of the same (Glaser and Strauss
// 1967: maximise differences; Charmaz 2014: look for variation). CLOSE
// fills the category out; EDGE reads the far end of its neighbourhood
// (the closest quarter of the unread answers, at least three samples
// wide), farthest first, where it may vary or not hold.
export const TOWARD = Object.freeze({ CLOSE: 'close', EDGE: 'edge' });
const NEIGHBOURHOOD_SHARE = 0.25;
const NEIGHBOURHOOD_SAMPLES = 3;

// The answer ids of a sample, closest first. vectors: one per answer;
// answers: [{ id, background }]; coded: indexes of the answers coded with
// the category; read: Set of answer ids already read; group: { by, value }
// or null for every group.
export function sampleIds({ vectors, answers, coded, read, group = null, size = SAMPLE_SIZE, toward = TOWARD.CLOSE }) {
  if (!coded.length) return [];
  const search = searchVector(null, coded.map((i) => vectors[i]));
  const skip = new Set(coded);
  answers.forEach((a, i) => { if (read.has(a.id)) skip.add(i); });
  const inGroup = (i) => !group || inGroupValue(answers[i].background?.[group.by] ?? '', group.value || NONE);
  const ranked = closestAnswers(vectors, search, skip).filter(({ index }) => inGroup(index));
  if (toward !== TOWARD.EDGE) return ranked.slice(0, size).map(({ index }) => answers[index].id);
  const wide = Math.max(size * NEIGHBOURHOOD_SAMPLES, Math.ceil(ranked.length * NEIGHBOURHOOD_SHARE));
  return ranked.slice(0, wide).slice(-size).reverse().map(({ index }) => answers[index].id);
}

// A sample kept in the project: { categoryId, name, group, toward, again, ids, reopened, at }
// (reopened: of a sample opened again, the answers opened so far), or
// null when the JSON is not one.
export function sampleOf(json) {
  if (!json || typeof json.categoryId !== 'string' || !Array.isArray(json.ids)) return null;
  const group = json.group && typeof json.group.by === 'string' ? { by: json.group.by, value: String(json.group.value ?? '') } : null;
  const toward = json.toward === TOWARD.EDGE ? TOWARD.EDGE : TOWARD.CLOSE;
  return { categoryId: json.categoryId, name: String(json.name ?? ''), group, toward, again: Boolean(json.again), ids: json.ids.filter((x) => typeof x === 'string'), reopened: Array.isArray(json.reopened) ? json.reopened : [], at: json.at ?? null };
}

// Where a sample was drawn from, in words.
export const sampleWhere = (group) => (group ? `${group.by}: ${group.value}` : 'all groups');

// Which answers a sample holds, in words.
export const sampleWhich = (toward) => (toward === TOWARD.EDGE ? 'answers at the edge of its neighbourhood, farthest first' : 'closest answers');
