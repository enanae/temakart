// How many processor cores the embedding model uses: several only on a
// cross-origin isolated page (see isolation.js), up to 4. Works in the page
// (the Computer tools screen says it) and in the model worker (which uses it).
export const MAX_THREADS = 4;

export function modelThreads({ crossOriginIsolated = false, navigator: nav } = globalThis) {
  return crossOriginIsolated ? Math.max(1, Math.min(MAX_THREADS, nav?.hardwareConcurrency ?? 1)) : 1;
}
