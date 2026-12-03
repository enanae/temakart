// Small helpers for the browser's own database (IndexedDB), used to keep
// things in this browser only. Every call is safe when storage is blocked
// (private windows, strict settings): it then quietly does nothing.

// upgrade(db): creates or changes stores when version goes up.
export function openDb(name, version, upgrade) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.onupgradeneeded = () => upgrade(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const requestValue = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

// Runs work(store) in one transaction on storeName and resolves with its
// result once the transaction is complete.
export async function inTransaction(open, storeName, mode, work) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, mode);
      let result;
      Promise.resolve(work(transaction.objectStore(storeName))).then((value) => { result = value; }, reject);
      transaction.oncomplete = () => resolve(result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export async function quietly(action, fallback) {
  try { return await action(); } catch { return fallback; }
}
