// Keeps finished map layouts in this browser, beside the remembered
// readings and under the same rule: only for files where the person ticked
// "Remember this file", and forgotten with them. A layout is two numbers
// per answer, made from the model's reading of the text, so it is treated
// as carefully as the reading itself. Never the text.
import { openDb, inTransaction, requestValue, quietly } from '../core/idb.js';

const DB_NAME = 'temakart-layouts';
const STORE = 'layouts';

const open = () => openDb(DB_NAME, 1, (db) => {
  if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE);
});
const inStore = (mode, work) => inTransaction(open, STORE, mode, work);

// The kept layout { positions, kept }, or null.
export function recallLayout(key) {
  return quietly(() => inStore('readonly', (store) => requestValue(store.get(key))), null)
    .then((record) => (record ? { positions: record.positions, kept: record.kept } : null));
}

export function rememberLayout(key, { positions, kept }, owner) {
  return quietly(() => inStore('readwrite', async (store) => {
    const record = await requestValue(store.get(key));
    const owners = [...new Set([...(record?.owners ?? []), owner])];
    store.put({ positions, kept, owners }, key);
  }), undefined);
}

// Takes owner off every layout; a layout nobody uses is deleted.
export function forgetLayoutsOwnedBy(owner) {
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

export function forgetAllLayouts() {
  return quietly(() => inStore('readwrite', (store) => { store.clear(); }), undefined);
}
