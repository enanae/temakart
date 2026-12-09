// Keeps a copy of a file in this browser, only when the person ticks
// "Remember this file" (Ane, 2026-12-03: so people can reopen their file
// with one click after an update or on a new visit, in every browser).
// The copy holds the answer text, so it is kept only on request, and is
// deleted when the box is unticked or the saved work is removed.
// Each copy belongs to one file: every analysis of the file shares it
// (design round A6), so an analysis's key is read as its file's key.
import { openDb, inTransaction, requestValue, quietly } from './idb.js';
import { fileKeyOf } from './analysisKey.js';

const DB_NAME = 'temakart-files';
const STORE = 'files';

const open = () => openDb(DB_NAME, 1, (db) => db.createObjectStore(STORE));
const inStore = (mode, work) => inTransaction(open, STORE, mode, work);

// bytes: an ArrayBuffer with the file as it was opened.
export function keepFile(owner, fileName, bytes) {
  return quietly(() => inStore('readwrite', (store) => { store.put({ fileName, bytes, savedAt: Date.now() }, fileKeyOf(owner)); }), undefined);
}

// Returns { fileName, bytes }, or null when no copy is kept.
export function keptFile(owner) {
  return quietly(() => inStore('readonly', (store) => requestValue(store.get(fileKeyOf(owner)))), null).then((r) => r ?? null);
}

export function forgetFile(owner) {
  return quietly(() => inStore('readwrite', (store) => { store.delete(fileKeyOf(owner)); }), undefined);
}


// For the start screen: per saved work, the size of its kept file copy.
export function keptFileSizes() {
  return quietly(() => inStore('readonly', (store) => new Promise((resolve, reject) => {
    const sizes = new Map();
    const request = store.openCursor();
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) { resolve(sizes); return; }
      sizes.set(cursor.key, cursor.value.bytes?.byteLength ?? 0);
      cursor.continue();
    };
    request.onerror = () => reject(request.error);
  })), new Map());
}

export function forgetAllFiles() {
  return quietly(() => inStore('readwrite', (store) => { store.clear(); }), undefined);
}
