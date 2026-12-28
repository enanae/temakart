// Keeps what the app works out from the model's reading in this browser,
// beside the remembered readings and under the same rule: only for files
// where the person ticked "Remember this file", and forgotten with them.
// Two kinds: finished map layouts (two numbers per answer) and each
// paragraph's closest paragraphs (their numbers and similarity), so a
// second visit skips the slowest step on long transcripts. Both are made
// from the reading of the text, so they are treated as carefully as the
// reading itself. Never the text.
import { openDb, inTransaction, requestValue, quietly } from './idb.js';

const DB_NAME = 'temakart-layouts'; // the name from when it kept layouts only
const STORE = 'layouts';

const open = () => openDb(DB_NAME, 1, (db) => {
  if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
});
const inStore = (mode, work) => inTransaction(open, STORE, mode, work);

// The kept layout { positions, kept, alike }, or null.
export function recallLayout(key) {
  return quietly(() => inStore('readonly', (store) => requestValue(store.get(key))), null)
    .then((record) => (record ? { positions: record.positions, kept: record.kept, alike: record.alike } : null));
}

function remember(key, value, owner) {
  return quietly(() => inStore('readwrite', async (store) => {
    const record = await requestValue(store.get(key));
    const owners = [...new Set([...(record?.owners ?? []), owner])];
    store.put({ ...value, owners }, key);
  }), undefined);
}

export const rememberLayout = (key, { positions, kept, alike }, owner) => remember(key, { positions, kept, alike }, owner);

// Closest paragraphs: [[index, similarity]] per paragraph, packed as
// three typed arrays (how many each has, then the indexes and scores).
export function packNeighbours(neighbours) {
  const counts = Uint8Array.from(neighbours, (list) => list.length);
  const flat = neighbours.flat();
  return { counts, indexes: Int32Array.from(flat, ([j]) => j), scores: Float32Array.from(flat, ([, s]) => s) };
}

export function unpackNeighbours({ counts, indexes, scores }) {
  let at = 0;
  return Array.from(counts, (count) => {
    const list = [];
    for (let m = 0; m < count; m++, at++) list.push([indexes[at], scores[at]]);
    return list;
  });
}

export function recallNeighbours(key) {
  return quietly(() => inStore('readonly', (store) => requestValue(store.get(key))), null)
    .then((record) => (record?.counts ? unpackNeighbours(record) : null));
}

export const rememberNeighbours = (key, neighbours, owner) => remember(key, packNeighbours(neighbours), owner);

// Takes owner off everything kept; what nobody uses is deleted.
export function forgetResultsOwnedBy(owner) {
  return quietly(() => inStore('readwrite', (store) => new Promise((resolve, reject) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) { resolve(); return; }
      const owners = (cursor.value.owners ?? []).filter((o) => o !== owner);
      if (owners.length) cursor.update({ ...cursor.value, owners });
      else cursor.delete();
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  })), undefined);
}

export function forgetAllResults() {
  return quietly(() => inStore('readwrite', (store) => { store.clear(); }), undefined);
}
