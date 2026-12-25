// Browsers allow threads only in pages served with an isolation header, which a plain web host cannot send. This adds it, to this
// folder alone. It stores nothing, and leaves the page itself as it was: isolating that would stop the kit's tools passing files on.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('fetch', (e) => {
  if (!e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(fetch(e.request).then((r) => {
    const headers = new Headers(r.headers);
    headers.set('Document-Isolation-Policy', 'isolate-and-credentialless');
    return new Response(r.body, { status: r.status, statusText: r.statusText, headers });
  }));
});
