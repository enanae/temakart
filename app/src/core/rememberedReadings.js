// Remembers the model's reading of a file in this browser, only when the
// person ticks "Remember" (Ane's decision, 2026-12-03: opt-in, asked each
// time). What is kept: the list of numbers the model made for each
// paragraph, never the text itself. The numbers are made from the text,
// so the app treats them as carefully as the file: the person can forget
// them by unticking the box.
//
// A reading is found by a fingerprint of the model and the exact paragraph
// texts, so a changed file, column choice or model never reuses old numbers.

const DB_NAME = 'temakart-readings';
const STORE = 'readings';

export async function readingKey(modelId, texts) {
  const bytes = new TextEncoder().encode([modelId, ...texts].join('\u0000'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// One flat array is far smaller to store than a list of arrays.
export function pack(vectors) {
  const dim = vectors[0]?.length ?? 0;
  const flat = new Float32Array(vectors.length * dim);
  vectors.forEach((v, i) => flat.set(v, i * dim));
  return { dim, count: vectors.length, flat };
}

export function unpack({ dim, count, flat }) {
  return Array.from({ length: count }, (_, i) => flat.slice(i * dim, (i + 1) * dim));
}

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

// Storage can be blocked (private windows, strict settings). Then nothing
// is remembered, and the file is simply read again next time.
async function quietly(action, fallback) {
  try { return await action(); } catch { return fallback; }
}

// Returns the vectors, or null when this reading is not remembered.
export function recall(key) {
  return quietly(async () => {
    const saved = await run('readonly', (store) => store.get(key));
    return saved ? unpack(saved) : null;
  }, null);
}

// owner: the saved work this reading belongs to (a session key), so that
// removing that work from the start screen removes the reading too.
export function remember(key, vectors, owner) {
  return quietly(() => run('readwrite', (store) => store.put({ ...pack(vectors), owner, savedAt: Date.now() }, key)), undefined);
}

export function forget(key) {
  return quietly(() => run('readwrite', (store) => store.delete(key)), undefined);
}

// Forgets every reading that belongs to this saved work.
export function forgetOwnedBy(owner) {
  return quietly(async () => {
    const db = await open();
    try {
      await new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE, 'readwrite');
        transaction.objectStore(STORE).openCursor().onsuccess = (event) => {
          const cursor = event.target.result;
          if (!cursor) return;
          if (cursor.value.owner === owner) cursor.delete();
          cursor.continue();
        };
        transaction.oncomplete = resolve;
        transaction.onerror = () => reject(transaction.error);
      });
    } finally {
      db.close();
    }
  }, undefined);
}
