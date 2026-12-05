// Keeps the embedding model's files in this browser's own storage for the
// app (Cache Storage), so a weak computer or a slow connection does not
// download 140 MB on every visit. The model holds no interview data. People
// can see its size and delete it on the start screen; it is then
// downloaded again the next time it is needed. (Ane, 2026-12-03: people
// control what the browser keeps, especially on weak computers.)
//
// Works in the page and in the model worker. A newer model or runtime gets
// a new storage name from the build's fingerprints, and older copies of the
// same model are deleted, so an update never runs an old model by mistake.
// Each model is kept and deleted on its own (epic H7), so a person who
// compares two models does not download them again each time.

const PREFIX = 'temakart-model:';

const hasCaches = () => typeof caches !== 'undefined';

// temakart-model:<model id>:<fingerprint>. Copies from before H7 have no
// model id in the name; they count as old copies of every model.
async function storageName(manifest) {
  const fingerprints = [manifest.modelId, ...Object.values({ ...manifest.files, runtime: manifest.runtime }).map((e) => e.sha256 ?? e.bytes)].join('|');
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprints));
  return `${PREFIX}${manifest.modelId}:${[...new Uint8Array(hash).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const temakartModelStores = async () => (await caches.keys()).filter((name) => name.startsWith(PREFIX));
const isCopyOf = (name, modelId) => !name.slice(PREFIX.length).includes(':') || name.startsWith(`${PREFIX}${modelId}:`);

// Returns getPart(url): the kept copy of a model part, or a download that
// is kept for next time. Without Cache Storage it simply downloads.
export async function modelPartGetter(manifest) {
  if (!hasCaches()) return (url) => fetch(url);
  try {
    const name = await storageName(manifest);
    for (const old of await temakartModelStores()) if (old !== name && isCopyOf(old, manifest.modelId)) await caches.delete(old);
    const store = await caches.open(name);
    return async (url) => {
      const kept = await store.match(url);
      if (kept) return kept;
      const response = await fetch(url);
      if (response.ok) await store.put(url, response.clone()).catch(() => {}); // a full disk only means no copy
      return response;
    };
  } catch {
    return (url) => fetch(url); // storage blocked: download each time
  }
}

// { kept, bytes } for the start screen: kept is true when every part is here.
export async function keptModel(manifest) {
  if (!hasCaches()) return { kept: false, bytes: 0 };
  try {
    const store = await caches.open(await storageName(manifest));
    const entries = Object.values({ ...manifest.files, runtime: manifest.runtime });
    const keptParts = await Promise.all(entries.flatMap((e) => e.parts.map((part) => store.match(new URL(part, document.baseURI).href))));
    const kept = keptParts.every(Boolean);
    return { kept, bytes: kept ? entries.reduce((sum, e) => sum + e.bytes, 0) : 0 };
  } catch {
    return { kept: false, bytes: 0 };
  }
}

// manifest: delete only that model's copies; none: every model's.
export async function deleteModel(manifest = null) {
  if (!hasCaches()) return;
  try {
    for (const name of await temakartModelStores()) if (!manifest || isCopyOf(name, manifest.modelId)) await caches.delete(name);
  } catch { /* nothing kept */ }
}
