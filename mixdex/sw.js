const CACHE = 'mixdex-offline-v1';
const HOME = new URL('./', self.registration.scope).href;
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
const SLOW_MS = 3000;
const LIVE_PAGES = ['handover', 'bring'];

const inScope = (url) => url.href.startsWith(HOME);
const isShellFile = (url) => url.startsWith(new URL('./assets/', HOME).href);

async function saveShell(response) {
  const cache = await caches.open(CACHE);
  const html = await response.clone().text();
  const files = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(([, path]) => new URL(path, HOME).href);
  if (!files.some(isShellFile)) return;
  await Promise.all(files.map(async (file) => (await cache.match(file)) || cache.add(file)));
  await cache.put(HOME, response);
  const kept = new Set(files);
  for (const { url } of await cache.keys()) if (isShellFile(url) && !kept.has(url)) await cache.delete(url);
}

async function openPage(event) {
  const cached = await caches.match(HOME, { cacheName: CACHE });
  const network = fetch(event.request, { cache: 'no-cache' }).then((response) => {
    if (response.ok) event.waitUntil(saveShell(response.clone()).catch(() => undefined));
    return response;
  });
  if (!cached) return network;
  const slow = new Promise((resolve) => setTimeout(resolve, SLOW_MS, cached));
  return Promise.race([network.then((response) => (response.ok ? response : cached)), slow]).catch(() => cached);
}

async function dropOlderVersions(cache, url) {
  const path = url.split('?')[0];
  if (path === url || !path.startsWith(HOME)) return;
  for (const request of await cache.keys()) {
    if (request.url !== url && request.url.split('?')[0] === path) await cache.delete(request);
  }
}

async function cacheFirst(event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.ok) {
    const copy = response.clone();
    event.waitUntil(
      cache
        .put(event.request, copy)
        .then(() => dropOlderVersions(cache, event.request.url))
        .catch(() => undefined)
    );
  }
  return response;
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(fetch(HOME, { cache: 'no-cache' }).then(saveShell));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name.startsWith('mixdex-') && name !== CACHE).map((name) => caches.delete(name)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate') {
    if (!LIVE_PAGES.some((name) => url.searchParams.has(name))) event.respondWith(openPage(event));
  } else if (inScope(url) || FONT_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(event));
});
