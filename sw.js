const cacheName = 'study-sprint-static-v1';
const shell = ['./', './index.html', './style.css', './app.mjs', './planner.mjs'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('study-sprint-static-') && key !== cacheName).map(key => caches.delete(key))
  )));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  const files = shell.map(path => new URL(path, self.registration.scope).pathname);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || !files.includes(url.pathname)) return;
  event.respondWith(fetch(event.request).catch(async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(event.request, { ignoreSearch: true })) ??
      (event.request.mode === 'navigate' ? await cache.match('./index.html') : Response.error());
  }));
});
