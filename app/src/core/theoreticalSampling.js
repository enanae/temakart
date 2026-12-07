// Theoretical sampling (design round 39, 7 Dec 2026). In grounded theory
// the analyst decides what data to look at next from the categories so
// far: to fill out a category's properties, or to see how far it varies
// (Glaser and Strauss 1967; Charmaz 2014). A survey file is fixed: no new
// questions, no new students. Here theoretical sampling can only mean
// choosing which answers to read next for a category, which Corbin and
// Strauss (2015) allow in data already collected. The sample is the
// answers closest to the category's coded answers that have not been
// read, from every group or from one; only answer ids are kept.
import { searchVector, closestAnswers } from './closeToCode.js';

export const SAMPLE = 'sample';
export const SAMPLE_SIZE = 20;

// The answer ids of a sample, closest first. vectors: one per answer;
// answers: [{ id, background }]; coded: indexes of the answers coded with
// the category; read: Set of answer ids already read; group: { by, value }
// or null for every group.
export function sampleIds({ vectors, answers, coded, read, group = null, size = SAMPLE_SIZE }) {
  if (!coded.length) return [];
  const search = searchVector(null, coded.map((i) => vectors[i]));
  const skip = new Set(coded);
  answers.forEach((a, i) => { if (read.has(a.id)) skip.add(i); });
  const inGroup = (i) => !group || (answers[i].background?.[group.by] ?? '') === group.value;
  return closestAnswers(vectors, search, skip).filter(({ index }) => inGroup(index)).slice(0, size).map(({ index }) => answers[index].id);
}

// A sample kept in the project: { categoryId, name, group, ids, at }, or
// null when the JSON is not one.
export function sampleOf(json) {
  if (!json || typeof json.categoryId !== 'string' || !Array.isArray(json.ids)) return null;
  const group = json.group && typeof json.group.by === 'string' ? { by: json.group.by, value: String(json.group.value ?? '') } : null;
  return { categoryId: json.categoryId, name: String(json.name ?? ''), group, ids: json.ids.filter((x) => typeof x === 'string'), at: json.at ?? null };
}

// Where a sample was drawn from, in words.
export const sampleWhere = (group) => (group ? `${group.by}: ${group.value}` : 'all groups');
