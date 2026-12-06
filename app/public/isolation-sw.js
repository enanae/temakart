// temakart's service worker. It does one thing: it adds two security
// headers to the app's own files as they arrive, which makes the page
// "cross-origin isolated". Only such a page may let the embedding model
// use several processor cores at once (measured 6 Dec 2026 on two cores:
// the 200 made-up interviews read in 35 s instead of 54 s, the same
// embeddings). Our host, GitHub Pages, cannot send these headers itself.
//
// It keeps nothing and sends nothing: every request goes to the network
// exactly as the page made it, and only the answer's headers change.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Only pages and workers need the headers. Every other file (the 140 MB
// model above all) goes straight to the network, not through here.
const NEEDS_HEADERS = new Set(['document', 'worker', 'sharedworker']);

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (!NEEDS_HEADERS.has(request.destination)) return;
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;
  event.respondWith(fetch(request).then((response) => {
    if (response.status === 0) return response; // opaque: nothing to add to
    const headers = new Headers(response.headers);
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  }));
});
