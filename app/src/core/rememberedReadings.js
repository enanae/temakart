// Remembers the model's reading of paragraphs in this browser, only when
// the person ticks "Remember" (Ane's decision, 2026-12-03: opt-in, asked
// each time). What is kept, per paragraph: the list of numbers the model
// made for it, a fingerprint of its text to find it again, and which saved
// work uses it. Never the text itself. The numbers are made from the text,
// so the app treats them as carefully as the file: unticking the box or
// removing the saved work forgets them.
//
// Each paragraph is kept on its own, found by a fingerprint of the model
// and the paragraph's exact text. Nothing about the app's version is in it,
// so a new version of the app finds everything again, and a new version of
// the file (or a change in how the app splits answers) only needs the
// changed paragraphs read again. (Ane, 2026-12-03: must survive updates.)

const DB_NAME = 'temakart-readings';
const DB_VERSION = 2;
const STORE = 'paragraphs';
const OLD_STORE = 'readings'; // version 1 kept one record per file; its records cannot be matched to paragraphs

import { openDb, inTransaction, requestValue, quietly } from './idb.js';

const toHex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

// One key per text, in the same order.
export function paragraphKeys(modelId, texts) {
  return Promise.all(texts.map(async (text) => {
    const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${modelId}\u0000${text}`));
    return toHex(hash);
  }));
}

// Adds an owner to a stored paragraph, or takes one away. Pure, for tests.
export function withOwner(record, owner) {
  return { ...record, owners: [...new Set([...(record.owners ?? []), owner])] };
}

export function withoutOwner(record, owner) {
  return { ...record, owners: (record.owners ?? []).filter((o) => o !== owner) };
}

const open = () => openDb(DB_NAME, DB_VERSION, (db) => {
  if (db.objectStoreNames.contains(OLD_STORE)) db.deleteObjectStore(OLD_STORE);
  if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
});
const inStore = (mode, work) => inTransaction(open, STORE, mode, work);

// Returns one entry per key: the vector, or null when not remembered.
export function recallParagraphs(keys) {
  return quietly(() => inStore('readonly', (store) => Promise.all(keys.map(async (key) => {
    const record = await requestValue(store.get(key));
    return record ? record.vector : null;
  }))), keys.map(() => null));
}

// Keeps each vector under its key, marked as used by owner (the saved
// work, a session key), so removing that work removes them too.
export function rememberParagraphs(keys, vectors, owner) {
  return quietly(() => inStore('readwrite', (store) => Promise.all(keys.map(async (key, i) => {
    const record = (await requestValue(store.get(key))) ?? { vector: vectors[i] };
    store.put(withOwner(record, owner), key);
  }))), undefined);
}

// Takes owner off these paragraphs; a paragraph nobody uses is deleted.
export function forgetParagraphs(keys, owner) {
  return quietly(() => inStore('readwrite', (store) => Promise.all(keys.map(async (key) => {
    const record = await requestValue(store.get(key));
    if (record) release(store, key, record, owner);
  }))), undefined);
}

// Forgets every paragraph that only this saved work uses.
export function forgetOwnedBy(owner) {
  return quietly(() => inStore('readwrite', (store) => new Promise((resolve, reject) => {
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) { resolve(); return; }
      if (cursor.value.owners?.includes(owner)) release(store, cursor.key, cursor.value, owner);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  })), undefined);
}

function release(store, key, record, owner) {
  const kept = withoutOwner(record, owner);
  if (kept.owners.length) store.put(kept, key);
  else store.delete(key);
}

// For the start screen: per saved work, how many paragraphs it has
// remembered and roughly how much room they take. Paragraphs nobody owns
// any more are counted under the owner ''.
export function rememberedByOwner() {
  return quietly(() => inStore('readonly', (store) => new Promise((resolve, reject) => {
    const totals = new Map();
    const add = (owner, bytes) => {
      const t = totals.get(owner) ?? { count: 0, bytes: 0 };
      totals.set(owner, { count: t.count + 1, bytes: t.bytes + bytes });
    };
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) { resolve(totals); return; }
      const bytes = (cursor.value.vector?.byteLength ?? 0) + cursor.key.length * 2;
      const owners = cursor.value.owners?.length ? cursor.value.owners : [''];
      for (const owner of owners) add(owner, bytes);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  })), new Map());
}

// Deletes every remembered paragraph (the start screen's "delete all").
export function forgetAllParagraphs() {
  return quietly(() => inStore('readwrite', (store) => { store.clear(); }), undefined);
}
